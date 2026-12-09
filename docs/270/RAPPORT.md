# 270 — Herding, gjennomgang og TIL-KENNETH

Løp 263 (Varmeplan uten internett), plan-steg 7 fra `docs/262/PLAN.md`. 09.12.2026, `main`, én commit
(`270: …`), ikke pushet. Ingen SQL er skrevet eller kjørt. Ingen Edge Function. Montørappen er ikke rørt.

## Kort

- **Risikotabellen i PLAN 4.11 er gått gjennom rad for rad** (tabellen under). Ett hull ble funnet og
  rettet: fire handlinger i prosjektlista skrev hele prosjektet tilbake uten å sjekke om en annen hadde
  lagret imellom. De skriver nå betinget på revisjonen. Ett lite hull til er tettet: varig lagring
  spørres om igjen ved oppstart. Resten av hullene er skrevet ned (spørsmål 82).
- **Nødbryteren for `sw.js` er prøvd ende-til-ende:** 18 av 18. Den sletter programkopien, rører ikke
  prosjektkopiene eller usendt arbeid, og offline kommer tilbake av seg selv når fila fjernes.
- **Hele offline-suiten og hele regresjonssuiten er kjørt** og sammenlignet med HEAD fra før løpet.
  Tallene står under «Tester».
- **Ende-til-ende i Chrome på Mac:** alle seks prøvene (265–269 og nødbryteren) kjørt etter hverandre.
- **Kartfliser er ikke gjort** (ikke lite arbeid, spørsmål 80).
- **`kjor-sql-263.sh`** og **`TIL-KENNETH.md`** ligger i løpsmappa.

## Hva som er endret

### `index.html`

**1. `_dataRevPatch(projectId, endre, ekstra)`** (ny, rett etter `_dataRevUpdate`).
For en liten endring i `data` på et prosjekt som ikke er åpent i vinduet: les `data` og `data_rev`,
endre, og skriv «der `data_rev` fortsatt er den jeg leste». Traff den ingen rad, har en annen lagret
imellom → les på nytt og prøv igjen (inntil tre ganger). Uten kolonnen `data_rev` er alt som før
(fail-open). Den rører ikke `_dataRevBase` eller `_dataRevDisabled`, som gjelder det åpne prosjektet.

Fire steder bruker den nå (før: «les raden, skriv hele `data` tilbake uten betingelse»):

| Sted | Handling |
|---|---|
| `_batchAction('archive')` | Arkiver flere |
| `_inlineRenameProject` | Nytt navn i lista |
| `_applyQuickCustomer` | Bytt kunde i lista (prosjektet er ikke åpent) |
| `_convertToProsjektering` | «Gjør om til prosjektering». Revisjonen vinduet åpner med, kommer nå fra svaret på skrivingen. Har en annen lagret imellom, åpnes det som faktisk ligger i skyen. |

**2. `_offVarigLagring()`** (ny, kalles fra `_offEtterOppstart`). Varig lagring
(`navigator.storage.persist()`) ble bare spurt om ved første «Ta med offline». Sa nettleseren nei da,
ble det aldri spurt igjen. Nå spørres det ved hver oppstart med nett så lenge svaret er nei — bare på
maskiner der noe er tatt med, og bare i Chrome og Edge (Firefox ville vist et vindu hver gang).

**3. Ny test `_offlineHardeningRegressionTest270`** (25 deltester, A–G).

### Andre filer

- `CLAUDE.md`: regelen om `_dataRevPatch`, og hvor nødbryter-prøven ligger.
- `docs/270/probe/`: `nodbryter.mjs` (nødbryteren ende-til-ende), `e2e-alle.mjs` (alle seks prøvene
  etter hverandre), `server.cjs` (prøvetjener der `/sw-av.txt` kan ha riktig eller feil innhold),
  `mutasjon.mjs`, `alle.mjs` og `sammenlign.js` (hele suiten).
- `sw.js`, `admin.html`, `vendor/` og SQL-filene er **ikke** endret.

