# 268 — Nye prosjekter uten nett

Løp 263 (Varmeplan uten internett), plan-steg 5 fra `docs/262/PLAN.md`. 09.12.2026, `main`, én commit
(`268: …`), ikke pushet. Ingen SQL er skrevet eller kjørt. Ingen Edge Function.

## Kort

- **Nytt prosjekt og «Dupliser» virker uten nett** på en maskin der noe er tatt med offline. Prosjektet
  får id-en sin på maskinen (`crypto.randomUUID()`), og samme id brukes når det sendes til skyen.
  Eier er brukeren, bedrift er bedriften som var aktiv da prosjektet ble laget.
- **Ikke noe prosjektnummer før synk.** Lista viser «Nytt – ikke synket» der nummeret skal stå.
  PDF-forsiden lages uten nummerlinja, og eksportdialogen sier «Prosjektnummer kommer når prosjektet er
  synket.». Nummeret kommer fra databasen når prosjektet er sendt, og legges inn i kopien og i vinduet.
- **Sendt to ganger gir ett prosjekt.** Synken sender en INSERT med id-en. Kom et tidligere forsøk fram
  uten at svaret kom tilbake, svarer databasen «finnes fra før», synken leser raden, kjenner igjen sin
  egen lagre-id og er ferdig.
- **Sier serveren nei**, blir prosjektet liggende urørt på maskinen, og dialogen «Prosjektet er ikke
  lagret i skyen» kommer av seg selv med «Lagre som fil» og «Prøv igjen». Merket «Ikke synket» i lista
  åpner samme dialog.
- **Uten «Ta med offline» er alt som før.** Med nett opprettes prosjekter nøyaktig som før (ingen
  klient-id, ingen ny vei).
- **Om tabellen tar imot en id fra klienten er ikke prøvd mot databasen** (prompten ba meg la være).
  Det jeg fant i koden taler for at den gjør det — se «TIL-KENNETH» nederst.

## Hva som er endret

### `index.html` — ny seksjon «268 · NYE PROSJEKTER UTEN NETT» (rett før 267-seksjonen)

**Når kan det lages nytt uten nett** — `_offKanLageNytt()`: noe er tatt med, bryteren står på,
brukeren kan ta med (ikke kundebedrift), 14-dagersgrensen er ikke passert, nettleseren har
`crypto.randomUUID`, og minst én kopi kan redigeres (det betyr at databasen har `data_rev`, altså at
SQL-fila fra 263 er kjørt). `_offNyVei()` = dette **og** nettet er borte (`_offUtenNett` eller
`_isOffline`).

**Opprette** — `_offNyttLokalt(saveData)` kalles fra `_saveToSupabase` og `_performAutoSave` når det ikke
finnes noen prosjekt-id og `_offNyVei()` er sann. Den lager kopien (`_offNyttSkriv`): `ny: true`,
`usynket: true`, `baseRev: 0`, `rad.project_no: null`, `userId`, `orgId`, ny `lagreId`. Vinduet får
id-en (`_supabaseProjectId`), og videre lagringer går den vanlige lokale veien fra 266. Autolagringen
venter 1,5 s (som for andre lokale lagringer) i stedet for 5 s.

**Dupliser** — `_offDupliser(id)`: kopierer `data` fra kopien på maskinen til en ny kopi med ny id og
navnet «… (kopi)». Prosjektnummeret i `data.project` nulles. Krever at originalen er tatt med.

**Lista** — uten nett kommer de nye fra kopiene som før (265). Med nett legger `_offMedNye` til de nye
som bare ligger på maskinen, øverst. `_renderProjectList` skriver `_OFF_NY_NR_TEKST` der nummeret står.

**Synk** — `_offSynkEtt` sender kopier med `ny: true` til `_offSynkNy`:
1. INSERT med `id`, navn, beskrivelse, `data`, `user_id`, `org_id`, `data_save_id` (og `customer_id`,
   `status`, `last_autosave_at` som ved vanlig oppretting). Aldri update, aldri upsert.
