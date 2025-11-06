import pandas as pd
from pathlib import Path
import json
import gc
from collections import defaultdict

# File paths
DATA_FILE = Path("data/BattlesStaging_01042021_WL_tagged.csv")
CARD_FILE = Path("data/CardMasterListSeason18_12082020.xls")

OUT_DIR = Path("data/processed")
OUT_DIR.mkdir(exist_ok=True)

def none_if_nan(value):
    return None if pd.isna(value) else value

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

# Load ALL card attributes from XLS file
print("Loading ALL card attributes...")
df_cards = pd.read_csv(CARD_FILE)

# Create a mapping of card ID to all attributes (except the ID column itself)
card_attributes_map = {}
for _, row in df_cards.iterrows():
    card_id = str(row['team.card1.id'])
    attributes = {col: row[col] for col in df_cards.columns if col != 'team.card1.id'}
    card_attributes_map[card_id] = attributes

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

# Calculate rates
total_decks_global = total_matches * 2  # Each match has 2 decks
card_summary['usage_rate'] = (card_summary['usage'] / total_decks_global * 100).round(2)
card_summary['win_rate'] = (card_summary['wins'] / card_summary['usage'] * 100).round(2)

# --- Create comprehensive card details with all attributes + win/usage rates ---
print("Creating comprehensive card details...")
card_details = []

for _, card_row in card_summary.iterrows():
    card_id = card_row['card']
    
    if card_id in card_attributes_map:
        card_attrs = card_attributes_map[card_id]
        
        card_detail = {
            'id': card_id,
            'name': none_if_nan(card_attrs.get('team.card1.name', 'Unknown')),
            'image': none_if_nan(card_attrs.get('team.card1.image', '')),
            'hp': none_if_nan(card_attrs.get('team.card1.hp', None)),
            'damage': none_if_nan(card_attrs.get('team.card1.damage', None)),
            'radius': none_if_nan(card_attrs.get('team.card1.radius', None)),
            'hitspeed': none_if_nan(card_attrs.get('team.card1.hitspeed', None)),
            'speed': none_if_nan(card_attrs.get('team.card1.speed', None)),
            'range': none_if_nan(card_attrs.get('team.card1.range', None)),
            'deathdamage': none_if_nan(card_attrs.get('team.card1.deathdamage', None)),
            'shield': none_if_nan(card_attrs.get('team.card1.sheild', None)),
            'duration': none_if_nan(card_attrs.get('team.card1.duration', None)),
            'towerdamage': none_if_nan(card_attrs.get('team.card1.towerdamage', None)),
            'buildingdamage': none_if_nan(card_attrs.get('team.card1.buildingdamage', None)),
            'elixir': none_if_nan(card_attrs.get('team.card1.elexir', None)),
            'type': none_if_nan(card_attrs.get('team.card1.type', None)),
            'win_rate': none_if_nan(card_row['win_rate']),
            'usage_rate': none_if_nan(card_row['usage_rate']),
            'total_usage': int(card_row['usage']),
            'total_wins': int(card_row['wins'])
        }
        card_details.append(card_detail)
    else:
        print(f"Warning: Card ID {card_id} not found in card attributes map")

# Sort by usage rate (most popular first)
card_details.sort(key=lambda x: x['usage_rate'], reverse=True)

# Save comprehensive card details
print("Saving card details...")
with open(OUT_DIR / "card_details.json", 'w') as f:
    json.dump(card_details, f, indent=2)

# Also save the simplified card summary (for backward compatibility)
card_summary_simple = card_summary[['card', 'usage_rate', 'win_rate']].copy()
card_summary_simple['card_name'] = card_summary_simple['card'].map(lambda x: card_attributes_map.get(x, {}).get('team.card1.name', 'Unknown'))
card_summary_simple['card_image'] = card_summary_simple['card'].map(lambda x: card_attributes_map.get(x, {}).get('team.card1.image', ''))
card_summary_simple = card_summary_simple[['card_name', 'card_image', 'usage_rate', 'win_rate']].rename(columns={'card_name': 'card'})
card_summary_simple.to_json(OUT_DIR / "card_summary.json", orient='records')

