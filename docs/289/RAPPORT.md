# 289 · Hurtigprosjektering kan ha varmefolie — rapport

11.12.2026, løp 281 (montørappen etter TestFlight), web `main`. Ingen SQL. App-repoet er ikke rørt.

## Hva er gjort

- Et hurtigrom (`listMode`) kan få **Type «Folie»** i «Nytt rom»-kortet: Klasse (folieklasser fra
  katalogen), Produkt (navn · bredde · W/m) og **Lengde m** i stedet for Antall.
- Folien lagres som ett **«kun label»-element i `S.strips`** på toppnivå:
  `{ id, roomId, productId, labelOnly: true, length_cm }`. Formatet står i `docs/289/FORMAT.md`.
- Telle-veiene tar den med uten egne grener (de leser `_foilCountItemsForRoom` / `S.strips`):
  romstatistikk, romoversikt, materialliste, PDF, Excel, Visma-lim, GBAO10, folietilbehør.
- Geometri-veiene hopper over `labelOnly`: `drawStrips`, `hitStrip`, minikartet og regelsjekken.
  Dette var krasjet appen målte i 173 (folie uten plassering i et rom uten polygon).
- Kalkyle (109): «K»-merke i sidepanelet, raden er «kun label», «Fjern kalkyle» tar folien.
- Lengden foreslås aldri (montørens tall). Bytte produkt beholder lengden; bytte Type til kabel eller
  matte fjerner folien; tilbake til Folie henter lengden fra rommets minne.
- «W/m² flate» for et folierom regnes over foliens eget areal (bredde × lengde), ikke hele netto.
- Lista: kolonnen heter «CC / str. / lengde», Type «Folie».

## Avvik fra prompten (målt i STEG 0)

- `_listSetRoomProduct` lå på linje 82916 (prompten: rundt 81910).
- Folie tilbys **bare i hurtigrom**, ikke for tegnede rom i Liste-visning: der tegnes folien, og en
  folie uten plassering ville møtt hele geometri-motoren (277 steder leser `S.strips`).
- Et tegnet rom med `listModType: 'foil'` (kundens ønske, 13160) oppfører seg som før (får matte-forslag).
- Gulvføler (`_heatedRoomIds`) teller ikke rom i en listedel — heller ikke kabelrom. Uendret; folierommet
  følger samme regel.

## Tester

- Ny `_hurtigFolieRegressionTest289`: **37/37** (både med innlogging på 4000 og uten på 4064).
  A: prosjekt i appens format åpnes, vises i lista, effekt/areal, romoversikt, materialliste, Visma-lim
  (13 m), GBAO10 (13 m), tilbehør, tegning/treff/regelsjekk/sidepanel uten unntak.
  B: velge folie i web (type, produkt, lengde, bytte, fjern kalkyle, lagring i formatet).
  C: gammelt prosjekt (kabel + matte) uendret, tegnet folie uendret.
- Mutasjoner: vakten i `drawStrips` fjernet → A13 rød med «Cannot read properties of undefined (reading 'x')»;
  ryddingen i `_listSetRoomProduct` fjernet → B6 rød. 2 av 2 fanges.
- Hele suiten uten innlogging (HEAD på 4065, arbeidskopien på 4064, `docs/289/probe/foer.json`/`etter.json`):
  **før 131 tester, 9 røde; etter 132 tester, 8 røde.** Ny rød i første kjøring
  (`_sourceKeepRegressionTest278` A7: testfiksturen min skrev `_source: 'feltapp'`) er rettet og 32/32.
  De andre forskjellene er bedre etter: `_takRegressionTest216` (karttjenesten) og `_vendorRegressionTest264` E3
  (tjeneren). Røde etter: prosjektlås, kundeforslag, fem `_geo…`, tak 216 D/I — som før.
- Skjermbilde: `docs/289/liste-folie.png`.

## Ikke prøvd

- PDF og Excel er ikke kjørt i testen (samme kilder som materiallista).
- Ikke prøvd med et ekte prosjekt fra appen (appen skriver ikke folie før 290).
- Ikke prøvd innlogget mot ekte database.
