# 263 – Lagring som ikke kan skrive over andres arbeid

Dato: 09.12.2026. Løp 263 (Varmeplan uten internett), plan-steg 2. Gren `main`, én commit (`263: …`), ikke pushet. **SQL er ikke kjørt.** Montørappen er ikke endret.

## Kort fortalt

- En lagring skriver ikke lenger over en versjon som en annen har lagret etter at du åpnet prosjektet. Lagringen stoppes, din versjon legges i versjonshistorikken, og du får meldingen «… har lagret prosjektet» med valget «Last inn den nyeste versjonen».
- Endringer som ble lagret uten nett, sendes nå av seg selv når nettet er tilbake (funn 1).
- Gjenopprettingskopien slettes ikke lenger fordi en kollega har byttet status på prosjektet (funn 2).
- **Alt dette krever at `supabase-migration-263-data-rev.sql` kjøres**, bortsett fra funn 1 og 2, som virker med en gang. Før fila er kjørt, lagrer appen nøyaktig som i dag.

## Hva som er endret

### Ny fil: `supabase-migration-263-data-rev.sql` (kjøres ikke i løpet)
- Fem nye kolonner i `romtegner_projects`: `data_rev` (bigint, 0), `data_saved_by`, `data_saved_by_name`, `data_saved_at`, `data_save_id`.
- Ny trigger `romtegner_projects_rev_guard_trg` (`before update of data`): øker `data_rev` med 1 og fyller de fire andre. Revisjonen settes fra den gamle raden + 1, uansett hva klienten sender.
- Samme trigger avviser en skriving der `data._format` er lavere enn det som ligger der (`FORMAT_FOR_GAMMELT`). Mangler `_format`, regnes det som 0.
- **Rekkefølgen mot låsen (060):** begge er `before update of data`. Postgres kjører dem alfabetisk: `…lock_guard_trg` først, så `…rev_guard_trg`. Låsen avgjør altså først. Fila skriver ut rekkefølgen og varsler hvis en annen trigger sorteres etter den nye.
- Samme form som 255 og 260: FØR, ETTER, TEST (15 rader, i en blokk som alltid rulles tilbake), kontrollspørringer og tilbakerulling øverst. Kan kjøres flere ganger. Ren ASCII. Ingen regel (RLS) er rørt.
- Kontrollert uten database med `docs/263/probe/sql-sjekk.mjs`: 18 av 18. **Ikke prøvd mot en database.**

### `index.html`
- **`DATA_FORMAT = 1`**, stemplet som `data._format` i `_buildSaveData`. `_DATA_FORMAT_KEYS` holder nøkkellista per format.
- **`_saveToSupabase` lagrer betinget** (`_dataRevUpdate`): `update … where id = X and data_rev = <revisjonen jeg åpnet med>`, med en tilfeldig `data_save_id`. Tre utfall når ingen rad ble oppdatert:
  - raden har en lagre-id jeg selv sendte → **tapt svar**. Er innholdet det samme, regnes det som lagret uten ny sending. Har jeg endret mer, sendes det mot den nye revisjonen.
  - revisjonen er en annen → **konflikt** (`_dataRevStop`): min versjon til `project_versions` (type `konflikt`, etikett «Berit Bs versjon, ikke lagret fordi Anne A lagret 12:14»), vinduet blir skrivebeskyttet, melding med «Last inn den nyeste versjonen» og «Se på min versjon». Tar ikke historikken imot versjonen, beholdes den i gjenopprettingskopien.
  - revisjonen er den samme → du har ikke tilgang til å endre prosjektet. Det gir nå en feil. Før sto det «Lagret» uten at noe ble skrevet.