# Free up memory
del cards_df, all_cards
gc.collect()

# --- Card summary per arena (OPTIMIZED) ---
print("Processing card summary per arena...")

arenas = sorted(df['arena'].unique())
print(f"Processing {len(arenas)} arenas...")

arena_total_matches = df.groupby('arena').size().reset_index(name='total_matches')
arena_total_decks = arena_total_matches.copy()
arena_total_decks['total_decks'] = arena_total_decks['total_matches'] * 2

all_arena_cards = []

for arena in arenas:
    print(f"Processing arena {arena}...")
    
    arena_df = df[df['arena'] == arena].copy()
    
    winner_cards = arena_df[['winner_cards']].copy()
    winner_cards['win'] = 1
    winner_cards = winner_cards.rename(columns={'winner_cards': 'cards'})
    
    loser_cards = arena_df[['loser_cards']].copy()
    loser_cards['win'] = 0
    loser_cards = loser_cards.rename(columns={'loser_cards': 'cards'})
    
    arena_all_cards = pd.concat([winner_cards, loser_cards], ignore_index=True)
    arena_all_cards = arena_all_cards.explode('cards').rename(columns={'cards': 'card'})
    arena_all_cards = arena_all_cards.dropna(subset=['card'])
    
    arena_card_summary = arena_all_cards.groupby('card').agg(
        usage=('card', 'count'),
        wins=('win', 'sum')
    ).reset_index()
    
    arena_decks = arena_total_decks[arena_total_decks['arena'] == arena]['total_decks'].iloc[0]
    arena_card_summary['usage_rate'] = (arena_card_summary['usage'] / arena_decks * 100).round(2)
    arena_card_summary['win_rate'] = (arena_card_summary['wins'] / arena_card_summary['usage'] * 100).round(2)
    
    arena_card_summary['arena'] = arena
    arena_card_summary['total_decks'] = arena_decks
    
    arena_card_summary['card_name'] = arena_card_summary['card'].map(lambda x: card_attributes_map.get(x, {}).get('team.card1.name', 'Unknown'))
    arena_card_summary['card_image'] = arena_card_summary['card'].map(lambda x: card_attributes_map.get(x, {}).get('team.card1.image', ''))
    
    all_arena_cards.append(arena_card_summary)
    
    del arena_df, winner_cards, loser_cards, arena_all_cards, arena_card_summary
    gc.collect()

print("Combining arena data...")
card_arena_summary = pd.concat(all_arena_cards, ignore_index=True)

card_arena_summary = card_arena_summary[['arena', 'card', 'card_name', 'card_image', 'usage', 'wins', 'win_rate', 'usage_rate', 'total_decks']]
card_arena_summary = card_arena_summary.sort_values(['arena', 'usage'], ascending=[True, False])

print("Saving card summary per arena...")
card_arena_summary.to_json(OUT_DIR / "card_summary_per_arena.json", orient='records')

del all_arena_cards
gc.collect()

# --- OPTIMIZED: Enhanced deck analysis with crown statistics ---
print("Processing enhanced deck analysis...")

# Use larger sample for better deck statistics (but not too large)
deck_sample_size = min(100000, len(df))
print(f"Using sample of {deck_sample_size} matches for deck analysis...")
df_deck_sample = df.sample(n=deck_sample_size, random_state=42)

# Create deck signature function
def deck_to_sorted_list(cards):
    return sorted(cards) if cards else []

# Process decks in batches to save memory
print("Processing decks in batches...")
deck_stats = defaultdict(lambda: {'usage': 0, 'wins': 0, 'total_crowns': 0, 'elixir_sum': 0})

