# 265 – Appen starter uten nett og viser prosjektene som er tatt med

Løp 263 (Varmeplan uten internett), plan-steg 1b fra `docs/262/PLAN.md`. 09.12.2026, `main`, committet,
ikke pushet. Ingen SQL, ingen Edge Function.

## Kort

- I prosjektlista har hvert eget prosjekt en ny knapp: **«Ta med offline»**. Trykker du den, lagres
  prosjektet, produktkatalogen, innloggingen din og selve programmet på maskinen (ca. 13 MB første gang).
- Uten nett starter Varmeplan da likevel. Lista viser bare prosjektene som er tatt med, med linja
  **«Uten nett. Du ser prosjektene som er tatt med på denne maskinen.»** De åpnes skrivebeskyttet med
  **«Uten nett. Prosjektet kan ses, men ikke endres ennå.»** PDF og Excel virker.
- Knapper som trenger nett er grå og svarer **«Krever internett»**.
- **«Ny versjon av Varmeplan er klar. Last inn på nytt.»** vises øverst når en ny utgave er lagt ut.
  Det gjelder alle, også de som aldri bruker offline.
- På en maskin der ingen har trykket «Ta med offline» er alt som før: ingen kopi lagres, og uten nett
  vises samme side som i dag («Varmeplan trenger internett»). Målt.
- Redigering uten nett kommer i 266–268. I 265 kan ingenting endres uten nett.

## Hva som er endret

| Fil | Endring |
|---|---|
| `sw.js` | Skrevet på nytt (versjon `265-1`). Nettet først, kopien bare når nettet mangler eller ikke svarer på 8 s. Kopi lages bare når appen har slått offline på. Nødbryter `/sw-av.txt`. |
| `index.html` | Ny seksjon «265 · UTEN NETT» (lager, «Ta med»/«Fjern», oppstart uten nett, `_krevNett`, «Ny versjon»), ny `_offlineStartRegressionTest265`, `_pwaRegressionTest` skrevet om. Små innhogg i `initSupabase`, `_initAfterAuth`, `_fetchProjectList`, `_renderProjectList`, `_openCloudProject`, `_saveToSupabase`, `_authLogout`, `_switchActiveOrg`, `_orgLogoUrl`, `_roReasonText`, `_lockBannerPaint`. |
| `serve-varmeplan.js` | `index.html` sendes med `ETag` (trengs for «Ny versjon» lokalt). |
| `CLAUDE.md` | Nytt avsnitt «Uten nett (265)». |

Ingen fil under `vendor/` er endret.

### Service workeren (`sw.js`)

- **Bryteren** er at cachen `varmeplan-offline-v1` finnes. Appen slår den på med en melding når første
  prosjekt tas med, og av når det siste fjernes. Uten bryteren gjør workeren det samme som 065-utgaven:
  navigasjon går til nettet, og svikter nettet, vises «Varmeplan trenger internett». Ingenting lagres.
- **Med bryteren på:** `/`, `manifest`, `varmeplan-3d.js`, `vendor/`, `produktbilder/` og `icons/` hentes
  fra nettet først, og kopien byttes hver gang nettet svarer. Kopien brukes bare når nettet mangler eller
  ikke har svart på 8 sekunder.
- **Aldri gjennom kopien:** alt på andre adresser (Supabase, karttjenesten, tolkemotoren, Kartverket), alt
  som ikke er GET, og kundeflatene (`?kunde=`, `?present=`, `?embed`, `?invite=`, `?forslag=`).
- **Kopien inneholder 44 filer** (12,5 MB, der `index.html` er det meste): appen, 3D-fila, de åtte bibliotekene, `fonts.css` med appens 22
  skriftfiler, seks produktbilder og fire ikoner. Admin-skriftene er ikke med.
- **Nødbryter:** ligger det en fil `/sw-av.txt` med teksten `VARMEPLAN-SW-AV` på nettstedet, sletter
  workeren kopien og lager den ikke på nytt før fila er borte. Prosjektkopiene røres ikke. På varmeplan.no
  gir en manglende fil 404 (`vercel.json`), så bryteren er av til fila legges ut.
- `skipWaiting` og `clients.claim` er beholdt.

### Lageret på maskinen (IndexedDB `varmeplan_offline`)