- **Mangler kolonnen** → lagrer som i dag, og skriver én linje i konsollen (`_dataRevOff`). Sjekkes på nytt hver gang et prosjekt åpnes.
- **Nyere format ved åpning** (`_openCloudProject`, `_dataRevOpened`): prosjektet åpnes skrivebeskyttet med «Prosjektet er lagret med en nyere versjon av Varmeplan. Last inn siden på nytt.» og knappen «Last inn siden på nytt». Ingen lås tas.
- **Avviser databasen lagringen på grunn av formatet**, blir vinduet skrivebeskyttet med samme tekst, og endringene legges i gjenopprettingskopien.
- **Skrivebeskyttet har nå tre grunner** (`_roReason`): låsen (som før), stoppet lagring og nyere format. Banneret, lagre-indikatoren, toasten og feilen fra `_saveToSupabase` sier riktig grunn. «Prøv igjen»-timeren og synlighets-håndtereren fra 060 laster ikke på nytt av seg selv i de to nye tilfellene.
- **Funn 1:** nytt flagg `_pendingCloudSync` settes når autosaven lagrer uten nett. `_syncAfterReconnect` og minutt-timeren ser på det, og sender via `_performAutoSave`. Indikatoren sier ikke lenger «Lagret» idet nettet kommer tilbake; den sier det når sendingen har lykkes.
- **Funn 2:** `_checkForRecovery` leser ikke lenger `updated_at`. `_recoveryDecide` sletter kopien bare når skyen har nøyaktig samme innhold (samme `data.project.savedAt`). Ellers avgjør revisjonen (kopien husker `baseRev`), og uten kolonnen innholdets stempel. Tvil gir alltid banner. Autosaven sender nå samme øyeblikksbilde til skyen som den la i kopien, så «samme innhold» kan kjennes igjen.
- **«Gjenopprett»** sender kopien med en gang (før sto det «Lagret» uten at noe var sendt). Har en annen lagret, stoppes den og legges i historikken. «Forkast» sletter kopien under riktig nøkkel (før ble en kopi fra tap av lås aldri fjernet).
- `_convertToProsjektering` skriver `data` utenom `_saveToSupabase` og justerer derfor revisjonen selv.
- Versjonshistorikken: typen `konflikt` heter «Ikke lagret».
- «Tilbake til dashboard» spør også når endringer bare ligger lokalt og nettet er tilbake. «Lagre og gå til dashboard» blir stående hvis lagringen ble stoppet.
- Ny `_dataRevFakeServer263` (liksom-server) og `_dataRevRegressionTest263`.

### `CLAUDE.md`
Nytt avsnitt «Lagring med revisjon (263)».

## Avvik fra prompten og planen
- **Planen (4.5) sier typen `offline` for min versjon.** Prompten sier `konflikt`. Prompten er fulgt.
- **SQL-fila serveres ikke av tjeneren**, så regresjonstesten i nettleseren kan ikke lese den. Formen sjekkes av `docs/263/probe/sql-sjekk.mjs` i stedet.
- **To-fane-målingen er gjort mot en liksom-database**, ikke den ekte. Den ekte har ikke kolonnen før SQL er kjørt, og da ville fane B skrevet over som før. De to fanene er ekte faner i Chrome med den ekte klientkoden (`_openCloudProject`, låsen, `_saveToSupabase`, meldingen) og deler «databasen» gjennom localStorage.
- Én ting er lest mot den ekte databasen, uten innlogging og uten skriving (`docs/263/probe/ekte-feil.json`): spørringen etter `data_rev` svarer `42703 column romtegner_projects.data_rev does not exist`, og koden kjenner det igjen som «kolonnen mangler».

## Montørappen (bare lest)
Lest: `src/db/writeRepo.ts`, `src/sync/syncEngine.ts`, `src/lib/quickProject.ts`, `src/db/repo.ts` (nedlastingen).
- Appen skriver `data` to steder: `createProject` (upsert på `id`, altså INSERT første gang) og `addRoomToProject` (UPDATE med hele `data`). Den skriver bare på prosjekter den selv har laget (`_source: 'feltapp'`). Statusendringer rører ikke `data`.
- **Triggeren stopper ikke appens lagringer:** INSERT går utenom triggeren, og et prosjekt web ikke har lagret, har ikke `_format` (0 over 0 er lov). Appens lagringer øker revisjonen, så en som har prosjektet åpent i web, blir stoppet i stedet for å skrive over montørens rom.
- **Appen kan skrive over en nyere web-versjon i stillhet i dag:** den sender hele `data` fra kopien på telefonen uten sjekk. Etter 263 avviser databasen dette når web har lagret med den nye koden (web har `_format: 1`, appen 0). Appen viser da rå feiltekst, og operasjonen blir liggende som feilet. Forslag til endring i appen står i løpets `SPØRSMÅL.md`, punkt 1 og 2.

