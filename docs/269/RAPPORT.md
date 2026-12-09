# 269 — Grå knapper, panelet, tidsgrensen og utlogging

Løp 263 (Varmeplan uten internett), plan-steg 6 fra `docs/262/PLAN.md`. 09.12.2026, `main`, én commit
(`269: …`), ikke pushet. Ingen SQL er skrevet eller kjørt. Ingen Edge Function.

## Kort

- **Hele tabellen i PLAN 4.8 er gått gjennom.** Alt som krever nett, er grått og svarer «Krever
  internett» når appen er startet uten nett (ca. 85 nye funksjoner i `_KREV_NETT`). Det som skal virke
  uten nett, virker. Tabellen står nå også i koden (`_KREV_NETT_48`), rad for rad, og testen sammenligner.
- **Nytt panel «På denne maskinen»** (fra brukermenyen og fra linja øverst i lista): hvilke prosjekter som
  er tatt med, hvor mye plass de bruker, hvilke som ikke er sendt og hvor lenge de har ligget, «Synk nå»,
  «Lagre som fil» og «Fjern fra denne maskinen».
- **Varsel når noe har ligget usendt i mer enn ett døgn** — i panelet, i linja øverst og i merket i lista.
- **14 dager uten nett:** varsel fra dag 10, skrivebeskyttet etter dag 14 til maskinen har vært på nett.
  Usendt arbeid slettes aldri, og sendes som vanlig når nettet er tilbake.
- **Utlogging med usendte endringer** gir en advarsel med tre valg: «Synk først», «Lagre som fil» og
  «Logg ut likevel – endringene ligger igjen til du logger inn på nytt». Synkede kopier slettes ved
  utlogging. Usendte ligger igjen og vises bare for samme bruker.
- **Brukerbytte:** den neste brukeren ser ingen av den forriges prosjekter, og kan ikke åpne, lagre som
  fil, duplisere, fjerne eller sende dem.
- **Uten «Ta med offline» er alt som før** — med ett unntak som gjelder alle: gjenopprettingskopiene
  («Vi fant endringer som ikke ble lagret») er nå merket med brukeren, så en annen bruker på samme
  maskin ikke får tilbud om dem (funn 6 i planen).

## Hva som er endret

### `index.html` — ny seksjon «269 · ORDEN RUNDT: PANELET «PÅ DENNE MASKINEN», 14 DAGER, UTLOGGING OG BRUKERBYTTE»

**1. Tabellen i 4.8.**
`_KREV_NETT` har fått radene som manglet: innlogging, versjonshistorikk («Gjenopprett»), papirkurv,
masseverktøyet i lista (alt unntatt «Eksporter»), status, kunder og kontakter, Visma-nummer, kart og
«Hent bygg», import og tolking, DXF/DWG som plantegning, kundelenke og forslag, deling med elektriker,
kundebedrifter og moduler, dokumentasjon, garantiportal, reklamasjon, tilbakemelding, profil, bytte av
bedrift, «Vis som», Excel-import av produkter, og «Åpne for redigering» fra offline-varselet.

`_KREV_NETT_48` er planens tabell som liste: for hver rad hvilke funksjoner som skal være grå, hvilke
som skal virke, og hvilke som lager nytt prosjekt (268). Den brukes bare av testen.

Tre steder måtte rettes for at det som skal virke, faktisk virker:
- Kundelista uten nett leses fra kopien på maskinen (`_loadCustomers` gikk mot serveren og ga tom liste).
- Kartfeltet viser «Kartet vises ikke uten nett. Tegningen er som før.» i stedet for å prøve å hente fliser.
- «Dokumentér» fra høyreklikkmenyen på et rom ga blank skjerm uten nett. Nå svarer den «Krever internett».

Er nettet tilbake i en app som ble startet uten nett, sier de grå knappene «Nettet er tilbake. Last inn
siden på nytt for å bruke dette.».

`?kunde=`, `?present=`, `?forslag=`, montørappens innebygde visning og `admin.html` får aldri offline.
Det var slik fra før (265); nå er det testet rad for rad.

**2. Panelet «På denne maskinen».**
`_offPanelAapne()` → `_offPanelData()` (leser kopiene) → `_offPanelHtml()` → `_offPanelVis()`.
Felles dialogoppsett (`vp-modal`), og rad i `_DIALOG_TEST_216`.
- Øverst: «3 prosjekter · 4 kB · 2 ikke synket».
- Per prosjekt: navn, nummer, størrelse, og «Synket i dag 16:38», «Ikke synket · har ligget i 3 timer»
  eller «To versjoner – velg» (åpner dialogen fra 267).
