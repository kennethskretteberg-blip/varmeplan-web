# 257-web · Personvernsiden: tjenester nettsiden henter fra, og regioner

Løp 257 (oppfølging av løp 246), spørsmål 28. 03.12.2026, `main`, ikke pushet, ingen SQL.
Mappa heter `257-personvern` fordi `docs/257/` alt er brukt av kabel-257 (`659467e`).

## STEG 0 — målt

Alle adresser som starter med `https://` i `index.html`, `admin.html` og `personvern/index.html`
(pluss `varmeplan-3d.js`, som laster three.js):

| Adresse | Hvor | Hva |
|---|---|---|
| `fonts.googleapis.com`, `fonts.gstatic.com` | alle tre | Skrift (Inter, Space Grotesk) |
| `cdn.jsdelivr.net` | `index.html`, `admin.html`, `varmeplan-3d.js` | supabase-js, xlsx, clipper-lib, pdfjs-dist, three.js |
| `unpkg.com` | `index.html` | jsPDF |
| `www.youtube-nocookie.com` | `index.html` | Instruksjonsvideo, først når den åpnes |
| `ws.geonorge.no`, `cache.kartverket.no` | `index.html` | Adressesøk og kartfliser (raden fantes) |
| `varmeplan-roof.fly.dev`, `lumelo-backend.fly.dev` | `index.html` | Karttjenesten og tolkemotoren (raden fantes) |
| `*.supabase.co` | `index.html`, `admin.html` | Raden fantes |

Ikke tjenester: `varmeplan.no` (egen), `www.datatilsynet.no` (lenke), `xxx.trycloudflare.com`
(eksempeltekst i et felt), `example.invalid` og `https://x` (testdata).

**Ingen flere tjenester enn de prompten nevner.** Ingen analyse eller sporing: 0 treff på Google
Analytics, Tag Manager, Plausible, Hotjar, Meta, Vercel Analytics, Sentry, PostHog, Mixpanel, Clarity.

**Fly.io:** `primary_region = "arn"` i både `~/Code/varmeplan-roof/fly.toml` og
`~/Code/varmeplan-motor/fly.toml` (appen `lumelo-backend`). Stockholm, begge.

## Endret

`personvern/index.html` og utkastet `dokumenter/Varmeplan-personvernerklaering-utkast.md` (like):

- Tre nye rader: **Google Fonts**, **jsDelivr / unpkg**, **YouTube (youtube-nocookie)**, med teksten fra prompten.
- Fly.io: «Stockholm (Sverige)», merket fjernet.
- Resend: «EU (Irland)» + merket «[KONTROLLER: antatt ut fra DNS-navnet rsend-euw1, ikke bekreftet hos Resend]».
- Vercel: «Globalt nettverk (Vercel Inc., USA)» + merket «[KONTROLLER region]».
- Analyse: «Vi bruker ikke analyseverktøy eller reklame, verken i appen eller på nettsiden.» Merket fjernet.
- Gul boks og `noindex` står.

**[KONTROLLER]-merker igjen: to** (Vercel og Resend). Før: fire.

`index.html`: bare `_personvernRegressionTest251`, som har fått del D (ti nye sjekker): radene,
regionene, analyse-setningen, og at hver adresse utenfra i de tre filene har en rad i tabellen.
Testen tåler at Kenneth fjerner de to siste merkene.

## Tester

- `_personvernRegressionTest251`: 16/16 → **26/26**.
- Suiten (`docs/257-personvern/probe/kjor.mjs alle`): 114 tester, **8 røde**, de samme åtte uten
  innlogging som før (`_prosjektlaasRegressionTest`, `_kundeforslagRegressionTest`,
  `_takRegressionTest216`, fem `_geo…`). Ingen nye.
- Avvik fra sammenligningsfila: `_takRegressionTest212` sto som 69/70 i
  `docs/257/probe/alle-257-etter.json` og er 70/70 nå. Testen er ikke rørt av denne endringen
  og er ikke kjørt om igjen på HEAD, så jeg vet ikke om den er ustabil.

## Ikke gjort / ikke prøvd

- Vercel er ikke prøvd (ikke pushet). Siden er ikke sett på telefon.
- Regionene til Vercel og Resend er ikke bekreftet (merkene står).
- Kartverket-raden sier ikke noe om IP-adresse, selv om nettleseren kaller dem direkte (spørsmål 2).

Spørsmål: `prompter/feltapp/lop-257-etter-246/SPØRSMÅL.md` nr. 1–5.
