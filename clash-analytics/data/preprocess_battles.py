import pandas as pd
from pathlib import Path
import json

DATA_FILE = Path("BattlesStaging_01042021_WL_tagged.csv")
OUT_DIR = Path("processed")
OUT_DIR.mkdir(exist_ok=True)

df = pd.read_csv(DATA_FILE)

# --- Clean datetime ---
df['battleTime'] = pd.to_datetime(df['battleTime'], errors='coerce')
df = df.dropna(subset=['battleTime'])
df['date'] = df['battleTime'].dt.date

# --- Duration ---
df['duration'] = 120 + (df['winner.crowns'].fillna(0) + df['loser.crowns'].fillna(0)) * 45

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
df['arena'] = df['arena.id'].fillna(0).astype(int)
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
