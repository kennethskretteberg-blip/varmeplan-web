# 267 — Velg versjon, og «Tatt med offline av …»

Løp 263 (Varmeplan uten internett), plan-steg 4 fra `docs/262/PLAN.md` (4.5 og 4.6 punkt 2). 09.12.2026, `main`.
Ikke pushet. Ingen SQL er kjørt. Ingen Edge Function er deployet. Montørappen er ikke rørt.

## Kort

- Har et prosjekt to versjoner, kommer **én dialog** med fire valg: «Bruk min versjon», «Bruk <navn>s versjon»,
  «Se på dem først», «Avgjør senere». Den sier hvem som lagret og når, og antall rom og rom med kabel, folie
  og matte i hver versjon. Den erstatter også meldingen fra 263 når en lagring med nett blir stoppet.
- Versjonen som ikke velges, ligger **alltid** i versjonshistorikken før noe byttes. Går ikke det, endres ingenting.
- Den som fikk sin versjon erstattet, får beskjed neste gang prosjektet åpnes:
  «Kenneth valgte sin versjon 04.12. Din ligger i versjonshistorikken.»
- Prosjektlista viser **«Tatt med offline av Kenneth 03.12.»**, og den som åpner prosjektet, får et varsel med
  «Åpne likevel» og «Åpne skrivebeskyttet». Merket låser ingenting.
- Merket trenger ny tabell: `supabase-migration-267-offline-merke.sql` (ikke kjørt). Uten den vises ingen merker
  og ingen varsler; alt annet virker. Dialogen og beskjeden trenger ingen ny SQL (men offline-redigering krever
  fortsatt SQL-en fra 263).

## Hva som er endret

### `index.html` — ny seksjon «267 · VELG VERSJON, OG «TATT MED OFFLINE AV …»»

**Dialogen** (`_kfVelg` → `_kfDialog`, felles oppsett `.vp-modal`)
- To kilder, samme dialog: kopien fra offline som synken ikke fikk sendt (266), og lagringen med nett som ble
  stoppet (263). I det siste tilfellet holdes min versjon i minnet (`_kfNett`) i tillegg til i historikken.
- Åpnes av seg selv når to versjoner oppdages, og fra merket «To versjoner – velg» i lista (nå en knapp), linja
  øverst og banneret («Velg versjon»).
- Serverens versjon hentes fersk hver gang dialogen åpnes. Uten nett: «Krever internett».
- **«Bruk min versjon»:** les revisjonen på nytt → den andres versjon til historikken (type `konflikt`, merket med
  hvem som valgte) → lagre min, betinget på revisjonen jeg så. Har den andre lagret igjen i mellomtiden, stopper
  den betingede lagringen, og dialogen kommer på nytt med det nye innholdet. Sender bare navn, beskrivelse,
  innhold og lagre-id — aldri eier, bedrift, kunde eller status.
- **«Bruk <navn>s versjon»:** min versjon slik den er nå, til historikken først. Så byttes kopien på maskinen
  (bare hvis den ikke er endret imens), eller den nyeste lastes inn (stoppet lagring).
- **«Se på dem først»:** begge versjonene kan vises, skrivebeskyttet. Banneret har «Vis min versjon» /
  «Vis <navn>s versjon» og «Velg versjon». Ingenting kan lagres eller sendes derfra.
- **«Avgjør senere»** og ×: ingenting endres. Min versjon står på maskinen, og merket står i lista.
- Tapt svar: kom lagringen fram uten at svaret gjorde det, kjenner appen den igjen neste gang (lagre-id-en) og
  er ferdig uten ny lagring.

**Beskjeden** (`_kfBeskjedSjekk`): leses fra versjonen i historikken når prosjektet åpnes og en annen lagret
sist. Vises én gang per maskin, med knappene «Åpne versjonshistorikken» og «OK».

**Versjonshistorikken:** typen `konflikt` heter nå «To versjoner» (før «Ikke lagret»), `offline` heter «Fra
offline». Begge vises alltid, også bak mer enn 50 nyere autolagringer, med dato når de er eldre enn i dag.
Ryddingen (50) gjelder fortsatt bare autolagringer — det var den alt, nå er det låst i en test.

