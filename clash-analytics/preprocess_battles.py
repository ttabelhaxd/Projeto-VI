import pandas as pd
from pathlib import Path
import json
import gc

# File paths
DATA_FILE = Path("data/BattlesStaging_01042021_WL_tagged.csv")
CARD_FILE = Path("data/CardMasterListSeason18_12082020.xls")

OUT_DIR = Path("data/processed")
OUT_DIR.mkdir(exist_ok=True)

# Load data
print("Loading data...")
df = pd.read_csv(DATA_FILE)
print(f"Loaded {len(df)} matches")

# --- Clean datetime ---
print("Cleaning data...")
df['battleTime'] = pd.to_datetime(df['battleTime'], errors='coerce')
df = df.dropna(subset=['battleTime'])
df['date'] = df['battleTime'].dt.date

# --- Create arena column early ---
df['arena'] = df['arena.id'].fillna(0).astype(int)

# --- Duration ---
df['duration'] = 120 + (df['winner.crowns'].fillna(0) + df['loser.crowns'].fillna(0)) * 45

# --- Crown Difference Analysis ---
print("Processing crown difference analysis...")
df['crown_difference'] = abs(df['winner.crowns'] - df['loser.crowns'])

crown_diff_analysis = df.groupby('crown_difference').agg(
    total_matches=('crown_difference', 'count'),
    avg_winner_crowns=('winner.crowns', 'mean'),
    avg_loser_crowns=('loser.crowns', 'mean'),
    avg_duration=('duration', 'mean')
).reset_index()
crown_diff_analysis['avg_winner_crowns'] = crown_diff_analysis['avg_winner_crowns'].round(2)
crown_diff_analysis['avg_loser_crowns'] = crown_diff_analysis['avg_loser_crowns'].round(2)
crown_diff_analysis['avg_duration'] = crown_diff_analysis['avg_duration'].round(1)
crown_diff_analysis.to_json(OUT_DIR / "crown_difference_summary.json", orient='records')

crown_breakdown = []
for crown_diff in [1, 2, 3]:
    crown_games = df[df['crown_difference'] == crown_diff]
    total_games = len(crown_games)
    
    winner_wins = crown_games[crown_games['winner.crowns'] > crown_games['loser.crowns']]
    
    breakdown = {
        'crown_difference': crown_diff,
        'total_matches': total_games,
        'percentage_of_all_games': round((total_games / len(df)) * 100, 2),
        'games_won_by_higher_crowns': len(winner_wins),
        'avg_duration_seconds': round(crown_games['duration'].mean(), 1),
        'avg_winner_trophies': round(crown_games['winner.startingTrophies'].mean(), 1),
        'avg_loser_trophies': round(crown_games['loser.startingTrophies'].mean(), 1)
    }
    crown_breakdown.append(breakdown)

with open(OUT_DIR / "crown_breakdown.json", 'w') as f:
    json.dump(crown_breakdown, f, indent=2)

# --- Crown difference games per arena ---
crown_diff_per_arena = df.groupby(['arena', 'crown_difference']).size().reset_index(name='count')
crown_diff_pivot = crown_diff_per_arena.pivot(index='arena', columns='crown_difference', values='count').fillna(0)
crown_diff_pivot = crown_diff_pivot.reset_index()
crown_diff_pivot.columns = ['arena', 'crown_1_games', 'crown_2_games', 'crown_3_games']
crown_diff_pivot['total_games'] = crown_diff_pivot['crown_1_games'] + crown_diff_pivot['crown_2_games'] + crown_diff_pivot['crown_3_games']
crown_diff_pivot['crown_1_percentage'] = round((crown_diff_pivot['crown_1_games'] / crown_diff_pivot['total_games']) * 100, 2)
crown_diff_pivot['crown_2_percentage'] = round((crown_diff_pivot['crown_2_games'] / crown_diff_pivot['total_games']) * 100, 2)
crown_diff_pivot['crown_3_percentage'] = round((crown_diff_pivot['crown_3_games'] / crown_diff_pivot['total_games']) * 100, 2)
crown_diff_pivot.to_json(OUT_DIR / "crown_diff_per_arena.json", orient='records')

# --- Cards summary ---
print("Processing cards...")
def parse_cards(s):
    if pd.isna(s) or s in ['""', "[]"]:
        return []
    try:
        s = s.replace('[','').replace(']','').replace("'", "").strip()
        if not s: return []
        return [c.strip() for c in s.split(',') if c.strip()]
    except Exception as e:
        print(f"Error parsing cards: {s}, error: {e}")
        return []

df['winner_cards'] = df['winner.cards.list'].apply(parse_cards)
df['loser_cards'] = df['loser.cards.list'].apply(parse_cards)

# Load card names and images
print("Loading card names and images...")
df_cards = pd.read_csv(CARD_FILE, usecols=['team.card1.id', 'team.card1.name', 'team.card1.image'])
card_name_map = dict(zip(df_cards['team.card1.id'].astype(str), df_cards['team.card1.name']))
card_image_map = dict(zip(df_cards['team.card1.id'].astype(str), df_cards['team.card1.image']))