## Tester

| | Før (HEAD `ee7fe3e`) | Etter |
|---|---|---|
| Tester i suiten | 114 | 115 |
| Grønne | 106 | 107 |
| Røde | 8 | 8 |
| Deltester | 5337 | 5410 |

Alle 114 gamle tester gir nøyaktig samme resultat som før (`docs/263/probe/alle-head.json` mot `alle-etter.json`, sammenlignet med `sammenlign.js`). Den ene nye er `_dataRevRegressionTest263`. De åtte røde er de samme som før, uten innlogging: `_kundeforslagRegressionTest` (270/271), de fem `_geo…`-testene (kaster), `_takRegressionTest216` (56/58) og `_foilManualWidthRegressionTest244` (4/9).

- **Ny `_dataRevRegressionTest263`: 73 av 73.** Dekker: formatet og nøkkellista (A), vanlig lagring og INSERT (B), to faner der den andre stoppes og versjonen ligger i historikken, samme bruker i to vinduer, historikk som ikke tar imot, og våken lås (C), tapt svar uten dobbeltlagring (D), manglende kolonne (E), lavere format avvist (F), funn 1 (G), funn 2 med hele gjenopprettingsveien (H), rekkefølgen mot låsetriggeren (I).
- **Biter testen?** `docs/263/probe/mutasjon.mjs` tar bort én rettelse om gangen i fanen (`mutasjon.json`):

| Rettelse tatt bort | Resultat |
|---|---|
| ingen (kontroll) | 73/73 |
| lagring uten revisjonssjekk | 50/73 |
| tapt svar regnes ikke som lagret | 69/73 |
| funn 1 urettet | 69/73 |
| funn 2 urettet | 68/73 |
| `_format` stemples ikke | 70/73 |
| ny nøkkel uten at `DATA_FORMAT` økes | 72/73 |
| nyere format åpnes som vanlig | 69/73 |

- `_prosjektlaasRegressionTest` (060): 67 av 67, som før.

### Målingen fra 060 gjentatt med to faner (`docs/263/probe/tofaner.json`)
A endrer navnet og lagrer. B, som åpnet før A lagret, endrer beskrivelsen og lagrer.

| Scenario | Resultat |
|---|---|
| 0. Før (ingen kolonne, ingen lås) | Begge «LAGRET». Databasen: navnet er tilbake til «R-test». **A sin endring er borte**, som målt i 060. |
| 1. 263, ingen lås | B stoppes: «Anne A har lagret prosjektet 12:14. Din versjon ligger i versjonshistorikken.» Databasen har A sin versjon, revisjon 1. Historikken har «Berit Bs versjon, ikke lagret fordi Anne A lagret 12:14». B trykker «Last inn den nyeste versjonen», ser A sin endring, og lagrer som vanlig. A, som nå er bak, stoppes på samme måte. |
| 2. Lås, to brukere, B har ikke lagret | A får `PROJECT_LOCKED` som i 060. Ingenting skrevet. |
| 2. Lås, to brukere, **låsen sover hos begge** | Låsetriggeren slipper A gjennom. Revisjonen stopper A. B sin versjon står, A sin ligger i historikken. |
| 3. Lås, samme bruker i to vinduer («Ta over her») | Låsetriggeren slipper samme bruker gjennom. Revisjonen stopper det gamle vinduet: «Anne A (i et annet vindu) har lagret prosjektet». |

