# Whiskeysmokkun

Christmas whiskey tasting night — blind rounds, peer notes after you submit, per-bottle reveal links for the host, and a sealed leaderboard until scores are unveiled.

## Run locally

```bash
npm install
env -u DATABASE_URL npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000).

Uses in-memory PGlite when `DATABASE_URL` is unset. Published apps get Postgres via `cursor-app.json`.

## Seed host

| Username | Party code | Role |
|----------|------------|------|
| `host`   | `2024`     | Superuser |

Create tasting guests from the host desk — each gets a memorable code like `ember-oak`.

## Host flow

1. Create guests (names → auto party codes; copy handout sheet)
2. Create a round with the true bottle details
3. Copy/open that round’s **reveal link** (`/reveal/[token]`) whenever you want to unveil that bottle
4. At the end of the night, reveal the leaderboard separately

## Scoring (10 pts / round)

- Distillery: 5 (normalized exact match)
- Age: 0–3 (exact / ±1 / ±2, or NAS match)
- Strength: 0–2 (exact / ±1% ABV)
- Tasting notes: unscored