2. Gikk det: `_offSynkNyFerdig` — kopien er ikke lenger ny, `baseRev` = revisjonen raden fikk, nummeret
   inn i `rad.project_no` og i `S.project.projectNo` hvis prosjektet er åpent. Er prosjektet åpent, tas
   låsen (060), og merket «Tatt med offline av …» settes (267). Har brukeren lagret mer mens INSERT-en
   var underveis, står kopien fortsatt som usynket — nå som et vanlig prosjekt, og neste runde sender
   resten betinget.
3. «Finnes fra før» (23505): raden leses. Har den min `data_save_id` → ferdig (tapt svar). Har den en
   eldre av mine lagre-id-er → kopien blir et vanlig usynket prosjekt mot den revisjonen. Ser jeg ikke
   raden → avvist.
4. Nei fra serveren (42501, 23503, RLS-tekst): `avvist` på kopien med teksten, kopien urørt.
   Nettfeil: vanlig «prøver igjen».

**Avvist** — `_offAvvistDialog(id)` / `_offAvvistVis(k)`: dialog med `.vp-modal`-strukturen (via
`_kfModal`), knappene «Lukk», «Prøv igjen», «Lagre som fil». Kommer av seg selv én gang per økt for nye
prosjekter (`_offAvvistAuto`), og fra merket i lista. «Lagre som fil» (`_offLagreSomFil`) skriver samme
filformat som «Eksporter» i prosjektmenyen, fra kopien på maskinen. «Eksporter» i menyen bruker samme
vei uten nett og for usendte prosjekter, og er derfor tatt ut av `_KREV_NETT`.

**Sperret for usendte prosjekter** — `_OFF_NY_SPERRET`: status, kunde, navn i lista, avkryssing, deling,
papirkurv, «Vi fikk jobben», statusmeny, Visma-nummer, konvertering og «Ta med offline». De skriver rett
til en rad som ikke finnes ennå. De svarer «Prosjektet er ikke sendt ennå. Dette kan gjøres når det er synket.». Innpakkingen skjer første
gang det finnes et nytt, usendt prosjekt på maskinen; ellers er funksjonene urørt.

**`_KREV_NETT`** — radene som lager nytt prosjekt (`_duplicateProject`, `_quickStartModule`,
`_quickStartFromDrawing`, `_dashCreateProjectFromAnywhere`, `_toggleCreateProject`,
`_importProjectFromFile`) har fått `nytt: true`: grå bare når `_offKanLageNytt()` er usann
(klassen `uten-nytt` på `body`).

**PDF og eksportdialog** — `_pdfCoverMetaRows` tar bort «Prosjektnr»-raden, og `_showExportDialog` viser
`_OFF_NY_PDF_TEKST`, begge bare for et nytt, usendt prosjekt.

**Andre steder** — `_offMerk` (speiler `ny`), `_offBadge` (avvist-merket kan klikkes), `_omAvstem`
(lager ikke merke for et prosjekt som ikke finnes i skyen), `_offEtterSynk` (melding «… er lagret i skyen
og har fått prosjektnummer …»), `_fetchProjectList`, `_duplicateProject`, `_exportProject`.

### Tester

- Ny: `_offlineNewProjectRegressionTest268` (60 deltester, A–H): samme id før og etter synk; eier og
  bedrift; nummer etter synk; dobbel INSERT gir ett prosjekt (både «tapt svar» og sendt to ganger);
  PDF uten nummer og teksten i dialogen; avvist synk gir «Lagre som fil» og kopien står; dupliser; hva
  som er sperret; og at ingenting er endret når ikke noe er tatt med.
- Liksom-serveren fra 263 (`_dataRevFakeServer263`) har fått INSERT med «finnes fra før», regelen fra
  255 (`medlemAv`) og «skrevet, men svaret gikk tapt» (`dropInsertReply`). Bare i testkoden.
- `_DIALOG_TEST_216`: ny rad for dialogen «Prosjektet er ikke lagret i skyen» (233 → 246 deltester).

### `CLAUDE.md`

Nytt avsnitt «Nye prosjekter uten nett (268)».

## Montørappen (bare lest)