# Compute global card statistics
print("Computing global card statistics...")
total_matches = len(df)
all_cards = []
for idx, row in df.iterrows():
    for c in row['winner_cards']:
        all_cards.append({'card': c, 'win': 1})
    for c in row['loser_cards']:
        all_cards.append({'card': c, 'win': 0})

cards_df = pd.DataFrame(all_cards)
card_summary = cards_df.groupby('card').agg(
    usage=('card', 'count'),
    wins=('win', 'sum')
).reset_index()

# Map card names, images and compute rates
card_summary['card_name'] = card_summary['card'].map(card_name_map)
card_summary['card_image'] = card_summary['card'].map(card_image_map)

# CORRECT: Global usage rate as percentage of decks (not matches)
total_decks_global = total_matches * 2  # Each match has 2 decks
card_summary['usage_rate'] = (card_summary['usage'] / total_decks_global * 100).round(2)
card_summary['win_rate'] = (card_summary['wins'] / card_summary['usage'] * 100).round(2)

# Select and rename columns - NOW INCLUDES IMAGE
card_summary = card_summary[['card_name', 'card_image', 'usage_rate', 'win_rate']].rename(columns={'card_name': 'card'})
card_summary.to_json(OUT_DIR / "card_summary.json", orient='records')

# Free up memory
del cards_df, all_cards
gc.collect()

# --- Card summary per arena (OPTIMIZED) ---
print("Processing card summary per arena...")

# Process arenas one by one to avoid memory issues
arenas = sorted(df['arena'].unique())
print(f"Processing {len(arenas)} arenas...")

# Calculate total decks per arena first
arena_total_matches = df.groupby('arena').size().reset_index(name='total_matches')
arena_total_decks = arena_total_matches.copy()
arena_total_decks['total_decks'] = arena_total_decks['total_matches'] * 2

all_arena_cards = []

for arena in arenas:
    print(f"Processing arena {arena}...")
    
    # Filter data for this arena only
    arena_df = df[df['arena'] == arena].copy()
    
    # Process winner cards
    winner_cards = arena_df[['winner_cards']].copy()
    winner_cards['win'] = 1
    winner_cards = winner_cards.rename(columns={'winner_cards': 'cards'})
    
    # Process loser cards
    loser_cards = arena_df[['loser_cards']].copy()
    loser_cards['win'] = 0
    loser_cards = loser_cards.rename(columns={'loser_cards': 'cards'})
    
    # Combine and explode
    arena_all_cards = pd.concat([winner_cards, loser_cards], ignore_index=True)
    arena_all_cards = arena_all_cards.explode('cards').rename(columns={'cards': 'card'})
    arena_all_cards = arena_all_cards.dropna(subset=['card'])
    
    # Group by card
    arena_card_summary = arena_all_cards.groupby('card').agg(
        usage=('card', 'count'),
        wins=('win', 'sum')
    ).reset_index()
    
    # Calculate rates
    arena_decks = arena_total_decks[arena_total_decks['arena'] == arena]['total_decks'].iloc[0]
    arena_card_summary['usage_rate'] = (arena_card_summary['usage'] / arena_decks * 100).round(2)
    arena_card_summary['win_rate'] = (arena_card_summary['wins'] / arena_card_summary['usage'] * 100).round(2)
    
    # Add arena info
    arena_card_summary['arena'] = arena
    arena_card_summary['total_decks'] = arena_decks
    
    # Add card names and images
    arena_card_summary['card_name'] = arena_card_summary['card'].map(card_name_map)
    arena_card_summary['card_image'] = arena_card_summary['card'].map(card_image_map)
    
    all_arena_cards.append(arena_card_summary)
    
    # Free memory
    del arena_df, winner_cards, loser_cards, arena_all_cards, arena_card_summary
    gc.collect()

# Combine all arena data
print("Combining arena data...")
card_arena_summary = pd.concat(all_arena_cards, ignore_index=True)

# Select final columns and sort - NOW INCLUDES IMAGE
card_arena_summary = card_arena_summary[['arena', 'card', 'card_name', 'card_image', 'usage', 'wins', 'win_rate', 'usage_rate', 'total_decks']]
card_arena_summary = card_arena_summary.sort_values(['arena', 'usage'], ascending=[True, False])

# Save to JSON
print("Saving card summary per arena...")
card_arena_summary.to_json(OUT_DIR / "card_summary_per_arena.json", orient='records')

# Free memory
del all_arena_cards
gc.collect()

