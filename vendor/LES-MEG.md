# vendor/ – bibliotekene og skriftene Varmeplan bruker

Lagt inn i 264 (09.12.2026, løp 263, plan-steg 1a). Før det ble alt dette hentet fra jsDelivr, unpkg og
Google Fonts hver gang siden ble lastet. Nå serveres det fra samme adresse som appen.

**Ingen fil her er skrevet av oss, og ingen skal endres for hånd.** Ny versjon = ny mappe.
`vercel.json` gir hele `vendor/` ett års cache (`immutable`), så en fil som endres uten nytt navn,
når aldri fram til brukere som alt har den.

## Innhold

| Mappe | Bibliotek | Versjon | Lisens | Lastes av | Når |
|---|---|---|---|---|---|
| `supabase-js-2.120.0/` | @supabase/supabase-js (UMD) | **2.120.0** | MIT | `index.html`, `admin.html` | oppstart |
| `xlsx-0.18.5/` | SheetJS (xlsx.full.min.js) | 0.18.5 | Apache-2.0 | `index.html` | oppstart |
| `jspdf-2.5.2/` | jsPDF (UMD) | 2.5.2 | MIT | `index.html` | oppstart |
| `clipper-lib-6.4.2/` | clipper-lib | 6.4.2 | BSL-1.0 | `index.html` (`_CBL_CLIPPER_URL`) | rett etter oppstart |
| `pdfjs-dist-3.11.174/` | pdf.js + worker | 3.11.174 | Apache-2.0 | `index.html` (`_loadBgPdf`) | når en PDF velges som plantegning |
| `three-0.160.0/` | three (ESM) + OrbitControls | 0.160.0 | MIT | `varmeplan-3d.js` | når 3D-visningen åpnes |
| `fonts-1/` | Inter, IBM Plex Mono, Space Grotesk (`fonts.css`) | Google Fonts 09.12.2026 | OFL-1.1 | `index.html`, `personvern/index.html` | oppstart |
| `fonts-1/` | DM Sans, DM Mono, Syne (`admin.css`) | Google Fonts 09.12.2026 | OFL-1.1 | `admin.html` | oppstart |

`INNHOLD.json` lister hver fil med kilde, størrelse og sha256. `_vendorRegressionTest264` i `index.html`
sammenligner filene med lista og blir rød hvis en fil mangler eller er endret.

## supabase-js: hvorfor 2.120.0

Før 264 sto det `@supabase/supabase-js@2` i `index.html` og `admin.html`. Det gir «nyeste 2.x», og kunne
bytte versjon uten at vi hadde endret noe. 09.12.2026 svarte jsDelivr med 2.120.0 på den adressen
(svarhodet `x-jsd-version`, målt med `docs/264/probe/versjon.mjs`). Det er altså versjonen brukerne
kjørte den dagen. Fila her er `dist/umd/supabase.js` fra npm-pakka, uten kommentaren jsDelivr la foran.

## three: to filer, én linje endret

jsDelivrs `+esm`-adresse lager fila på forespørsel og kan ikke kopieres. Her ligger i stedet pakkas egne
ESM-filer: `build/three.module.min.js` og `examples/jsm/controls/OrbitControls.js`. OrbitControls
importerer fra `'three'`, et navn nettleseren ikke kan slå opp. **Den ene linja** er skrevet om til
`from './three.module.min.js'` (gjøres av `hent.mjs`). Da deler de to filene samme three.

## Skriftene

`fonts.css` og `admin.css` er svaret fra Google Fonts for nøyaktig de spørringene sidene brukte før 264,
med `url()` skrevet om til filene i mappa. Vekter, `unicode-range` og `font-display: swap` er uendret:

- Inter 400, 500, 600, 700 (variabel skrift, én fil per tegnsett)
- IBM Plex Mono 400, 500
- Space Grotesk 400, 500, 700 (variabel)
- admin: DM Sans 300–600 (variabel), DM Mono 400 og 500, Syne 700 og 800

Alle tegnsettene Google tilbyr er med (latin, latin-ext, kyrillisk, gresk, vietnamesisk). Nettleseren
henter bare de filene teksten på siden trenger; en vanlig norsk side henter to–tre.

## Oppgradere et bibliotek

Se «Bibliotekene i vendor/» i `CLAUDE.md`. Kort: endre versjonen i `docs/264/probe/hent.mjs`, kjør
`node docs/264/probe/hent.mjs`, bytt stien i koden og i `_vendorRegressionTest264`, slett den gamle mappa,
kjør testen.