### I løpsmappa (utenfor repoet)

- `kjor-sql-263.sh` — sikkerhetskopi, så 263, så 267. Samme mønster som `kjor-sql-246.sh`. **Ikke prøvd
  mot en database**, og `bash -n` ble nektet (spørsmål 83). Kenneth kjører `bash -n` selv først.
- `TIL-KENNETH.md` — de sju delene prompten ber om, pluss lista over det som er utsatt.
- `SPØRSMÅL.md` — punkt 75–84.

## Risikotabellen i PLAN 4.11, rad for rad

«Test» er regresjonstesten i `index.html` (bokstaven er delen i testen) eller ende-til-ende-prøven.

| # | Risiko | Sikringen i koden | Test | Hull |
|---|---|---|---|---|
| 1 | Endringer går tapt i stillhet | Alle veier som skriver `data` på en eksisterende rad, har `.eq('data_rev', …)`: `_dataRevUpdate` (lagring med nett), `_offSynkEtt` (synk), `_kfSkriv` («Bruk min versjon») og fra 270 `_dataRevPatch` (lista). Ved konflikt legges min versjon i `project_versions` før noe annet (`_dataRevStop`, `_offSynkKonflikt` → `_offTilHistorikk`, `_kfServerTilHistorikk`). En usendt kopi overskrives bare av samme kjede (`_offDb.endre`, `_offVinduLagreId`). | 263 C og D · 266 (konflikt, ti lagringer → én sending) · 267 C–G (også «den andre lagrer midt i valget») · **270 A–F** · e2e 266 og 267 · to faner: `docs/263/probe/tofaner.mjs` | **Rettet i 270:** de fire listehandlingene. **Står:** montørappen sender uten revisjon; før SQL er kjørt, finnes ingen sjekk (fail-open); `data_rev` kan settes av klienten uten `data` (falsk konflikt). Spørsmål 82. |
| 2 | Gammel kode skriver over nyere data | `DATA_FORMAT` stemples i `_buildSaveData`. Høyere format åpnes skrivebeskyttet (`_dataRevOpened`, og `_offKanRedigere` for kopier). Triggeren avviser lavere format (`FORMAT_FOR_GAMMELT`), og appen går da i skrivebeskyttet (`_dataRevFormatStop`). | 263 A (nøkkellista mot `DATA_FORMAT`) og F · 265 og 266 (kopi med nyere format) · SQL-fila: fire TEST-rader om format | En **fil** med nyere format åpnes som vanlig (spørsmål 11); databasen avviser lagringen. |
| 3 | Gårsdagens versjon selv med nett | `sw.js`: navigasjon henter alltid fra nettet først; kopien brukes bare når nettet feiler eller ikke svarer på 8 s. Kopien finnes bare der offline er slått på. `_nyv*`: «Ny versjon er klar». | `_pwaRegressionTest` · e2e 265 del A (ingen cache uten offline), D (programmet fra nettet) og E (ny fil lagt ut → meldingen, ny fil vises, kopien byttet) | Ikke målt på varmeplan.no: at Vercel sender `ETag` på `/`. Uten merke kommer meldingen aldri (ingenting annet går galt). Står i TIL-KENNETH. |
| 4 | PC-en mistes med usendt arbeid | Kan bare kortes ned: synk når nettet er tilbake, ved oppstart og hvert minutt (`_offSynk`); «Ikke synket» i lista, indikatoren og panelet; varsel etter ett døgn (`_offGamleUsynkede`); 14 dager (`_offGrense`). | 266 · 269 B (falsk klokke) og C · e2e 266 (sendt etter 2 s) og 269 | Ingen. Arbeid som bare ligger på en PC som blir borte, er borte. |
| 5 | Nettleseren rydder bort kopiene | `navigator.storage.persist()` ved første «Ta med», og **fra 270 ved hver oppstart** til svaret er ja (`_offVarigLagring`). Panelet sier fra når svaret er nei. «Lagre som fil» på hver rad. | **270 G** · 269 C · e2e 265 B7 | Headless Chrome svarer alltid nei, så «ja» er ikke sett. Trykker brukeren selv «slett nettleserdata», er usendt arbeid borte. Står i TIL-KENNETH del 4. |
| 6 | Utlogget midt i jobben | Oppstart uten nett avgjøres før `getSession()` (`_offStartUtenNett`): flagg + bruker-id fra økta + identiteten i lageret. Lagring til maskinen krever ikke økt. Synken venter til økta er brukerens (`ingenOkt`). | 265 (oppstart, feil bruker, utløpt nøkkel) · 266 · e2e 265 C (utløpt nøkkel stopper ikke oppstarten) | Ingen funnet. |
| 7 | Lagringsplassen er full | Skrivefeil til IndexedDB KASTER (`_offFeil(…, 'skriv')`): rød «Ikke lagret» og teksten «Kunne ikke lagre på denne maskinen …». Skrivingen er én transaksjon, så den forrige kopien står til den nye er skrevet. | 266 J1–J5 · 268 (nytt prosjekt, skrivefeil) | Ingen funnet. |
| 8 | Dobbeltlagring etter tapt svar | `data_save_id` på raden kjennes igjen (`_dataRevSent`, `lagreId`, `sendtIds`). Nye prosjekter: id fra klienten, INSERT, og 23505 leses som «kom fram». | 263 D · 266 (tapt svar) · 267 E7–E8 og G8–G9 · 268 (sendt to ganger gir ett prosjekt) · e2e 268 | At tabellen tar imot id fra klienten, er ikke prøvd mot databasen (268). `kjor-sql-263.sh` sjekker at `id` er `uuid`. |
| 9 | Tilgangen er fjernet imens | Serveren avgjør (RLS). 0 rader ved samme revisjon, eller 42501/23503 → kopien merkes `avvist` og står urørt; «Lagre som fil» (`_offAvvistDialog`, panelet). Ingen `service_role` i klienten. | 266 · 268 (avvist → dialog, kopien står) · e2e 268 (ekte klikk på «Lagre som fil») | Et avvist prosjekt kan ikke fjernes fra maskinen (spørsmål 63 og 66). Med vilje. |
| 10 | Feil klokke på PC-en | Avgjørelsene bygger på `data_rev` og lagre-id. Klokka brukes i tekst, i 14-dagersgrensen (`_offNaa`) og i ventetidene (10 minutter). Gjenopprettingskopien slettes bare ved likt innhold, aldri på klokkeslett (`_recoveryDecide`). | 263 H · 269 B | Klokke stilt fram: skrivebeskyttet for tidlig (trygt). Stilt tilbake: grensen kommer senere. Ingenting slettes i noen av tilfellene. |
| 11 | Delt PC | Alt som leser kopiene, filtrerer på `userId`. Synkede kopier slettes ved utlogging (`_offVedUtlogging`) og når neste bruker starter med nett (`_offRyddAndreBrukere`). Gjenopprettingskopiene er merket med brukeren. | 269 D og E · e2e 269 | En annens usendte kopi blir liggende usynlig til eieren logger inn (med vilje, spørsmål 70). Kopiene er ikke kryptert (beslutning 9). |
| 12 | Service worker-feil låser brukere ute | Nødbryteren `/sw-av.txt` med teksten `VARMEPLAN-SW-AV` (`sjekkNodbryter` ved aktivering, ved hver navigasjon når offline er på, og før kopien lages). `skipWaiting` + `clients.claim`. Workeren gjør ingenting uten bryteren. | `_pwaRegressionTest` · e2e 265 G · **`docs/270/probe/nodbryter.mjs` (18/18)** | Bryteren leses av workeren som alt ligger på maskinen. Er selve `sw.js` så ødelagt at den ikke kommer dit, må en rettet `sw.js` legges ut (nettleseren henter `sw.js` på nytt ved hver lasting, og `skipWaiting` gjør at den tar over). Uten nett vises nettleserens egen side (spørsmål 78). |
| 13 | To faner eller to maskiner, samme bruker | Samme regel som for to brukere: revisjonen avgjør. Én fane synker om gangen (Web Locks `varmeplan-offline-synk`). En kopi overskrives bare av kjeden som eier den. | 263 C (samme bruker, to vinduer) · 266 · 267 | To faner samtidig i ekte nettleser er bare prøvd for 263 (`tofaner.mjs`) og 267 (to vinduer); Web Locks er bare prøvd i regresjonstesten. |
| 14 | Konfliktversjonene fyller databasen | Typene `offline` og `konflikt` ryddes aldri (`_VH_BEHOLDES`). Én opplasting per konflikt, og høyst hvert 10. minutt når en kollega har låsen. | 267 K | **Telleren i superadmin-panelet er ikke bygget.** Spørring i TIL-KENNETH del 5 (spørsmål 81). |