`varmeplan-app/src/db/writeRepo.ts` (`createProject`) lager prosjekt-id-en på telefonen, og
`syncEngine.ts` sender den med `.upsert(payload, { onConflict: 'id' })` til `romtegner_projects`.
Ingenting er endret der.

## Kontroll

Mot arbeidskopien på egen tjener (port 4084), headless Chrome på 9333. HEAD på port 4083.

| | HEAD | Etter 268 |
|---|---|---|
| Tester | 119 | 120 |
| Grønne | 110 | 112 |
| Røde | 9 | 8 |
| Deltester | 5798 | 5871 |

- Ny test: `_offlineNewProjectRegressionTest268` 60/60.
- `_dialogRegressionTest216`: 233/233 → 246/246.
- De 8 røde er de samme som før (uten innlogging): `_prosjektlaasRegressionTest`,
  `_kundeforslagRegressionTest`, fem `_geo*`-tester som kaster, `_takRegressionTest216`.
- Den niende røde på HEAD (`_vendorRegressionTest264` E3) kommer av HEAD-tjeneren i prøveoppsettet, ikke
  av koden; den var rød på samme måte i 267.
- Hver for seg: 263 73/73, 265 89/89, 266 100/100, 267 80/80, `_pwaRegressionTest` 27/27.

**Ende-til-ende** (`node docs/268/probe/e2e.mjs 4085`, egen tjener, liksom-prosjekttabell, ekte
IndexedDB, ekte service worker, nettet slått av i Chrome): **34/34**. Håndsjekkens punkt 6 i praksis:
appen startes uten nett → «Opprett prosjekt» med det vanlige skjemaet → et rom tegnes → autolagring til
maskinen → eksportdialogen og PDF-en uten nummer → lista «Nytt – ikke synket» → «Dupliser» → appen
lukkes og startes uten nett igjen (begge ligger der) → nettet på → begge sendt av seg selv innen et par
sekunder, samme id, nummer fra «databasen», to INSERT og ingen oppdatering → tapt svar gir ett prosjekt
→ avvist gir dialogen, og et ekte klikk på «Lagre som fil» gir en fil på disken → oppstart med nett
viser det usendte i lista. Ingen skriving gikk til den ekte prosjekttabellen.

Skjermbilder: `docs/268/eksportdialog-uten-nummer.png`, `liste-nytt-ikke-synket.png`,
`liste-etter-synk.png`, `dialog-lagre-som-fil.png`.

## Ikke prøvd

- **INSERT med klient-id mot den ekte databasen** (etter beskjed i prompten).
- Installert app og flymodus på en ekte maskin. Prøvd med Chrome sin «offline»-bryter.
- Triggeren som gir prosjektnummer, mot den ekte databasen. I prøvene deler liksom-serveren ut nummeret.
- Safari og Firefox.
- Mutasjonstest (endre koden med vilje og se at testen blir rød) er ikke kjørt systematisk. To ganger
  underveis ble testen rød av en ekte feil og grønn etter rettingen.

## Funn og valg

1. **Med nett er opprettingen uendret.** Faller nettet ut midt i en vanlig oppretting, får brukeren
   samme feilmelding som før; prosjektet blir ikke gjort om til et lokalt. (Spørsmål 58.)
2. **Nye prosjekter uten nett krever at noe er tatt med og at SQL-fila fra 263 er kjørt.** Uten
   `data_rev` kan ingen kopi redigeres, og da kan det heller ikke lages nytt. (Spørsmål 59.)
3. **PDF-forsiden: raden er borte**, ikke erstattet med en strek. (Spørsmål 60.)
4. **Et avvist nytt prosjekt kan ikke fjernes fra maskinen** annet enn ved at det blir sendt. «Fjern»
   rører aldri en usynket kopi (regel 1 i 266). Rydding hører til panelet i 269. (Spørsmål 63.)
5. **«Importer fra fil» virker uten nett** på samme vilkår, og gir et nytt prosjekt uten nummer.
   (Spørsmål 62.)