# Process winner decks
for idx, row in df_deck_sample.iterrows():
    if row['winner_cards']:
        deck_cards = deck_to_sorted_list(row['winner_cards'])
        if len(deck_cards) == 8:  # Only complete decks
            deck_key = '|'.join(deck_cards)
            deck_stats[deck_key]['usage'] += 1
            deck_stats[deck_key]['wins'] += 1
            deck_stats[deck_key]['total_crowns'] += row['winner.crowns']
            # Calculate elixir cost
            total_elixir = sum([card_attributes_map.get(c, {}).get('team.card1.elexir', 0) for c in deck_cards if c in card_attributes_map])
            deck_stats[deck_key]['elixir_sum'] += total_elixir / 8

# Process loser decks  
for idx, row in df_deck_sample.iterrows():
    if row['loser_cards']:
        deck_cards = deck_to_sorted_list(row['loser_cards'])
        if len(deck_cards) == 8:  # Only complete decks
            deck_key = '|'.join(deck_cards)
            deck_stats[deck_key]['usage'] += 1
            deck_stats[deck_key]['wins'] += 0  # loser doesn't get a win
            deck_stats[deck_key]['total_crowns'] += row['loser.crowns']
            # Calculate elixir cost
            total_elixir = sum([card_attributes_map.get(c, {}).get('team.card1.elexir', 0) for c in deck_cards if c in card_attributes_map])
            deck_stats[deck_key]['elixir_sum'] += total_elixir / 8

print(f"Found {len(deck_stats)} unique decks")

# Convert to list and calculate metrics
enhanced_deck_summary = []
for deck_string, stats in deck_stats.items():
    cards = deck_string.split('|')
    
    # Get card names and images
    card_details_list = []
    for card_id in cards:
        if card_id in card_attributes_map:
            card_details_list.append({
                'id': card_id,
                'name': card_attributes_map[card_id].get('team.card1.name', 'Unknown'),
                'image': card_attributes_map[card_id].get('team.card1.image', ''),
                'elixir': card_attributes_map[card_id].get('team.card1.elexir', 0)
            })
    
    enhanced_deck_summary.append({
        'deck': deck_string,
        'cards': card_details_list,
        'usage': stats['usage'],
        'wins': stats['wins'],
        'win_rate': round((stats['wins'] / stats['usage'] * 100), 2) if stats['usage'] > 0 else 0,
        'avg_crowns': round(stats['total_crowns'] / stats['usage'], 2) if stats['usage'] > 0 else 0,
        'avg_elixir': round(stats['elixir_sum'] / stats['usage'], 2) if stats['usage'] > 0 else 0
    })

# Sort by usage and take top 1000 (more than before for better filtering)
enhanced_deck_summary.sort(key=lambda x: x['usage'], reverse=True)
enhanced_deck_summary = enhanced_deck_summary[:1000]

print(f"Saving enhanced deck summary (top {len(enhanced_deck_summary)} decks)...")
with open(OUT_DIR / "deck_analysis.json", 'w') as f:
    json.dump(enhanced_deck_summary, f, indent=2)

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
print(f"Total unique cards: {len(card_details)}")

print(f"\nCrown Difference Summary:")
for crown_diff in [1, 2, 3]:
    count = len(df[df['crown_difference'] == crown_diff])
    percentage = (count / len(df)) * 100
    print(f"  {crown_diff}-crown difference: {count:,} matches ({percentage:.1f}%)")

print(f"\nCard Details Created:")
print(f"Total cards with full details: {len(card_details)}")
print(f"Most used card: {card_details[0]['name']} ({card_details[0]['usage_rate']}% usage)")

print(f"\nDeck Analysis:")
print(f"Total unique decks analyzed: {len(enhanced_deck_summary)}")
if enhanced_deck_summary:
    print(f"Most used deck: {len(enhanced_deck_summary[0]['cards'])} cards, {enhanced_deck_summary[0]['usage']} uses")
    print(f"  Win rate: {enhanced_deck_summary[0]['win_rate']}%")
    print(f"  Avg crowns: {enhanced_deck_summary[0]['avg_crowns']}")
    print(f"  Avg elixir: {enhanced_deck_summary[0]['avg_elixir']}")

print(f"\nAll processed files saved to: {OUT_DIR}")