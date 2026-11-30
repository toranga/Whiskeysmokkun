# Viskímenn — Aðventuskalendari

Icelandic Advent whiskey tasting site for 16 members.
Blind guesses on vial dates `1, 2, 4, 5, 7, 10, 11, 12, 15, 17, 18, 19, 21, 22, 23, 24`, live peer updates after you submit, one finale reveal, notes self-scored +1 per day.

## Stack

- Vite + React + TypeScript
- GitHub Pages (`base: /Whiskeysmokkun/`)
- Optional **Supabase** for live sync across phones
- Without Supabase: `localStorage` + `BroadcastChannel` (prufa / same browser)

## Local

```bash
npm install
npm run dev
```

- **Live:** https://toranga.github.io/Whiskeysmokkun/  
- **Prufa / test:** https://toranga.github.io/Whiskeysmokkun/test/  

Prufa host: **Stjóri** / **eik-glod** → tab **Stjórna**.  
Live host: **Stjóri** / **torf-logi**.

## Supabase (phones)

1. Create a free project
2. Run `supabase/schema.sql` in the SQL editor
3. Copy `.env.example` → `.env.local` and fill URL + anon key
4. For Pages: **Settings → Pages → Branch: `gh-pages` / (root)**. Optional secrets `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Deploys from `main` via Actions onto `gh-pages`.

## Scoring (per day)

| Field | Points |
|-------|--------|
| Distillery | 5 |
| Age | 0–3 |
| Strength | 0–2 |
| Contributor | 3 |
| Notes (self at finale) | +1 |

## Prufa / Live

Same site switch on the host desk. Prufa has seed data and **Endurstilla prufugögn**. Live holds the real Advent calendar.