# Verification: Check if global and arena calculations match
print("\nVerifying calculations...")
global_knight = card_summary[card_summary['card'] == 'Knight']
if not global_knight.empty:
    knight_global_usage = global_knight.iloc[0]['usage_rate']
    print(f"Global Knight usage rate: {knight_global_usage}%")
    
    # Calculate what Knight usage should be across all arenas
    knight_arena_data = card_arena_summary[card_arena_summary['card_name'] == 'Knight']
    if not knight_arena_data.empty:
        total_knight_usage = knight_arena_data['usage'].sum()
        total_all_decks = arena_total_decks['total_decks'].sum()
        calculated_usage = (total_knight_usage / total_all_decks * 100).round(2)
        print(f"Calculated Knight usage from arena data: {calculated_usage}%")
        print(f"Total Knight usage: {total_knight_usage}")
        print(f"Total decks: {total_all_decks}")
        
        # Check individual arena usage rates
        print("\nIndividual arena usage rates for Knight:")
        for _, arena_data in knight_arena_data.iterrows():
            print(f"  Arena {arena_data['arena']}: {arena_data['usage_rate']}% (usage: {arena_data['usage']}, decks: {arena_data['total_decks']})")

# --- Deck summary (SIMPLIFIED) ---
print("Processing deck summary...")

# Sample a subset of data for deck analysis to avoid memory issues
sample_size = min(50000, len(df))
df_sample = df.sample(n=sample_size, random_state=42)

def deck_sig_fast(cards):
    return frozenset(cards) if cards else frozenset()

# Create deck signatures
df_sample['winner_deck'] = df_sample['winner_cards'].apply(deck_sig_fast)
df_sample['loser_deck'] = df_sample['loser_cards'].apply(deck_sig_fast)

# Process decks
winner_decks = df_sample[['winner_deck']].copy()
winner_decks['win'] = 1
winner_decks = winner_decks.rename(columns={'winner_deck': 'deck'})

loser_decks = df_sample[['loser_deck']].copy()
loser_decks['win'] = 0
loser_decks = loser_decks.rename(columns={'loser_deck': 'deck'})

all_decks = pd.concat([winner_decks, loser_decks], ignore_index=True)

deck_summary = all_decks.groupby('deck').agg(
    usage=('deck', 'count'),
    wins=('win', 'sum')
).reset_index()

# Convert frozenset back to sorted string
deck_summary['deck_string'] = deck_summary['deck'].apply(lambda x: '|'.join(sorted(x)) if x else '')
deck_summary['win_rate'] = (deck_summary['wins'] / deck_summary['usage'] * 100).round(2)

# Sort by usage and take top decks
deck_summary = deck_summary.sort_values('usage', ascending=False).head(200)
deck_summary = deck_summary[['deck_string', 'usage', 'wins', 'win_rate']].rename(columns={'deck_string': 'deck'})

print("Saving deck summary...")
deck_summary.to_json(OUT_DIR / "deck_summary.json", orient='records')

# --- Arena summary ---
print("Processing arena summary...")
arena_summary = df.groupby('arena').agg(
    avg_duration=('duration','mean'),
    matches=('duration','count')
).reset_index()
arena_summary['avg_duration'] = arena_summary['avg_duration'].round(1)
arena_summary.to_json(OUT_DIR / "arena_summary.json", orient='records')

# --- Daily arena stats ---
print("Processing daily stats...")
# Sample daily stats to avoid memory issues
daily_sample_size = min(100000, len(df))
df_daily_sample = df.sample(n=daily_sample_size, random_state=42)
daily_stats = df_daily_sample.groupby(['date','arena']).agg(
    avg_duration=('duration','mean'),
    matches=('duration','count')
).reset_index()
daily_stats['avg_duration'] = daily_stats['avg_duration'].round(1)
daily_stats.to_json(OUT_DIR / "daily_stats.json", orient='records')

# Output summary in console
print("\n" + "="*50)
print("PROCESSING COMPLETE")
print("="*50)
print("Processed JSON data saved to 'processed/'")
print(f"\nDataset Summary:")
print(f"Total matches analyzed: {len(df):,}")
print(f"Total arenas: {df['arena'].nunique()}")
print(f"Total unique cards: {card_summary['card'].nunique()}")

print(f"\nCrown Difference Summary:")
for crown_diff in [1, 2, 3]:
    count = len(df[df['crown_difference'] == crown_diff])
    percentage = (count / len(df)) * 100
    print(f"  {crown_diff}-crown difference: {count:,} matches ({percentage:.1f}%)")

print(f"\nCard Summary Per Arena:")
print(f"Total arenas with card data: {card_arena_summary['arena'].nunique()}")
print(f"Total card-arena combinations: {len(card_arena_summary):,}")

# Show sample usage rates to verify the fix
print(f"\nSample Card Usage Rates (should be <= 100%):")
sample_cards = card_arena_summary.head(5)
for _, card in sample_cards.iterrows():
    print(f"  {card['card_name']} in Arena {card['arena']}: {card['usage_rate']}% usage, {card['win_rate']}% win rate")

print(f"\nDeck Summary (sampled {sample_size} matches):")
print(f"Top decks analyzed: {len(deck_summary)}")
print(f"Most popular deck usage: {deck_summary['usage'].iloc[0]:,} matches")

print(f"\nAll processed files saved to: {OUT_DIR}")