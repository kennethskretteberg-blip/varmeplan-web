# 264 – Bibliotekene og skriftene inn i `vendor/`

Dato: 09.12.2026. Løp 263 (Varmeplan uten internett), plan-steg 1a. Gren `main`, ikke pushet. Ingen SQL.
`sw.js` er ikke rørt.

## Kort

Alt programmet trenger, kommer nå fra samme adresse som appen. jsDelivr, unpkg og Google Fonts brukes
ikke lenger av `index.html`, `admin.html`, personvernsiden eller `varmeplan-3d.js`. Brukeren skal ikke se
noen forskjell, og målingene viser ingen: PDF-en er bit-lik, og skjermbildene er like.

**Én ting må gjøres før resten av løpet:** dev-tjeneren på port 4000 må startes på nytt (se «Funn» 1).

## Hva som er endret

| Fil | Endring |
|---|---|
| `vendor/` (ny, 55 filer, 4,3 MB) | supabase-js **2.120.0**, xlsx 0.18.5, jspdf 2.5.2, clipper-lib 6.4.2, pdf.js 3.11.174 med worker, three 0.160.0 med OrbitControls (ESM), skriftene som woff2 med egne `@font-face`, lisensfilene, `INNHOLD.json` (kilde, størrelse, sha256) og `LES-MEG.md` |
| `index.html` | `<link>`/`<script>` øverst peker på `/vendor/…`; `preconnect` til Google er borte; `_CBL_CLIPPER_URL` og `_loadBgPdf` (pdf.js + worker) peker på `/vendor/…`; `_personvernRegressionTest251` oppdatert; ny `_vendorRegressionTest264` |
| `varmeplan-3d.js` | three og OrbitControls lastes fra `./vendor/three-0.160.0/` (adressen regnes fra fila selv) |
| `admin.html` | supabase-js og skriftene (DM Sans, DM Mono, Syne) fra `/vendor/…` |
| `personvern/index.html` | skriftene fra `/vendor/…`; radene «Google Fonts» og «jsDelivr / unpkg» er tatt ut av tabellen. YouTube står |
| `vercel.json` | `/vendor/(.*)` får `Cache-Control: public, max-age=31536000, immutable` |
| `serve-varmeplan.js` | `/vendor/` serveres som fil eller 404 (aldri `index.html`); kjenner `.woff2` og `.txt` |
| `CLAUDE.md` | nytt avsnitt «Bibliotekene i vendor/ (264)» med oppskriften for oppgradering |

Kundesiden (`?kunde=`) og presentasjonen (`?present=`) er `index.html` og følger med.

### supabase-js: versjonen som lastes i dag
`@supabase/supabase-js@2` hos jsDelivr ga **2.120.0** den 09.12.2026 (svarhodet `x-jsd-version`, og
jsDelivrs eget oppslag for `@2`; `docs/264/probe/versjon.mjs`). Fila i `vendor/` er `dist/umd/supabase.js`
fra npm-pakka. Den er byte for byte lik det jsDelivr leverte, når kommentaren jsDelivr legger foran, er fjernet.

### Filene er de samme som før
`docs/264/probe/likhet.mjs` henter hver gamle adresse og sammenligner med fila i `vendor/`:
supabase-js, xlsx, jspdf, clipper-lib, pdf.js og worker er **byte-like**. Skriftfilene er hentet fra de
samme adressene som nettleseren brukte (alle 22 + 2 + 2 skriftadressene i før-loggen står i `INNHOLD.json`).

three er det eneste som ikke er samme fil: jsDelivrs `+esm` pakkes på forespørsel og kan ikke kopieres.
I `vendor/` ligger pakkas egen `build/three.module.min.js` og `examples/jsm/controls/OrbitControls.js`.
Målt: samme `REVISION` (160) og de samme 416 eksportene. I OrbitControls er **én linje** skrevet om
(`from 'three'` → `from './three.module.min.js'`), så de to filene deler samme three.

### Skriftene
`vendor/fonts-1/fonts.css` er svaret fra Google Fonts for nøyaktig den spørringen `index.html` brukte, med
`url()` skrevet om. Vekter, `unicode-range` og `font-display: swap` er uendret: Inter 400/500/600/700,
IBM Plex Mono 400/500, Space Grotesk 400/500/700. `admin.css` er det samme for admin-siden. 31 woff2-filer,
508 kB. Se spørsmål 15 og 16.

## Kontroll

Måleskriptet er `docs/264/probe/maal.mjs`. Før = HEAD servert på rota (port 4065), etter = arbeidskopien
med ny tjenerkode (port 4064). Ingen av adressene har en lagret innlogging. Mellomlageret i Chrome er slått av.

### Nettloggen (CDP `Network.requestWillBeSent`)