| Lager | Innhold | Når det skrives |
|---|---|---|
| `prosjekter` | Hele raden og `data` for hvert prosjekt som er tatt med, bruker-id, tidspunkt, `usynket` | «Ta med», hver lagring, hver oppstart med nett |
| `katalog` | Produkter, kategorier, romtyper og kundelista for bedriften | «Ta med» og hver oppstart med nett |
| `identitet` | Bruker, profil, medlemskap, aktiv bedrift (moduler, ERP-format, logo som bilde), tidspunkt | «Ta med» og hver oppstart med nett |
| `konflikter` | Tom. Brukes fra 267. | – |

- Lageret opprettes først når et prosjekt tas med. Maskiner uten offline får ingen database.
- En kopi merket `usynket` slettes eller overskrives aldri (av «Ta med», «Fjern», lagring, oppfrisking
  eller utlogging). Ingen setter merket før 267, men vernet står og er testet.
- `navigator.storage.persist()` kalles når første prosjekt tas med.
- **Utlogging** fjerner kopiene, identiteten og programkopien for brukeren (med spørsmål først hvis
  maskinen er uten nett).

### Oppstart uten nett

`initSupabase` spør `_offStartUtenNett()` før `getSession()`. Den svarer ja bare når alle fire stemmer:
offline er slått på, det ligger en økt i localStorage, nettet svarer ikke (enten `navigator.onLine` er
usann, eller Supabase ikke svarer på 4 s), og den lagrede identiteten gjelder samme bruker. Ellers går
oppstarten som før.

- **14 dager:** identiteten har tidspunktet for siste oppstart med nett. Fra dag 10 varsler linja øverst.
  Etter 14 dager åpnes ingen prosjekter, og lista sier at du må koble til nettet og logge inn.
- **Nettet tilbake:** linja «Nettet er tilbake. Last inn på nytt for å jobbe som vanlig.» med knapp.
  Appen sjekker ved `online`-hendelsen og hvert minutt.

### Det `getSession()` gjør uten nett (målt, supabase-js 2.120.0)

| Tilstand | Tid | Svar | Økta i localStorage |
|---|---|---|---|
| Gyldig tilgangsnøkkel (59 min igjen) | 0 ms | Økt, samme bruker | Urørt |
| Utløpt tilgangsnøkkel | 19,5 s | Ingen økt, `AuthRetryableFetchError: Failed to fetch` | **Ligger igjen** |

Følgen: oppstarten kan ikke vente på `getSession()`. Den leser bruker-id-en rett fra økta i localStorage.
Og siden økta ikke fjernes, logger biblioteket inn av seg selv når nettet er tilbake.

### `_krevNett`

Én tabell (`_KREV_NETT`) med 31 funksjonsnavn. Uten nett pakkes funksjonene inn: de viser «Krever
internett» og gjør ingenting. Knappene som kaller dem blir grå via CSS. Med nett er ingen funksjon
pakket inn (målt, D6). To funksjoner som kalles fra kode stoppes stille: statusendringen PDF-eksporten
gjør, og kundestatus-henting.

Dekket i 265: prosjektlista (status, kunde, navn, del, dupliser, eksporter, slett, gjenopprett, nytt
prosjekt, import fra fil, ny kunde, Visma, fanene Dokumentasjon og Garantiportal), og i prosjektet:
versjonshistorikk, kundelenke, presentasjonslenke, tilbakemelding, admin. Resten (kart, tolkemotor,
dokumentasjon inne i prosjektet) tas i 269, som planen sier. Til da er prosjektet uansett skrivebeskyttet.

## Kontroll

### Ende-til-ende med nettet av (`node docs/265/probe/e2e.mjs 4071`) — 56 av 56

Egen tjener på egen port, så `localhost:4000` er ikke rørt. Nettet slås av med CDP **og** tjeneren stoppes.