## Funn
1. **Montørappen** kan skrive over en nyere web-versjon (se over). Ikke endret.
2. **Fire andre steder skriver `data` uten revisjonssjekk** (arkiver flere, nytt navn i lista, bytt kunde i lista, gjør om til prosjektering). De gjelder prosjekter som ikke er åpne i vinduet, og øker revisjonen. Ikke endret, se spørsmål 6.
3. **«Gjenopprett» tar ikke prosjektlåsen.** Slik var det før. Ikke endret.
4. **`_lockModalClose` løser ikke løftet** når en modal byttes ut av en ny. Etter et tap av lås (060) som blir avbrutt slik, blir `_lockLostShown` stående på `true`. Ikke rørt; 263 unngår det ved ikke å vente på meldingen.
5. **Lagring uten skrivetilgang sto som «Lagret» før** (0 rader, ingen feil). Med revisjonen gir det en feil. Uten kolonnen er det som før.
6. `docs/claude/CLAUDE.md` (sikkerhetskopien) har ikke vært oppdatert siden før 060. Ikke rørt.
7. **Montørappens arbeidskopi har ucommittede endringer** (`BYGG.md`, `CLAUDE.md`, `STATUS.md`, `app.config.ts`, `app.json` slettet), endret kl. 12:12–12:13 i dag, mens denne økta gikk. De er ikke laget av denne økta, som bare har lest i mappa (`Read`, `grep`, ingen skriving). Det ser ut som en annen økt arbeider der samtidig. Ikke rørt.
8. To sammensatte shell-kommandoer ble avvist av sandkassa (variabel i `for`-løkke, og `node -e` med krøllparentes og anførselstegn). De var ikke nødvendige; samme arbeid ble gjort med `Read` og `Edit`. Ingen `STOPP.md`.

## Kenneth må prøve for hånd (etter at web er lagt ut og SQL-fila er kjørt)
1. **Kjør `supabase-migration-263-data-rev.sql`** og les tabellen: fem ETTER-kolonner, triggeren, «rekkefolge mot laasen: OK», ingen ADVARSEL, alle TEST-rader OK.
2. **Vanlig lagring:** åpne et prosjekt, endre noe, vent på «Lagret». Kontrollspørringen i fila skal vise `data_rev` 1 og navnet ditt.
3. **To vinduer, samme bruker:** åpne samme prosjekt i to vinduer, velg «Ta over her» i det andre, endre og lagre der. Endre noe i det første innen et minutt. Det skal stoppes med «… (i et annet vindu) har lagret prosjektet». Se at versjonen ligger i versjonshistorikken som «Ikke lagret». Trykk «Last inn den nyeste versjonen».
4. **Du og Fredrik, låsen sover:** Fredrik åpner et prosjekt og lar det stå i mer enn 3 minutter. Du åpner det («Ta over»), endrer og lagrer, og lar det stå i 3 minutter. Fredrik endrer noe. Han skal stoppes, og din versjon skal stå.
5. **Funn 1:** åpne et prosjekt, slå av nettet, endre noe, vent til indikatoren sier «Frakoblet – lagret lokalt». Slå på nettet og ikke rør noe. Innen noen sekunder skal den si «Lagret», og endringen skal ligge i skyen (åpne i et annet vindu).
6. **Funn 2:** åpne et prosjekt, slå av nettet, endre noe, lukk fanen. Slå på nettet. Bytt status på prosjektet fra et annet vindu. Åpne Varmeplan igjen: banneret «Nyere lokal versjon av …» skal komme.
7. **Montørappen:** lag et prosjekt i appen, synk, legg til et rom, synk. Begge skal gå gjennom som før.
8. Svar på `SPØRSMÅL.md` i løpsmappa (13 punkter fra 263).

## Filer
- `index.html`, `supabase-migration-263-data-rev.sql`, `CLAUDE.md`, `STATUS.md`, `docs/endringslogg.md`
- `docs/263/RAPPORT.md`
- `docs/263/probe/`: `alle.mjs`, `sammenlign.js`, `en.mjs` (kjøring av suiten), `alle-head.json`, `alle-etter.json`, `mutasjon.mjs` + `.json`, `tofaner.mjs` + `.json`, `sql-sjekk.mjs`, `ekte-feil.mjs` + `.json`, `status.mjs`