Antall forespørsler per vert, hele økta (oppstart, PDF, Excel, plantegning fra PDF, 3D):

| Side | Før | Etter |
|---|---|---|
| Appen (oppstart + PDF + Excel + PDF som plantegning) | egen 6 · jsDelivr 4 · unpkg 1 · fonts.googleapis 1 · fonts.gstatic 22 · Supabase 4 | egen 35 · Supabase 4 |
| Appen + 3D åpnet | egen 5 · jsDelivr 5 · unpkg 1 · fonts.googleapis 1 · fonts.gstatic 2 | egen 14 |
| Personvernsiden | egen 1 · fonts.googleapis 1 · fonts.gstatic 2 | egen 4 |
| `admin.html` | egen 1 · jsDelivr 1 · fonts.googleapis 1 · fonts.gstatic 2 | egen 5 |

Etter: **ingen** forespørsel til jsDelivr, unpkg eller Google Fonts. Det eneste utenfra er Supabase.
(«fonts.gstatic 22» i første rad er fordi målingen laster alle skriftsnitt før PDF-en lages, i begge kjøringer.)

### PDF, Excel og plantegning fra PDF

| | Før | Etter |
|---|---|---|
| PDF (folieprosjektet fra 245, full eksport, 8 sider, 8 bilder) | 346 382 byte | 346 382 byte |
| PDF, sha256 uten datostempel og fil-ID | `9f28aad9…837185b` | `9f28aad9…837185b` |
| Excel (materialliste, tre ark), sha256 av alle celler | `722e8a6f…954a9e` | `722e8a6f…954a9e` |
| PDF som plantegning (pdf.js 3.11.174), sha256 av bildet | `e1cdabd9…e8b5f3b8` | `e1cdabd9…e8b5f3b8` |
| clipper-lib | klar, 6.4.2.2 | klar, 6.4.2.2 |

**PDF-en er bit-lik**, bortsett fra to felt jsPDF lager på nytt for hver eksport: `/CreationDate` og `/ID`.
De er byttet med en fast tekst før sammenligningen. Samme hash kom også i to kjøringer mot port 4000 før endringen.

En ting målingen avslørte, som ikke har med 264 å gjøre: tegningene i PDF-en lages på lerret, og et lerret
venter ikke på en skrift som er underveis. I én før-kjøring ble PDF-en 246 byte større fordi skriften ikke
var ferdig lastet. Målingen laster derfor alle skriftsnitt før eksporten. Med skriftene på samme adresse som
appen blir det vinduet kortere, ikke lengre.

### Skjermbilder (`docs/264/foer-*.png` og `etter-*.png`)

Sammenlignet piksel for piksel (`docs/264/probe/diff.mjs`):

| Bilde | Ulike piksler |
|---|---|
| Innlogging (`oppstart`) | 0 |
| Personvernsiden | 0 |
| `admin.html` | 0 |
| Appen med 3D-ruta åpen (`tak3d`) | 0 |
| Appen med et folieprosjekt (`app`) | 7 av 1 215 200, største avvik 1 av 255 |

De sju pikslene ligger alle i zoom-merket nede til høyre («44 %»). Avviket er ett fargetrinn og kan ikke ses.
Det er likt fra kjøring til kjøring (før mot før: 0, etter mot etter: 0). Jeg har ikke funnet årsaken.
Skriftfilene er de samme, og all annen tekst i bildet (sidepanel, verktøylinje, etiketter på lerretet) er piksel-lik.
Statuslinja nederst er klippet bort i de to app-bildene, fordi byggstempelet der er ulikt mellom de to prøvetjenerne.

### 3D
Headless Chrome har ikke WebGL. 3D-ruta viser «3D-visningen kunne ikke lastes» både før og etter, og
bildene er like. Målt i stedet: `varmeplan-3d.js` henter `three.module.min.js` og `OrbitControls.js` fra
`vendor/`, three er 0.160.0, og OrbitControls bruker samme three (test C5 og C6). **Må prøves for hånd.**

### Tester

Ny `_vendorRegressionTest264`: **31/31** mot ny tjenerkode. Den sjekker at ingen av de fem filene som
serveres nevner de fire adressene, at alt siden laster kommer fra egen adresse, at bibliotekene har riktig
versjon og virker, at hver skrift faktisk lastes, at hver fil i `vendor/` finnes og har samme sha256 som i
`INNHOLD.json`, og at lisensfilene ligger ved.

`_personvernRegressionTest251`: 27/27. D1 og D2 sjekker nå at de to radene er **borte**, og de fire adressene
er tatt ut av lista over kjente tjenester, så D9 blir rød hvis en av dem kommer tilbake.

**Hele suiten** (`docs/264/probe/alle.mjs`, hver test i sin fane), før og etter under like forhold (HEAD på 4065, arbeidskopien på 4064, ingen innlogging):