- Det som ikke er sendt, står øverst, eldst først.
- «Lagre som fil» på hver rad. «Fjern fra denne maskinen» på hver rad, men **sperret for det som ikke
  er sendt** (spørsmål 66).
- Nederst: når maskinen sist var på nett, hvor mye plass nettleseren bruker, og «Synk nå».
- Menyvalget og knappen finnes bare når noe er tatt med.

Kopien har fått feltet `usynketSiden` (første usendte lagring; begynner på nytt etter en synk).

**3. 14-dagersgrensen.**
Regelen fantes fra 265/266 (`_offGrense`). Nytt i 269:
- Varselet står også i panelet.
- «Maskinen har vært på nett» blir registrert når nettet kommer tilbake mens appen er åpen, og hver
  6. time mens den står åpen med nett (`_offKontaktNaa`) — før skjedde det bare ved oppstart.
- All tidsregning for offline går gjennom `_offNaa()`, så testen kan bruke falsk klokke.

**4. Utlogging.**
`_authLogout` spør først (`_offUtloggingSporsmaal`) — bare når noe er tatt med:
- Har det åpne prosjektet endringer som ikke er lagret, lagres de på maskinen først.
- Ingen usendte kopier → ingen advarsel, utlogging som før.
- Ellers advarselen med prosjektnavnene og de tre valgene. × avbryter utloggingen.
  «Lagre som fil» lagrer alle de usendte som filer og spør igjen. «Synk først» sender; går det, logges
  det ut, ellers står advarselen med forklaringen («Krever internett. Endringene kunne ikke sendes nå.»).
- Rekkefølgen etterpå er fast: låsen slippes → synkede kopier slettes → gjenopprettingskopiene ryddes
  → `signOut`.

Gjenopprettingskopiene (`varmeplan_recovery`) merkes nå med brukeren når de lages. Ved utlogging slettes
en kopi bare når skyen har nøyaktig samme innhold; ellers blir den liggende, merket (spørsmål 69).

**5. Brukerbytte.**
Alt som leser kopiene, filtrerer på bruker. `_offFjern` nekter en annens kopi. `_offRyddAndreBrukere`
kjører ved oppstart med nett og sletter andre brukeres synkede kopier, identitet og kataloger for
bedrifter brukeren ikke er med i. En annens usendte kopi slettes aldri.

### Andre filer

- `CLAUDE.md`: nytt avsnitt om 269.
- `docs/269/probe/`: `test.mjs` (kjør navngitte tester), `alle.mjs` og `sammenlign.js` (hele suiten),
  `e2e.mjs` (ende-til-ende), `navn.mjs` (sjekker at hvert navn i listene finnes som funksjon),
  `settinn.mjs` (verktøy).
- `sw.js`, `admin.html`, `vendor/` og montørappen er ikke rørt.

## Tester

**Ny: `_offlineUiRegressionTest269` — 85/85.**
- A (19): tabellen i 4.8. Hver «grå» funksjon på hver rad kalles med nettet av; den skal svare «Krever
  internett» uten å røre `_db` eller `fetch` (begge er byttet med feller som teller). Hver knapp er grå,
  ingen knapp som skal virke, er det. Kundesider, montørvisning og `admin.html`.
- B (13): falsk klokke. Dag 9: som vanlig. Dag 11: varsel, kan endres. Dag 15: skrivebeskyttet, nye
  prosjekter sperret, de usendte kopiene byte for byte urørt. Etter kontakt med nettet: kan endres igjen.
- C (19): panelet — innhold, rekkefølge, plass, varighet, varsel etter ett døgn, «Lagre som fil»,
  «Fjern» (sperret for usendt, og for en annens), «Synk nå», menyvalget.
- D (21): utlogging uten «Ta med offline», uten usendte, og med usendte — hvert av de tre valgene,
  ×, med og uten nett. Gjenopprettingskopiene.
- E (11): brukerbytte. Den neste ser ingenting og kan ingenting med den forriges; ryddingen sletter
  bare synket; den forrige logger inn igjen og får sendt endringene sine.
- F (2): formatet og lagrene er uendret.

**Naboene:** 265 89/89, 266 100/100, 267 80/80, 268 60/60, 263 73/73, dialogtesten 216 269/269
(før 246; to nye dialoger).