6. **Kunde og status følger med i INSERT-en** fra prosjektdataene. Er kunden slettet i mellomtiden,
   svarer databasen nei (23503), og prosjektet havner som avvist med «Lagre som fil». (Spørsmål 61.)
7. **Låsen og merket tas først etter at prosjektet finnes i skyen.** Før det kan ingen andre se det.
8. **`_dataRevRegressionTest263` er følsom for last:** tre deltester ble røde én gang da HEAD-suiten
   kjørte i samme Chrome samtidig. Grønn alene og i hele suiten etterpå. Ikke endret.
9. **En rød test underveis kom av min egen testkode** (`_moduleAllowedRegressionTest` teller hvor
   `.allowed_modules` leses, også i tester). Rettet før commit.
10. **Kommandoer som ble nektet:** et node-skript via heredoc, og `awk` i en sammensatt kommando. Ingen
    av dem trengtes; jeg brukte redigerings- og leseverktøyet. Ingen omvei, ingen STOPP.md.

## TIL-KENNETH — tar tabellen imot en id fra klienten?

**Antatt, ikke målt.** Det jeg fant uten å røre databasen:

- Repoet har ingen `create table romtegner_projects` (tabellen er laget for hånd), så standardverdien
  på `id` kan ikke leses herfra. En standardverdi hindrer uansett ikke at klienten sender sin egen.
- INSERT-regelen fra 255 krever `user_id = auth.uid()` og at `org_id` er en av mine bedrifter. Den
  nevner ikke `id`.
- Triggeren for prosjektnummer kjører før INSERT og bryr seg ikke om `id`.
- **Montørappen gjør dette allerede:** den lager id-en på telefonen og sender den med upsert på `id`.
  Virker «nytt prosjekt» i montørappen i dag, tar tabellen imot klient-id.

**Slik prøver du det (to minutter, etter at SQL-fila fra 263 er kjørt):**

1. Åpne Varmeplan i Chrome, logg inn, og trykk «Ta med offline» på et prosjekt.
2. Åpne DevTools → Network → velg «Offline». Last siden på nytt.
3. Trykk «Opprett prosjekt», gi det navnet «Prøve 268», tegn et rom. Vent til det står «Lagret på denne
   maskinen … – ikke synket». Gå til lista: det skal stå «Nytt – ikke synket».
4. Sett Network tilbake til «No throttling».
5. **Riktig:** innen et minutt kommer meldingen «… er lagret i skyen og har fått prosjektnummer …», og
   lista viser nummeret. Da tar tabellen imot id-en.
6. **Feil:** dialogen «Prosjektet er ikke lagret i skyen» kommer. Trykk «Lagre som fil» (så er ingenting
   tapt), åpne konsollen og send meg linja som begynner med `[268] serveren tok ikke imot`.
7. Slett «Prøve 268» etterpå.

Vil du heller se det i Supabase: Table Editor → `romtegner_projects` → kolonnen `id` skal være `uuid`,
gjerne med standardverdi `gen_random_uuid()`. Er den det, er alt i orden.

## Kenneth må prøve for hånd

1. Punktene over (ekte database).
2. **Dupliser uten nett:** ta med et prosjekt, slå av nettet, «Dupliser» i menyen. Kopien skal ligge i
   lista som «Nytt – ikke synket» og få nummer når nettet er tilbake.
3. **PDF uten nett** fra et nytt prosjekt: forsiden skal mangle prosjektnummer, og eksportdialogen skal
   ha linja «Prosjektnummer kommer når prosjektet er synket.». Etter synk: linja er borte og nummeret står.
4. **Lukk nettleseren** mens et nytt prosjekt er usendt, og åpne den med nett. Prosjektet skal ligge i
   lista og bli sendt av seg selv.
5. **Status og kunde** på et usendt prosjekt skal svare «Prosjektet er ikke sendt ennå. Dette kan gjøres når det er synket.».
6. **En maskin uten «Ta med offline»:** alt skal være som før — «Varmeplan trenger internett» uten nett,
   og vanlig oppretting med nett.
7. Svar på punkt 58–65 i `prompter/varmeplan/lop-263-offline/SPØRSMÅL.md`.