| Del | Hva | Resultat |
|---|---|---|
| A | Uten offline: ingen cache, ingen database, ikke noe flagg. Nett av: «Varmeplan trenger internett». Tjener nede: samme side. Fortsatt ingen cache etterpå. | 8/8 |
| B | To prosjekter tatt med (#286 med plantegning, #406). 567 ms. 44 filer i cachen. Katalog: 265 produkter, 6 kategorier, 11 romtyper, 135 kunder (404 kB). `persist()` spurt. | 7/7 |
| C | Nett av, tjener stoppet: appen starter, lista har 2 rader, skriftene kommer fra kopien (49/49), begge prosjektene åpnes skrivebeskyttet, lagring avvises, PDF (11 sider/11 bilder og 15 sider/16 bilder) og Excel (3 ark) lages, plantegningen er med, fem nettfunksjoner svarer «Krever internett», utløpt nøkkel stopper ikke oppstarten. | 23/23 |
| D | Nettet tilbake: linja vises, ny lasting gir vanlig oppstart og hele lista (438), programmet kommer fra nettet. | 6/6 |
| E | Uendret `index.html`: ingen melding. Endret: «Ny versjon av Varmeplan er klar. Last inn på nytt.» Ny lasting gir den nye fila, og kopien er byttet. | 4/4 |
| F | Fjern første: cachen står. Fjern siste: ingen cache, ikke noe flagg, tomt lager. Nett av: «Varmeplan trenger internett» igjen. | 3/3 |
| G | Nødbryter: cachen slettes, prosjektkopiene står, workeren nekter å slå på igjen, og lager kopien på nytt når fila er borte. | 4/4 |
| H | Utlogging: kopiene, identiteten og programkopien er borte. | 1/1 |

Lagring målt etter B: 12,8 MB brukt av 10,8 GB kvote. `persist()` svarte nei i headless Chrome (se «Ikke
prøvd»). Tallene ligger i `docs/265/probe/e2e.json` (prosjektnummer og størrelser, ingen navn).

Bildene `docs/265/c-*.png`, `d-*.png` og `e-*.png` er bare stripa øverst i vinduet. Hele skjermbilder
viser ekte kundenavn og er ikke lagret.

### Uten offline: samme side som før

`docs/265/a-uten-offline-trenger-internett.png`. Teksten er lik 065-utgaven tegn for tegn (samme
`OFFLINE_HTML`), og `caches.keys()` er tom før og etter nettbruddet (A3, A8).

### Tester

| | Før (HEAD) | Etter |
|---|---|---|
| Antall tester | 116 | 117 |
| Grønne | 107 | 109 |
| Røde | 9 | 8 |

Begge kjørt uinnlogget, hver test i sin fane (`alle.mjs`, `sammenlign.js`). 114 av de 116 gamle testene gir nøyaktig samme svar som HEAD. De to som er ulike: `_pwaRegressionTest` (skrevet om, 13 → 27 deltester) og `_vendorRegressionTest264`, som er 30/31 på HEAD-prøvetjeneren fordi den tjeneren (`docs/264/probe/server-head.cjs`) svarer med HTML for lisensfilene. Det er en feil i prøvetjeneren, ikke i HEAD. Ser man bort fra den, er det de samme åtte røde før og etter: `_prosjektlaasRegressionTest` (1), `_kundeforslagRegressionTest` (1), fem `_geo*`-tester som kaster, og `_takRegressionTest216` (2). 5479 → 5582 deltester.

Underveis ble én test rød på grunn av 265 og rettet: `_moduleAllowedRegressionTest` krever at feltet `allowed_modules` bare leses i modul-laget. Sjekken «er dette en kundebedrift» ligger derfor i en ny liten hjelper der (`_orgHarModulliste`), og hjelperen er lagt til i testens liste over tillatte lesesteder.

- Ny `_offlineStartRegressionTest265`: **89/89**.
- `_pwaRegressionTest` (skrevet om, 27 deltester): **27/27**. Den sjekker nå at workeren bare har én
  cache, at ingenting lagres uten bryteren, at ingen fremmed adresse går gjennom kopien, nødbryteren, og
  at `FILER` har alt `<head>` laster fra `vendor/` og at hver fil finnes.
- `_dialogRegressionTest216` 197/197, `_kundelenkeRegressionTest` 330/330.

### Biter testen? (`node docs/265/probe/mutasjon.mjs`)

20 sikringer tatt bort én om gangen (i fanen, ikke i fila). Alle 20 ga minst én rød deltest. Blant dem:
oppstart uten å sjekke bruker, uten å spørre om nettet svarer, delte prosjekter og kundebedrifter kan ta
med, usynket kopi overskrives av «Ta med»/lagring/oppfrisking, utlogging sletter usynket eller andres
kopier, kopien åpnes uten skrivebeskyttelse, `_krevNett` svarer alltid ja, 14-dagersgrensen varsler ikke.
Lista ligger i `docs/265/probe/mutasjon.json`.

## Avvik fra prompten

1. **Katalog og identitet lagres bare på maskiner der offline er slått på**, ikke «etter hver vellykket
   oppstart med nett» på alle maskiner. Grunn: hovedkravet i `KJOR.md` («uten offline slått på skal alt
   være som i dag»), og kundelista er personopplysninger som ikke bør legges på maskiner som ikke har bedt
   om det. Spørsmål 22.
2. **Utlogging fjerner kopiene.** Prompten sier ikke noe om det. Spørsmål 24.
3. **Import fra fil og «Ny kunde» er grå uten nett.** De virker teknisk uten nett, men lager noe nytt, og
   265 skal være ren lesing. Spørsmål 27.

## Funn

- **Plantegningen følger med av seg selv.** Den ligger i `data` (som bilde), så «Ta med» trenger ikke
  hente noe fra fillageret. #286 med plantegning er 83 kB, #406 er 147 kB.
- **`data_rev` finnes ikke i databasen ennå** (SQL fra 263 er ikke kjørt). Kopiene har derfor
  `baseRev: null`, og oppfriskingen sammenligner på `savedAt` i stedet. Når migrasjonen er kjørt, brukes
  revisjonen uten endring i koden.
- **Dev-tjeneren på port 4000 kjører fortsatt kode fra 27.10.2026.** Den sender ikke `ETag` og kjenner
  ikke `.woff2`. Alt i 265 er målt på egne porter (4064, 4066–4071). Ikke rørt.
- **`_foilManualWidthRegressionTest244` er rød (4/9) når nettleseren er innlogget**, og grønn (47/47) uinnlogget. Det gjelder også uten 265 (testen leser den ekte katalogen når den finnes). Ikke rettet.
- Kommandoen `awk` ble nektet én gang under kartleggingen. Jeg brukte `grep` i stedet for samme oppslag;
  ingenting i leveransen avhang av den, så det er ikke skrevet `STOPP.md`.

## Ikke gjort / ikke prøvd

- **Installert app (PWA-vindu) og ekte flymodus.** Målt med CDP-nettbrudd og stoppet tjener, ikke med
  maskinens nett av.
- **`navigator.storage.persist()`** svarer nei i headless Chrome. I vanlig Chrome avhenger svaret av om
  appen er installert eller mye brukt. Koden bruker ikke svaret til noe annet enn en linje i konsollen.
- **varmeplan.no:** at Vercel sender `ETag` på `/` (ellers kommer aldri «Ny versjon»), og at
  `/sw-av.txt` gir 404.
- Windows og Edge.
- Personvernerklæringen er ikke endret (spørsmål 28).

## Kenneth må prøve for hånd

1. **Start dev-tjeneren på port 4000 på nytt** (ellers: ingen «Ny versjon»-melding lokalt og ingen skrifter).
2. Åpne Varmeplan i vanlig Chrome, logg inn. Se at lista er som før, med ny knapp per rad.
3. Trykk «Ta med offline» på to prosjekter (ett med plantegning). Raden får merket «Offline».
4. Slå av nettet (flymodus) og last siden på nytt. Lista skal vise de to prosjektene og linja øverst.
5. Åpne begge. Lag PDF og Excel. Prøv å flytte noe: det skal ikke gå.
6. Slå på nettet. Linja «Nettet er tilbake» skal komme innen et minutt. Last inn på nytt: alt som vanlig.
7. Gjenta 4–6 i den installerte appen (PWA-vinduet).
8. «Fjern fra denne maskinen» på begge. Slå av nettet og last på nytt: «Varmeplan trenger internett».
9. Etter push: åpne varmeplan.no, la fanen stå, legg ut en ny utgave, og se at «Ny versjon av Varmeplan
   er klar» kommer (innen en time, eller når du bytter tilbake til fanen).
10. Svar på punkt 22–31 i `prompter/varmeplan/lop-263-offline/SPØRSMÅL.md`.

## Måleskript (`docs/265/probe/`)

| Fil | Bruk |
|---|---|
| `server.cjs <port>` | Arbeidskopien på egen port. Fila `.endret` gir en «ny versjon», `.sw-av` slår på nødbryteren. |
| `e2e.mjs <port>` | Hele runden over. Starter og stopper sin egen tjener. Skriver `e2e.json`. |
| `mutasjon.mjs [adresse]` | Tar bort én sikring om gangen og kjører den nye testen. |
| `rydd.mjs <port>` | Rydder en prøveport i headless Chrome etter en avbrutt kjøring. |
| `alle.mjs`, `sammenlign.js` | Hele suiten, og sammenligning mot HEAD. |
| `sjekk.mjs`, `aapne.mjs` | Små hjelpere. |
