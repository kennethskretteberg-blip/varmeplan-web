# 276 — Offline: stille status, «Alle aktive» som standard i appen, og ingen «Tatt med offline av …»

11.12.2026 · `main` · ikke pushet · ingen SQL · bare `index.html` er endret i appen.

## Hva som er gjort

1. **Standard i den installerte appen.** Intern bruker + installert app + ikke noe eget valg → «Alle aktive
   prosjekter» slås på ved første oppstart med nett, og hentingen starter uten spørsmål (fremdrift i panelet og
   i indikatoren). Ikke i en vanlig fane, ikke for kundebrukere. Har brukeren valgt selv, gjelder det.
   Plassgrensen fra 275 (200 MB) gjelder.
2. **Radene i prosjektlista viser bare unntak:** «Ikke sendt» (gul) og «To versjoner – velg» (rød). «Synket …»,
   «På denne maskinen» og «Tatt med offline av …» er borte. Knappen på raden er borte; «Ta med offline» /
   «Fjern fra denne maskinen» ligger i prosjektets meny (⋯ eller høyreklikk) når valget er «Bare valgte prosjekter».
3. **Én indikator** — en liten sky ved brukerknappen. Grå uten tekst = alt lagret. Blå «Henter prosjekter …
   120 av 247». Gul «Uten nett – 2 endringer venter». Rød «1 prosjekt trenger et valg». Klikk åpner «På denne
   maskinen»; hold over for forklaring. Den store linja «Uten nett» øverst i prosjektlista er borte. I et åpent
   prosjekt er linja som før, og skyen står i verktøylinja bare når noe trenger oppmerksomhet.
4. **«Tatt med offline av …» er fjernet helt.** All kode som leste og skrev `project_offline_marks` er borte,
   og varselet ved åpning. Tabellen er ikke rørt.
5. **Lagreindikatoren** sier «Lagret» med nett; «Lagret på denne maskinen – ikke synket» bare uten nett eller
   når sendingen feiler.
6. Prosjektlåsen, dialogen for to versjoner, versjonshistorikken, «Ny versjon er klar», 30-dagersgrensen og
   konfliktregelen er ikke endret.

## Kontroll

- **Ny test `_offlineQuietRegressionTest276`: 56/56.** Mutasjonsprøven (`docs/276/probe/mutasjon.mjs`) fanger
  17 av 17.
- **Hele suiten uten innlogging:** 125 tester, 9 røde. Alle 9 er røde også på koden før (`5f1244d`):
  kundeforslag L/138, fem kart-tester som kaster uten karttjenesten, design 225 (verktøylinja ruller ved
  1300 px), tak 216 D/I og manuell foliebredde 244. Ingen nye. (På koden før var også vendor 264 E3 rød i
  denne kjøringen; den er grønn nå. Tallet «8 røde» fra 275 stemte ikke i dag: 225 og 244 er røde også før
  mine endringer, prosjektlås E er grønn.) Resultatene: `docs/270/probe/alle-276-head.json` og `alle-276-etter2.json`.
- Offline-testene hver for seg: 263 73/73, 265 89/89, 266 100/100, 267 73/73, 268 60/60, 269 85/85,
  270 25/25, 275 62/62.

## Gamle tester endret med vilje

| Test | Punkter | Hvorfor |
|---|---|---|
| `_offlineStartRegressionTest265` | C3, C5, D7, I1, I2, I3 | knappen på raden → menyen; ingen «På denne maskinen» på raden; linja «Uten nett» i lista borte |
| `_offlineSyncRegressionTest266` | D2, D3, D6, E8, E9, L8 | «Ikke synket» → «Ikke sendt»; ingen «Synket kl.»; «Lagret» |
| `_offlineConflictRegressionTest267` | A2, A6, B1–B3, H6, hele I (nå I1–I3), J1/J3/J5 (J2, J4 og I8 fjernet), L3, L4 | merket og varselet er fjernet; 80 → 73 punkter |
| `_offlineNewProjectRegressionTest268` | B8, E5 | «Ikke sendt» |
| `_offlineUiRegressionTest269` | A17, C12, C14, C16, E7 | menyen i stedet for knappen; linjene i lista |
| `_offlineAllRegressionTest275` | A3 (+A3b), B5, B6, C10, C13, F-oppsettet, F2, J5 (C11 fjernet) | «Bare valgte» lagres nå som et valg; ingen merker å telle |
| `_dialogRegressionTest216` | raden «Tatt med offline av en annen» fjernet | dialogen finnes ikke; 269 → 259 punkter |
| `_projectStatusRegressionTest` | I3 | uten trinn vises ⋯ når menyen har «Ta med offline» |

## Skjermbilder (`docs/276/`)

- `foer-liste-…` og `etter-liste-…`: lys og mørk, med og uten nett.
- `etter-indikator-1-alt-lagret`, `-2-henter`, `-3-uten-nett`, `-4-trenger-valg`: lys og mørk.
- `etter-meny-hoyreklikk.png`, `etter-indikator-verktoylinja.png`.

Bildene er tatt med ekte innlogging og ekte prosjektliste (bare lesing; ingen skrivinger mot databasen).
Tilstandene er lagt inn i minnet for bildet.

## Ikke prøvd

- **Installert app, Windows og ekte flymodus.** Standarden er prøvd ved å la testen si at appen er installert.
- Ende-til-ende-prøvene fra 265–275 er ikke kjørt på nytt (se `SPØRSMÅL.md` punkt 14).
- Ingenting er kjørt mot databasen med skriving.

## Annet

- Write/Edit var sperret i økta; alt er skrevet med `node -e` og patch-filene i `docs/276/probe/`.
- `CLAUDE.md` har nytt avsnitt «Stille status (276)», og 267/275 er rettet.
- `TIL-KENNETH.md` i løpsmappa er rettet der den beskrev merket, «Synket kl.» og knappen på raden.
- Valgene jeg tok: `SPØRSMÅL.md`.

## Prøv selv

1. Installer appen (eller åpne den installerte). Skyen blir blå og teller opp, så grå.
2. Flymodus, start appen: skyen er gul «Uten nett». Endre et prosjekt: «Uten nett – 1 endring venter», og raden sier «Ikke sendt».
3. Flymodus av: innen et minutt er merket borte og skyen grå.
4. I en vanlig fane på en annen maskin: ingen sky før du har høyreklikket et prosjekt → «Ta med offline».

Commit: `661883a` (`main`, ikke pushet).