## Nødbryteren ende-til-ende (`node docs/270/probe/nodbryter.mjs 4091`) — 18 av 18

Egen tjener på egen port. Ekte nettleser, ekte service worker, ekte IndexedDB. Leser fra den ekte
databasen («Ta med offline» henter raden), skriver ingenting dit (skriptet ser på alle forespørsler).
Én kopi ble merket «ikke sendt» rett i lageret, for å se at bryteren ikke rører usendt arbeid.

| Del | Hva | Resultat |
|---|---|---|
| A | Uten fila: 404, ingen merke. Ett prosjekt tatt med: 44 filer i programkopien. | 3/3 |
| B | Fila finnes med **feil innhold** (en feilside, og en tom fil): ingenting slås av. | 2/2 |
| C | Fila med riktig tekst: programkopien slettes ved første lasting med nett. Appen virker som vanlig. Den usendte kopien er byte for byte den samme (sha256). Flagget står. Workeren nekter å lage kopien på nytt. «Ta med offline» på et nytt prosjekt sier nei med «Kunne ikke lagre Varmeplan på denne maskinen …» og legger ikke igjen en halv kopi. Uten nett starter ikke appen fra en kopi. | 9/9 |
| D | Fila fjernet: neste oppstart med nett lager kopien på nytt (44 filer). Den usendte kopien er fortsatt urørt. Uten nett starter appen fra kopien igjen. | 3/3 |
| E | Ingen skriving gikk til prosjekttabellen eller versjonshistorikken. | 1/1 |