**Merket** (`_om*`): settes når prosjektet tas med, fjernes når det fjernes fra maskinen og ved utlogging,
og rettes ved oppstart med nett (prosjekt fjernet uten nett, eller tatt med før tabellen fantes). Én rad per
prosjekt, bruker og maskin. Varselet kommer før låsen tas, én gang per økt per prosjekt.
«Åpne skrivebeskyttet» tar ingen lås; banneret har «Åpne for redigering».

**Fail-open:** finnes ikke tabellen, slås merket av for resten av økta, med én linje i konsollen.
På en maskin der ingen har trykket «Ta med offline», lages ingen maskin-id, lageret åpnes ikke, og det
eneste nye er én spørring etter merker når prosjektlista hentes.

**Andre steder:** `_dataRevStop` (dialog i stedet for melding), `_roReasonText` og `_lockBannerPaint` (to nye
grunner til skrivebeskyttet: `toVersjoner`, `offlineMerke`), `_offAapneUsynket` (dialogen kommer før prosjektet
åpnes), `_openCloudProject` (varsel og beskjed), `_fetchProjectList` (merkene), `_offTaMed`/`_offFjern`/
`_offVedUtlogging`/`_offEtterOppstart` (merket følger kopien), `_DIALOG_TEST_216` (tre nye rader),
liksom-serveren fra 263 (tabellen `project_offline_marks` med samme regler som SQL-fila).

### `supabase-migration-267-offline-merke.sql` (ny, ikke kjørt)

Samme form som 263: FØR, ETTER og en TEST som alltid rulles tilbake. Ren ASCII, kan kjøres flere ganger.
- Tabellen `project_offline_marks`: prosjekt, bruker, navn, tidspunkt, «sist sett», maskin-id, maskinnavn.
- Regler (RLS): **lese** = alle som kan lese prosjektet (regelen spør prosjekttabellen, så prosjektets egne regler
  avgjør). **Skrive, endre, slette** = bare egne rader. Ikke-innloggede har ingen tilgang. Ingen regel leser
  `auth.users`.
- `version_type`: fila ser etter en CHECK. Finnes en som ikke slipper inn `konflikt` og `offline`, fjernes den
  og det står som «ENDRET» i resultatet. I repoet finnes ingen slik.
- Testen prøver som eier, som kollega og som bruker uten tilgang til prosjektet.

### Tester som er justert

- `_dataRevRegressionTest263` del C: venter dialogen i stedet for den gamle meldingen, og trykker «Bruk Anne As
  versjon» der den før trykket «Last inn den nyeste versjonen». Samme utfall kreves.
- `_offlineStartRegressionTest265`: merket er slått av under testen (den bruker den ekte databasen).
- `_offlineSyncRegressionTest266`: dialogen er slått av under testen (den har sin egen test).

### `CLAUDE.md`

Nytt avsnitt «Velg versjon, og «Tatt med offline av …» (267)». Tre setninger i 263- og 266-avsnittene er rettet.

## Montørappen (bare lest)

Ikke endret. Appen leser ikke `project_offline_marks` og viser derfor ikke merket. En lagring fra appen blir
fortsatt en vanlig «en annen har lagret» for web (spørsmål 42).

## Kontroll

| Hva | Resultat |
|---|---|
| Ny `_offlineConflictRegressionTest267` (A–L) | 80/80 |
| `_dataRevRegressionTest263` (justert) | 73/73 |
| `_offlineStartRegressionTest265` (justert) | 89/89 |
| `_offlineSyncRegressionTest266` (justert) | 100/100 |
| `_dialogRegressionTest216` (tre nye dialoger) | 233/233 (før: 197/197) |
| Ende-til-ende med to vinduer (`node docs/267/probe/e2e.mjs 4080`) | 38/38 |
| Hele suiten FØR (HEAD) | 118 tester, 109 grønne, 9 røde |
| Hele suiten ETTER (fersk tjener, port 4076) | 119 tester, 111 grønne, 8 røde |

De åtte røde er de samme som før (uten innlogging: prosjektlås E, kundeforslag L/138, fem geo-tester, tak 216).
Den niende i FØR-kjøringen (`_vendorRegressionTest264` E3) er rød bare mot HEAD-tjeneren, som ikke har de
ucommittede filene; den er grønn mot en fersk tjener, som i 266. Den nye testen er nummer 119.

