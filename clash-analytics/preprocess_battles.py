import pandas as pd
from pathlib import Path
import json

DATA_FILE = Path("/data/BattlesStaging_01042021_WL_tagged.csv")
OUT_DIR = Path("processed")
OUT_DIR.mkdir(exist_ok=True)

df = pd.read_csv(DATA_FILE)

# --- Clean datetime ---
df['battleTime'] = pd.to_datetime(df['battleTime'], errors='coerce')
df = df.dropna(subset=['battleTime'])
df['date'] = df['battleTime'].dt.date

# --- Create arena column early ---
df['arena'] = df['arena.id'].fillna(0).astype(int)

# --- Duration ---
df['duration'] = 120 + (df['winner.crowns'].fillna(0) + df['loser.crowns'].fillna(0)) * 45

# --- Crown Difference Analysis ---
# Calculate crown difference for each match
df['crown_difference'] = abs(df['winner.crowns'] - df['loser.crowns'])

# Count games by crown difference
crown_diff_summary = df['crown_difference'].value_counts().reset_index()
crown_diff_summary.columns = ['crown_difference', 'count']
crown_diff_summary = crown_diff_summary.sort_values('crown_difference')

# Calculate win rates by crown difference
crown_diff_analysis = df.groupby('crown_difference').agg(
    total_matches=('crown_difference', 'count'),
    avg_winner_crowns=('winner.crowns', 'mean'),
    avg_loser_crowns=('loser.crowns', 'mean'),
    avg_duration=('duration', 'mean')
).reset_index()
crown_diff_analysis['avg_winner_crowns'] = crown_diff_analysis['avg_winner_crowns'].round(2)
crown_diff_analysis['avg_loser_crowns'] = crown_diff_analysis['avg_loser_crowns'].round(2)
crown_diff_analysis['avg_duration'] = crown_diff_analysis['avg_duration'].round(1)

# Save crown difference analysis
crown_diff_analysis.to_json(OUT_DIR / "crown_difference_summary.json", orient='records')

# --- Detailed breakdown by crown difference ---
crown_breakdown = []
for crown_diff in [1, 2, 3]:
    crown_games = df[df['crown_difference'] == crown_diff]
    total_games = len(crown_games)
    
    # Games where winner had more crowns (normal case)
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

# Save detailed crown breakdown
with open(OUT_DIR / "crown_breakdown.json", 'w') as f:
    json.dump(crown_breakdown, f, indent=2)

# --- Crown difference games per arena ---
crown_diff_per_arena = df.groupby(['arena', 'crown_difference']).size().reset_index(name='count')

# Pivot to have crown differences as columns
crown_diff_pivot = crown_diff_per_arena.pivot(index='arena', columns='crown_difference', values='count').fillna(0)

# Reset index and rename columns
crown_diff_pivot = crown_diff_pivot.reset_index()
crown_diff_pivot.columns = ['arena', 'crown_1_games', 'crown_2_games', 'crown_3_games']

# Calculate total games per arena
crown_diff_pivot['total_games'] = crown_diff_pivot['crown_1_games'] + crown_diff_pivot['crown_2_games'] + crown_diff_pivot['crown_3_games']

# Calculate relative percentages (each arena sums to 100%)
crown_diff_pivot['crown_1_percentage'] = round((crown_diff_pivot['crown_1_games'] / crown_diff_pivot['total_games']) * 100, 2)
crown_diff_pivot['crown_2_percentage'] = round((crown_diff_pivot['crown_2_games'] / crown_diff_pivot['total_games']) * 100, 2)
crown_diff_pivot['crown_3_percentage'] = round((crown_diff_pivot['crown_3_games'] / crown_diff_pivot['total_games']) * 100, 2)

# Save to JSON
crown_diff_pivot.to_json(OUT_DIR / "crown_diff_per_arena.json", orient='records')

# --- Cards ---
def parse_cards(s):
    if pd.isna(s) or s in ['""', "[]"]:
        return []
    s = s.replace('[','').replace(']','').replace("'", "").strip()
    if not s: return []
    return [c.strip() for c in s.split(',') if c.strip()]

df['winner_cards'] = df['winner.cards.list'].apply(parse_cards)
df['loser_cards'] = df['loser.cards.list'].apply(parse_cards)

# --- Card summary ---
all_cards = []
for idx, row in df.iterrows():
    for c in row['winner_cards']:
        all_cards.append({'card': c, 'win': 1})
    for c in row['loser_cards']:
        all_cards.append({'card': c, 'win': 0})

cards_df = pd.DataFrame(all_cards)
card_summary = cards_df.groupby('card').agg(
    usage=('card','count'),
    wins=('win','sum')
).reset_index()
card_summary['win_rate'] = (card_summary['wins'] / card_summary['usage']).round(3)
card_summary.to_json(OUT_DIR / "card_summary.json", orient='records')

# --- Deck summary ---
def deck_sig(cards):
    return '|'.join(sorted(cards)) if cards else ''

df['winner_deck'] = df['winner_cards'].apply(deck_sig)
df['loser_deck'] = df['loser_cards'].apply(deck_sig)

all_decks = []
for idx, row in df.iterrows():
    all_decks.append({'deck': row['winner_deck'], 'win': 1})
    all_decks.append({'deck': row['loser_deck'], 'win': 0})

decks_df = pd.DataFrame(all_decks)
deck_summary = decks_df.groupby('deck').agg(
    usage=('deck','count'),
    wins=('win','sum')
).reset_index()
deck_summary['win_rate'] = (deck_summary['wins'] / deck_summary['usage']).round(3)
deck_summary = deck_summary.sort_values('usage', ascending=False).head(200)
deck_summary.to_json(OUT_DIR / "deck_summary.json", orient='records')

# --- Arena summary per arena ---
arena_summary = df.groupby('arena').agg(
    avg_duration=('duration','mean'),
    matches=('duration','count')
).reset_index()
arena_summary['avg_duration'] = arena_summary['avg_duration'].round(1)
arena_summary.to_json(OUT_DIR / "arena_summary.json", orient='records')

# --- Daily arena stats ---
daily_stats = df.groupby(['date','arena']).agg(
    avg_duration=('duration','mean'),
    matches=('duration','count')
).reset_index()
daily_stats['avg_duration'] = daily_stats['avg_duration'].round(1)
daily_stats.to_json(OUT_DIR / "daily_stats.json", orient='records')

print("Processed JSON data saved to 'processed/'")
print(f"\nCrown Difference Summary:")
print(f"Total matches analyzed: {len(df)}")
for crown_diff in [1, 2, 3]:
    count = len(df[df['crown_difference'] == crown_diff])
    percentage = (count / len(df)) * 100
    print(f"  {crown_diff}-crown difference: {count} matches ({percentage:.1f}%)")

print(f"\nCrown Difference per Arena Summary:")
print(f"Arenas analyzed: {len(crown_diff_pivot)}")
print(f"Total games by crown difference across all arenas:")
print(f"  1-crown: {crown_diff_pivot['crown_1_games'].sum():,} games")
print(f"  2-crown: {crown_diff_pivot['crown_2_games'].sum():,} games")
print(f"  3-crown: {crown_diff_pivot['crown_3_games'].sum():,} games")

# Print sample of relative percentages for first few arenas
print(f"\nSample of relative percentages per arena (first 5 arenas):")
for i, row in crown_diff_pivot.head().iterrows():
    print(f"Arena {row['arena']}: {row['crown_1_percentage']}% 1-crown, {row['crown_2_percentage']}% 2-crown, {row['crown_3_percentage']}% 3-crown")