Funn: med bryteren på og uten nett vises nettleserens egen side, ikke «Varmeplan trenger internett»
(workeren har avregistrert seg). Det er greit for en nødbryter, og står i TIL-KENNETH.

## Tester

### Hele suiten mot koden fra før løpet (`ee7fe3e`, 262)

Begge kjørt i dag, uten innlogging, hver test i sin fane, på ferske tjenere: koden fra før løpet på
port 4099 (`docs/270/probe/server-ref.cjs 4099 ee7fe3e`) og arbeidskopien på port 4092.

| | Før løpet (`ee7fe3e`) | Etter 270 |
|---|---|---|
| Tester | 114 | 122 |
| Grønne | 106 | 114 |
| Røde | 8 | **8 — de samme åtte** |
| Deltester | 5375 | 6004 |

- **112 av de 114 gamle testene gir nøyaktig samme svar som før løpet.**
- De to som er ulike, er skrevet om med vilje: `_pwaRegressionTest` 13/13 → 27/27 (265) og
  `_dialogRegressionTest216` 197/197 → 269/269 (nye dialoger i 267–269).
- Åtte nye, alle grønne: 263 73/73, 264 31/31, 265 89/89, 266 100/100, 267 80/80, 268 60/60, 269 85/85,
  **270 25/25**.
- De åtte røde (uten innlogging, samme rader før og etter): `_prosjektlaasRegressionTest` 66/67,
  `_kundeforslagRegressionTest` 270/271, fem `_geo*`-tester som kaster (karttjenesten kjører ikke), og
  `_takRegressionTest216` 56/58.