**Samme vilkår:** FØR og ETTER er kjørt uten innlogging. Første ETTER-kjøring gikk mot port 4076, der nettleseren
hadde fått en lagret innlogging (jeg hadde åpnet `?dev` der). Da ble `_foilManualWidthRegressionTest244` rød
(4/9) og `_prosjektlaasRegressionTest` grønn — det kjente mønsteret «med innlogging». Jeg prøvde de to testene
hver for seg: på en fersk port uten innlogging gir arbeidskopien 47/47 og 66/67, nøyaktig som HEAD. Tallene i
tabellen er fra en ny, hel kjøring på den ferske porten (4079). Resultatfila fra den innloggede kjøringen ble
ikke tatt vare på (`mv` ble nektet).

Regresjonstesten dekker kravene i prompten:
- **Begge valgene ender riktig, med den andre versjonen i historikken** — C (min, etter offline), E (den andres),
  G (begge, etter stoppet lagring med nett).
- **Ny lagring av den andre midt i valget gir dialogen på nytt** — D1–D4 og G7. D3 prøver også at den andre
  lagrer mellom lesingen min og skrivingen min: den betingede lagringen stopper, ingenting skrives over.
- **Beskjeden vises til den som ble erstattet** — H1–H6 (og ikke når hun selv eller en tredje lagret sist).
- **Merket og varselet vises** — B, I og J (også: bare egne rader, avstemming, utlogging, uten tabellen).
- I tillegg: historikken tar ikke imot → ingenting endres (E5, E6); tapt svar → ingen dobbeltlagring (E7–E8,
  G8–G9); «Se på dem først» kan ikke lagre (F5); versjonene vises bak 50 autolagringer og ryddes ikke (K).

**Ende-til-ende** (håndsjekk punkt 5 i plan 4.10). Ekte nettleser, service worker, IndexedDB, autosave, synk,
dialoger med ekte klikk, banner og versjonshistorikk. To vinduer: jeg og «Berit». Prosjekttabellen, versjonene,
låsen og merkene er liksom-serveren (i localStorage, delt mellom vinduene). Ingenting ble skrevet til den ekte
databasen.
- Mot den **ekte** databasen: appen starter som før, lista vises, tabellen for merket finnes ikke → merket er
  slått av uten feil (0.1–0.2).
- Jeg tar med to prosjekter. Berit ser «Tatt med offline av …» og får varselet; «Åpne likevel» på det ene,
  «Åpne skrivebeskyttet» + «Åpne for redigering» på det andre. Hun lagrer begge.
- Jeg endrer begge uten nett. Nettet på: dialogen kom av seg selv etter 3,9 s, ingenting var skrevet over.
- Prosjekt 1: «Se på dem først» → «Vis min versjon» → «Velg versjon» → «Bruk min versjon». Min i skyen, lagret
  én gang; Berits i historikken.
- Prosjekt 2: «Bruk Berit Bs versjon». Ingenting skrevet til skyen; min i historikken; kopien er hennes.
- Berit åpner prosjekt 1: beskjeden vises (én gang), og historikken har «To versjoner» og «Fra offline».
- Jeg fjerner prosjektene fra maskinen: merkene forsvinner.

Skjermbilder: `docs/267/e-dialog-velg-versjon.png` (fra ende-til-ende), og de tre dialogene med lange,
oppdiktede navn: `dialog-velg.png`, `dialog-merke.png`, `dialog-beskjed.png`.

## Ikke prøvd

- **To ekte nettleserprofiler / to maskiner.** Ende-til-ende-prøven bruker to vinduer i samme nettleser, og «Berit»
  er en annen bruker-id i vindu 2. Innlogging som to ulike brukere mot den ekte databasen er ikke prøvd.
- Mot en ekte database med `data_rev` og `project_offline_marks` (ingen SQL er kjørt). SQL-fila for 267 er ikke
  kjørt noe sted; den er lest gjennom, ikke prøvd.