| | Tester | Grønne | Røde | Deltester |
|---|---|---|---|---|
| Før (HEAD) | 115 | 107 | 8 | 5 448 |
| Etter | 116 | 108 | 8 | 5 479 |

De 115 gamle testene gir **nøyaktig samme resultat** som på HEAD, test for test. Den ene nye er grønn.
De åtte røde er de samme før og etter: `_prosjektlaasRegressionTest` 66/67, `_kundeforslagRegressionTest` 270/271,
`_takRegressionTest216` 56/58 og fem `_geo*`-tester som kaster når de kjøres alene.

Underveis ble én test rød på grunn av 264: `_kundelenkeRegressionTest` G sveiper hele skriptet etter ordet
`location.origin`, og den nye testen brukte det. Testen sammenligner nå vert i stedet. 330/330 igjen.

Første HEAD-kjøring gikk mot port 4000, der Chrome har en lagret innlogging (`alle-head.json`). Der er også åtte røde,
men ikke helt de samme (`_foilManualWidthRegressionTest244` 4/9 er rød, `_prosjektlaasRegressionTest` grønn).
Forskjellen kommer av innloggingen, ikke av koden. Tallene over er derfor tatt uten innlogging på begge sider.

## Funn

1. **Dev-tjeneren på port 4000 kjører kode fra 27.10.2026.** Den kjenner ikke `.woff2` (og heller ikke
   `/personvern` fra 251). Etter 264 får den lokale appen på 4000 derfor systemskrift, og
   `_vendorRegressionTest264` er 26/31 der, med teksten «start den på nytt». Jeg har ikke rørt tjeneren.
   På varmeplan.no gjelder ikke dette. Se spørsmål 14.
2. **En test som ikke leser svaret, kan låse hele nettleseren.** Første utgave av den nye testen lot svar stå
   ulest når tjeneren svarte med HTML. Mot den gamle tjeneren var hvert svar 8 MB, og etter seks slike hang alle
   faner mot port 4000. Testen avbryter nå svaret (`r.body.cancel()`). De to fanene som hang, er lukket.
3. **Første PDF etter oppstart kan få systemskrift i tegningene** hvis skriften ikke er ferdig lastet (se over).
   Slik var det før 264 også. Ikke rettet.
4. Fem faner fra tidligere økter står åpne i headless Chrome (fra 20 minutter til 20 dager gamle). Ikke rørt.

## Ikke gjort

- `sw.js` (kommer i 265).
- Utkastet til personvernerklæringen i Cowork (spørsmål 18).
- Gamle måleskript i `docs/` som henter pdf.js fra jsDelivr (spørsmål 21).
- Vercel er ikke prøvd (ikke pushet). Cache-hodet for `vendor/` er bare kontrollert i `vercel.json`.

## Kenneth må prøve for hånd

1. **Start dev-tjeneren på port 4000 på nytt** (stopp den gamle, `node serve-varmeplan.js`). Åpne
   `http://localhost:4000/` og se at skriften er som før.
2. **3D:** åpne et tak-prosjekt og trykk «3D». Modellen skal komme opp og kunne dreies.
3. Legg inn en PDF som plantegning.
4. Lag PDF og Excel av et vanlig prosjekt.
5. Åpne `admin.html` og `/personvern`. Tabellen i personvernerklæringen skal ha seks rader (uten Google Fonts og jsDelivr / unpkg).
6. Etter push: åpne `https://varmeplan.no/vendor/fonts-1/inter-latin.woff2` (skal lastes ned, ikke vise appen),
   og se i DevTools → Network at ingenting hentes fra jsDelivr, unpkg eller Google Fonts.
7. Svar på spørsmål 14–21 i `SPØRSMÅL.md` i løpsmappa.

## Måleskript (`docs/264/probe/`)

| Fil | Hva |
|---|---|
| `hent.mjs` | henter alt til `vendor/` og skriver `INNHOLD.json`. Brukes igjen ved oppgradering |
| `versjon.mjs` | hvilken supabase-js `@2` gir i dag |
| `likhet.mjs` | filene i `vendor/` mot de gamle adressene |
| `maal.mjs` | nettlogg, PDF, Excel, pdf.js, 3D og skjermbilder → `foer.json` / `etter.json` |
| `diff.mjs` | piksel-sammenligning av to bilder |
| `server.cjs`, `server-head.cjs` | prøvetjenere: arbeidskopien (4064) og HEAD (4065) |
| `alle.mjs`, `en.mjs`, `sammenlign.js` | hele suiten, én test, sammenligning |
| `sjekk.mjs`, `heng.mjs`, `faner.mjs`, `merke.mjs` | småsjekker brukt underveis |