Resultatene: `docs/270/probe/alle-foer-lopet.json` og `alle-etter.json`.

**Om før-tallene i 263-rapporten:** den kjøringen (`docs/263/probe/alle-head.json`) var gjort i en
innlogget nettleser. Da er `_prosjektlaasRegressionTest` grønn og `_foilManualWidthRegressionTest244`
rød (4/9); uten innlogging er det omvendt. Derfor er koden fra før løpet kjørt på nytt i dag på samme
vilkår som etter-kjøringen. Mot 263-fila er det også 8 røde før og 8 etter, men én av dem har byttet
plass av den grunnen.

### Mot 269

121 → 122 tester. 118 like. Den nye er 270-testen. Tre som var røde i 269-kjøringen, er grønne nå:
`_vendorRegressionTest264` (26/31 → 31/31), `_pwaRegressionTest` (26/27 → 27/27) og
`_designRegressionTest224` (21/22 → 22/22). Det er ikke koden: 269 kjørte mot den gamle dev-tjeneren på
port 4000, som ikke leverer skriftene. 270 kjørte mot en fersk tjener.

### Ny test: `_offlineHardeningRegressionTest270` — 25/25

- A (4): endringen skrives betinget på revisjonen som ble lest; revisjonen øker; det åpne prosjektets
  revisjon røres ikke.
- B (3): **en kollega lagrer mellom lesingen og skrivingen** → kollegaens rom står, min endring ligger
  oppå, og det ble lest på nytt. (Før 270 ble kollegaens lagring skrevet over.)
- C (2): ingenting å endre → ingenting skrives; prosjektet finnes ikke → feil.
- D (1): en kollega har våken lås → feil, ikke «ok», og ingenting er endret.
- E (4): uten kolonnen `data_rev` → som før (fail-open), uten å slå av revisjonen for det åpne prosjektet.
- F (5): de fire stedene i lista bruker den betingede veien.
- G (6): varig lagring spørres om igjen så lenge svaret er nei, ikke i nettlesere som viser et vindu.

**Biter testen?** (`docs/270/probe/mutasjon.mjs`, endrer koden i fanen, ikke i fila):

| Sikring tatt bort | Resultat |
|---|---|
| ingen (kontroll) | 19/19 |
| skriver uten betingelse på revisjonen | 15/19 |
| leser ikke på nytt når skrivingen traff 0 rader | 16/19 |
| feil fra databasen regnes som ok | 18/19 |
| uten kolonnen: slår av revisjonen globalt | 18/19 |

(Kjørt før del G ble lagt til, derfor 19.)

### Ende-til-ende i Chrome på Mac (`node docs/270/probe/e2e-alle.mjs 4093`) — 212 av 212

Én prøve om gangen, hver med egen tjener på egen port, nettet slått av i nettleseren **og** tjeneren
stoppet. Headless Chrome 157 på macOS.

| Prøve | Resultat | Tid |
|---|---|---|
| 265 starter uten nett (også «Ny versjon er klar» og nødbryteren) | 56/56 | 134 s |
| 266 arbeide uten nett og synke | 35/35 | 61 s |
| 267 velg versjon, to vinduer | 38/38 | 59 s |
| 268 nye prosjekter uten nett | 34/34 | 62 s |
| 269 panelet, 14 dager, utlogging | 31/31 | 79 s |
| 270 nødbryteren | 18/18 | 70 s |

265 og 270 leser fra den ekte databasen (bare lesing). 266–269 bruker liksom-serveren fra 263 for
prosjekttabellen, fordi databasen ikke har `data_rev` ennå. Ingen av dem skriver til databasen.

Prøvene ble kjørt etter endringene i `index.html`.

## Kartfliser (valgfritt) — ikke gjort

