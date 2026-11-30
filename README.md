# Viskímenn

Jólasmökkun á viskí — blindar umferðir, athugasemdir félaga eftir innsendingu, afhjúpunartenglar fyrir gestgjafa og innsigluð stigatafla.

## Keyrsla á local

```bash
npm install
env -u DATABASE_URL npm run dev
```

Opnaðu [http://127.0.0.1:3000](http://127.0.0.1:3000).

Án `DATABASE_URL` er PGlite notað. Birting fær Postgres via `cursor-app.json`.

## Fyrsta uppsetning

Enginn sjálfgefinn gestgjafi. Fyrsta heimsókn býður upp á að stofna gestgjafa (notandanafn + aðgangskóði a.m.k. 8 stafir).

Í birtingu þarf `SESSION_SECRET` (a.m.k. 16 stafir).

## Flæði gestgjafa

1. Stofna gesti (nöfn → aðgangskóðar; afrita lista við stofnun)
2. Stofna umferð með raunverulegri flösku
3. Opna/afrita **afhjúpunartengil** (`/reveal/[token]`) — krefst innskráningar gestgjafa
4. Í lok næturinnar: afhjúpa stigatöflu sérstaklega

## Stigagjöf (10 / umferð)

- Destillerí: 5 (normaliserað nákvæmt match)
- Aldur: 0–3 (nákvæmt / ±1 / ±2, eða NAS)
- Styrkur: 0–2 (nákvæmt / ±1% ABV)
- Bragðnótur: óstiggefnar
