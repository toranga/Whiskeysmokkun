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

Enginn sjálfgefinn gestgjafi. Fyrsta heimsókn stofnar gestgjafa **aðeins** með `BOOTSTRAP_SECRET`.

Secrets (a.m.k. 16 stafir hvor):

- `SESSION_SECRET` — undirritar lotukökur
- `BOOTSTRAP_SECRET` — nauðsynlegt til að stofna fyrsta gestgjafa

Local dæmi:

```bash
BOOTSTRAP_SECRET='local-bootstrap-at-least-16' env -u DATABASE_URL npm run dev
```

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