Flisene hentes fra `cache.kartverket.no` etter hvert som man zoomer og panorerer (`_tilesDraw`). Å ta
dem med krever: regne ut flisene for hele bygget på flere zoomnivå ved «Ta med», hente og lagre dem
(flere MB per prosjekt), la tegningen lese dem fra lageret uten nett, avklare Kartverkets vilkår for
massehenting, og et unntak fra regelen om at ingenting fra andre adresser lagres. Det er ikke lite
arbeid, og gjelder 1 av 438 prosjekter. Uten nett står teksten «Kartet vises ikke uten nett. Tegningen
er som før.» (269).

## Safari

Ikke prøvd (økta har bare headless Chrome). `TIL-KENNETH.md` del 2 har fem punkter Kenneth må prøve.
Beslutning 17 står: ikke støttet.

## Utsatt

Hele lista står i `TIL-KENNETH.md` del 7 (18 rader). De viktigste:

1. Montørappen: betinget lagring og vennlig feiltekst (spørsmål 1, 2, 42).
2. Kartfliser (spørsmål 80).
3. Teller for konfliktversjoner (spørsmål 81).
4. Rydding: gamle merker, en sluttet kollegas usendte prosjekt, et prosjekt serveren ikke tar imot
   (spørsmål 49, 70, 63/66).
5. Grå knapper når nettet faller ut mens appen er åpen (spørsmål 73).
6. Personvernerklæringen: avsnitt om lagring på maskinen (tekstforslag i TIL-KENNETH).
7. Mutasjonsprøve av testene for 266, 267 og 268.

## Ikke prøvd

- Mot en ekte database med `data_rev` og `project_offline_marks`. **Ingen av SQL-filene er kjørt noe sted.**
- `kjor-sql-263.sh` (verken mot en database eller med `bash -n`).
- Windows, Edge, installert app, ekte flymodus, Safari, Firefox.
- At `navigator.storage.persist()` svarer ja (headless Chrome sier alltid nei).
- De fire listehandlingene med ekte klikk mot en ekte database. De er prøvd mot liksom-serveren fra 263.
- varmeplan.no: `ETag` på `/`, 404 på `/sw-av.txt`, og nødbryteren lagt ut på Vercel.
- 3D-visningen (headless Chrome har ikke WebGL).

## Funn underveis

1. **De fire listehandlingene** (over). Hullet var lite i tid (millisekunder), men det var den eneste
   kodeveien som skrev `data` uten revisjonen.
2. **Varig lagring ble aldri spurt om igjen** etter et nei.
3. **Ende-til-ende-prøvene skriver over sine egne resultatfiler og skjermbilder** i `docs/265`–`docs/269`
   når de kjøres på nytt. Jeg ville sette dem tilbake (`git restore docs/265 …`), men kommandoen
   krevde godkjenning. De nye filene er derfor med i denne committen: `e2e.json` i `docs/265`–`269/probe`
   og 12 skjermbilder er fra kjøringen i dag. Innholdet er det samme slaget som før (prosjektnummer og
   tall, oppdiktede navn; bildet fra 265 er bare stripa øverst).
4. **Dev-tjeneren på port 4000 er fortsatt den gamle** (startet 27.10). Alt i 270 er målt på egne porter.
5. Kommandoer som ble nektet: `bash -n` på SQL-skriptet, `git restore` av resultatfilene (punkt 3), og
   en `for`-løkke med variabel i en lesekommando. Ingen omvei, ingen STOPP.md (spørsmål 83).
6. **Før-tallene i 263-rapporten var fra en innlogget nettleser** (se «Tester»). Tallene der er riktige,
   men kan ikke sammenlignes rad for rad med kjøringene fra 265 og utover.

## Kenneth må gjøre

Følg `TIL-KENNETH.md` i løpsmappa, ovenfra og ned: `bash -n`, sikkerhetskopi og SQL med
`kjor-sql-263.sh`, push, be Fredrik laste siden på nytt, prøv på Macen, så håndsjekken på Windows.
Svar på punkt 75–84 i `SPØRSMÅL.md`.
