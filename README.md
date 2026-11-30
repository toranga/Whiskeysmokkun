# Viskímenn

Einföld **vefsíða** fyrir jólasmökkun á viskí — farsímafyrst. Blindar umferðir, athugasemdir félaga, afhjúpun flösku og innsigluð stigatafla.

Kóðinn býr á GitHub. Þetta er **ekki** Cursor publish-app; keyrðu sem venjulegan Node-vef svo allir símar deili sömu gögnum.

## Af hverju ekki GitHub Pages eitt og sér?

GitHub Pages hýsir aðeins kyrrstætt HTML. Smökkunin þarf sameiginlegan bakenda (innskráning, umferðir, afhjúpun). Notaðu LAN á kvöldinu eða tengdu þetta repo við ókeypis Node-hýsingu.

## Keyrsla (local / LAN fyrir síma)

```bash
npm install
BOOTSTRAP_SECRET='veldu-lykil-a.m.k.-16-stafi' SESSION_SECRET='annar-lykill-a.m.k.-16' env -u DATABASE_URL npm run dev
```

Á smökkunarkvöldi (sama Wi‑Fi):

```bash
BOOTSTRAP_SECRET='...' SESSION_SECRET='...' env -u DATABASE_URL npm run build
BOOTSTRAP_SECRET='...' SESSION_SECRET='...' env -u DATABASE_URL npm start -- --hostname 0.0.0.0 --port 3000
```

Finndu LAN-IP tölvunnar (t.d. `192.168.1.20`) — gestir opna `http://192.168.1.20:3000` í símanum.

## Fyrsta uppsetning

1. Opnaðu síðuna
2. Sláðu inn `BOOTSTRAP_SECRET`
3. Stofnaðu gestgjafa (notandanafn + aðgangskóði)

## Flæði gestgjafa

1. Stofna gesti → afrita kóða
2. Stofna umferð með raunverulegri flösku
3. Opna afhjúpunartengil (innskráð(ur) gestgjafi)
4. Afhjúpa stigatöflu í lokin

## Stigagjöf (10 / umferð)

- Destillerí: 5  
- Aldur: 0–3  
- Styrkur: 0–2  
- Bragðnótur: óstiggefnar

## Hýsing frá GitHub

Tengdu þetta repo við Render, Railway, Fly.io o.s.frv. Settu env:

- `SESSION_SECRET` (≥16)
- `BOOTSTRAP_SECRET` (≥16)
- `DATABASE_URL` (Postgres) — annars PGlite (tapast við restart)