- Reglene (RLS) for merket er bare prøvd i liksom-serveren, som jeg selv har skrevet etter SQL-fila.
- Installert app og ekte flymodus.
- Mørkt tema: skjermbildene er tatt i lyst tema. Fargene kommer fra temaets variabler.
- Mutasjonsprøve av 267-testen er ikke gjort.

## Funn og valg

Se punkt 43–57 i `prompter/varmeplan/lop-263-offline/SPØRSMÅL.md`. De viktigste:
- «Hvem valgte» ligger i versjonen i historikken, ikke i en ny tabell. Beskjeden vises bare så lenge valget står.
- Merket har maskin-id og «sist sett» i tillegg til det prompten nevner. Et merke fra en maskin som aldri kommer
  på nett igjen, blir stående; SQL-fila har en spørring som finner dem.
- Lagrer den andre akkurat idet jeg velger, kan historikken få én ekstra rad. Ingenting går tapt.
- Varselet unngår «han».

Funnet underveis og rettet:
- Første skjermbilde viste knappene med mørk tekst på mørk bakgrunn i lyst tema. Dialogene bruker nå temaets
  farger. Regresjonstesten for dialoger fanger ikke lesbarhet, bare plassering.
- `toLocaleDateString` med `2-digit` gir «4.12.» i Chrome. Datoene lages nå for hånd («04.12.»).
- Etter tapt svar på «Bruk min versjon» (stoppet lagring) ble vinduet åpnet for redigering uten lås. Låsen tas
  nå først; har en kollega den, står vinduet skrivebeskyttet på vanlig måte.

- 266-testen tar med prosjekter mot liksom-serveren og ville dermed laget en maskin-id i nettleserens lager.
  Merket er nå slått av i 265- og 266-testen; 267-testen rydder etter seg.

Underveis:
- To kommandoer ble nektet: en sammensatt kommando med `awk`, og `mv` av en resultatfil. Ingen av dem trengtes;
  jeg brukte ingen omvei og skrev ikke STOPP.md.
- Prøvetjeneren min på port 4076 ble stoppet av tidsgrensen mens suiten gikk første gang. Suiten ble kjørt på
  nytt mot en ny tjener; tallene over er fra den kjøringen.
- Ende-til-ende-prøven ble stående første gang, fordi vindu 1 tok lås mot liksom-serveren mens «nettet var av».
  Prøven er rettet (serveren svarer ikke i vindu 1 uten nett). Koden i appen var ikke årsaken.

## Kenneth må prøve for hånd

Først: kjør `supabase-migration-263-data-rev.sql` og `supabase-migration-267-offline-merke.sql`, se at alle
TEST-rader begynner med OK, og start dev-tjeneren på port 4000 på nytt. Så, med **to nettleserprofiler** (to
brukere i samme bedrift):
1. A: «Ta med offline» på to prosjekter. B: last lista på nytt — begge har «Tatt med offline av A dd.mm.».
2. B: åpne det ene. Varselet kommer. Prøv «Åpne skrivebeskyttet» (banner, «Åpne for redigering») og «Åpne likevel».
3. A: flymodus. Endre begge prosjektene. B: endre og lagre begge.
4. A: flymodus av. Dialogen kommer av seg selv i prosjektet som er åpent. Les teksten: stemmer navn, klokkeslett
   og antall rom?
5. A: «Se på dem først». Bytt mellom versjonene med knappen i banneret. Prøv å tegne — det skal ikke gå.
6. A: «Velg versjon» → «Bruk min versjon». Åpne versjonshistorikken: Bs versjon ligger der som «To versjoner».
7. A: gå til lista, trykk på «To versjoner – velg» på det andre prosjektet → «Bruk Bs versjon». Åpne prosjektet:
   Bs innhold. Historikken har din versjon som «Fra offline».
8. B: åpne det første prosjektet. Beskjeden «A valgte sin versjon dd.mm. Din ligger i versjonshistorikken.»
   Åpne det én gang til: ingen beskjed.
9. To faner, samme prosjekt, med nett (263): lagre i den ene, så i den andre. Dialogen kommer i stedet for den
   gamle meldingen.
10. A: «Fjern fra denne maskinen». B: merket er borte.
11. Uten at noen har trykket «Ta med offline», og før SQL-en er kjørt: alt som før.