**Hele suiten:** før 120 tester, 109 grønne, 11 røde (5871 deltester). Etter 121 tester, 110 grønne, **11 røde — de samme
11, på de samme radene** (5979 deltester). Eneste forskjeller: den nye testen, og dialogtesten 246 → 269.
De røde: prosjektlås 66/67, kundeforslag 270/271, fem kart-tester som kaster (karttjenesten kjører ikke),
design 224 21/22, tak 216 56/58, vendor 264 26/31 og PWA 26/27 (de to siste: den gamle dev-tjeneren).
Resultatene ligger i `docs/269/probe/alle-head.json` og `alle-etter.json`.

**Ende-til-ende** (`node docs/269/probe/e2e.mjs 4086`, egen tjener, nettet av i nettleseren, tjeneren
stoppet): **31/31.** Ekte nettleser, service worker, IndexedDB, ekte klikk i panelet, ekte nedlasting.
Prosjekttabellen og `signOut` er liksom. Skriptet ser på alle forespørsler: **ingen skriving gikk til
den ekte databasen.** «Usendt siden» og «siste kontakt» ble satt tilbake i tid i lageret for å prøve
ett døgn og 11/15 dager.

**Skjermbilder** i `docs/269/`:
- `panel-paa-denne-maskinen.png` — panelet uten nett, med varselet om ett døgn.
- `panel-med-nett-alt-synket.png` — panelet med nett.
- `uten-nett-lista.png` — prosjektlista uten nett.
- `uten-nett-prosjekt.png` — et åpent prosjekt uten nett.
- `uten-nett-dag-15-lista.png`, `uten-nett-dag-15-prosjekt.png` — etter 14-dagersgrensen.
- `utlogging-med-usendte.png` — advarselen ved utlogging.

## Funn

1. **«Dokumentér» på et rom ga blank skjerm uten nett** (fra 265). Rettet.
2. **Kundelista var tom uten nett** selv om den lå på maskinen. Rettet.
3. **Regresjonstesten alene var ikke nok for panelet:** den bruker et liksom-lager. Ende-til-ende-prøven
   med ekte IndexedDB ble derfor skrevet før jeg stolte på panelet. Den fant ingen feil i appen, men flere
   i seg selv (rettet).
4. **En kopi av et prosjekt som ikke finnes i skyen, fjernes ved oppstart med nett** hvis den er synket
   (265, «slettet for godt, eller tilgangen er borte»). Det er riktig, men verdt å vite: i
   ende-til-ende-prøven forsvant prøveprosjektene slik, fordi de bare fantes på liksom-serveren.
5. **Service workeren registreres i `?embed=app`** (spørsmål 74). Gjør ingenting der. Ikke rørt.
6. **Dev-tjeneren på port 4000 er fortsatt den gamle** (leverer ikke skriftene, sender ikke `ETag`).
   Derfor er `_vendorRegressionTest264` og `_pwaRegressionTest` røde på samme rader som før.
7. I skjermbildet av et åpent prosjekt står det «Rom NaN» i navnefeltet. Det kommer av at prøveprosjektet
   er laget uten tellere av skriptet, ikke av appen.

## Kenneth må prøve for hånd

Krever at `supabase-migration-263-data-rev.sql` er kjørt (ellers kan ingenting endres uten nett, og da
er det lite å se). Start dev-tjeneren på nytt først.

1. **Panelet.** Ta med to prosjekter. Brukermenyen (oppe til høyre) → «På denne maskinen». Stemmer navn,
   størrelse og «Synket …»?
2. **Uten nett.** Slå av nettet, last siden på nytt. Gå gjennom lista og et åpent prosjekt: er det noe
   som er grått som burde virke, eller noe som ikke er grått og som feiler? Prøv særlig: PDF, Excel,
   3D, tegne, automatisk utlegg, plantegning fra PDF, «Hent bygg», kart, «Dokumentér», deling.
3. **Usendt.** Endre et prosjekt uten nett. Åpne panelet: står «Ikke synket · har ligget i under en
   time», og er «Fjern» grå? Virker «Lagre som fil»?
4. **Utlogging.** Fortsatt uten nett: «Logg ut». Kommer advarselen med de tre valgene? Prøv ×. Slå på
   nettet, last på nytt, endre uten å vente på synk (eller slå av nettet igjen), «Logg ut» → «Synk
   først».
5. **Brukerbytte.** «Logg ut likevel» med noe usendt. Logg inn som en annen bruker på samme maskin:
   ser du noe av den første brukerens? Logg inn som den første igjen: kommer endringen, og blir den sendt?
6. **14 dager** kan ikke prøves for hånd uten å vente. Testen bruker falsk klokke, og
   ende-til-ende-prøven flytter «siste kontakt» i lageret.
7. Svar på punkt 66–74 i `prompter/varmeplan/lop-263-offline/SPØRSMÅL.md`.
