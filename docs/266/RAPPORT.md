# 266 — Arbeide uten nett og synke

Løp 263 (Varmeplan uten internett), plan-steg 3 i `docs/262/PLAN.md`. 09.12.2026, `main`, ikke pushet, ingen SQL.

## Kort

Et prosjekt som er tatt med offline, kan nå **endres uten nett**. Endringene lagres på maskinen, overlever at
appen lukkes, og sendes av seg selv når nettet er tilbake. Har en annen lagret i mellomtiden, skrives ingenting
over: min versjon legges i versjonshistorikken, og raden merkes «To versjoner – velg» (dialogen kommer i 267).

**Viktig: dette virker først når `supabase-migration-263-data-rev.sql` er kjørt.** Databasen har ikke
`data_rev` i dag (målt i ende-til-ende-prøven). Uten den er redigering uten nett slått av, og prosjektene
åpnes skrivebeskyttet akkurat som etter 265. Det er meningen (fail-open), og det er testet.

## Hva som er endret (bare `index.html`)

**Lagring uten nett.** Autosave og «Lagre» skriver til kopien i IndexedDB (`prosjekter`) i én transaksjon:
`data`, `usynket: true`, ny `lagreId` og uendret `baseRev`. Det finnes aldri mer enn én ventende lagring per
prosjekt — ti lagringer blir én sending. Feiler skrivingen til maskinen, kommer en tydelig feil
(«Kunne ikke lagre på denne maskinen …») og aldri grønn «Lagret». Autosave venter 1,5 s uten nett (mot vanlig
ventetid med nett), og en siste endring skrives når fanen legges i bakgrunnen eller lukkes.

**Synk.** Kjøres når nettet kommer tilbake, ved oppstart, hvert minutt så lenge noe er usynket, og fra knappen
«Synk nå». Ett prosjekt om gangen. Sendingen er den betingede lagringen fra 263 («der `data_rev` = revisjonen
kopien bygger på»), med de tre utfallene i plan 4.4:
- **Lagret** → kopien merkes synket mot den nye revisjonen, raden sier «Synket kl. 14:32».
- **Svaret kom aldri fram** → neste forsøk leser raden, kjenner igjen sin egen `data_save_id` og sender ikke på
  nytt.
- **En annen har lagret** → konflikt (under).

Eier og bedrift sendes ikke. Bare én fane synker om gangen (Web Locks).

**Konflikt.** Min versjon lagres i `project_versions` (type `offline`, «<Navn>s versjon fra offline,
09.12.2026 14:32») **før noe annet skjer**. Kopien på maskinen står urørt og usynket, raden merkes «To versjoner
– velg». Ingenting skrives over, verken på serveren eller på maskinen.

**Lås ved synk** (plan 4.6 punkt 3–4). Er prosjektet åpent, tas låsen på vanlig måte før synk. Har en annen en
våken lås, synkes det ikke: min versjon legges i historikken (høyst hvert tiende minutt), og meldingen sier at
endringene sendes når prosjektet er ledig.

**Merking.**
- Lista: «På denne maskinen», «Ikke synket», «Synket kl. 14:32» (vises i 24 timer), «To versjoner – velg».
- Lagre-indikatoren: gul «Lagret på denne maskinen 14:32 – ikke synket», grønn «Synket 14:32».
- Linja øverst: «Uten nett. Endringene lagres på denne maskinen og sendes når nettet er tilbake.» Appen skyves
  ned under linja, så den ikke dekker verktøylinja.
- Når nettet er tilbake: «Nettet er tilbake. Endringene sendes nå.» [Synk nå], så «… Endringene er sendt.
  Last inn på nytt for å arbeide som vanlig.»
- Versjonshistorikken viser typen som «Fra offline».

**Kan ikke endres uten nett:** status, kunde, tilbuds- og ordrenummer, deling og papirkurv (alle går rett mot
serveren og er grå med «Krever internett» fra 265; test M).

**Tre regler koden holder** (står også i `CLAUDE.md`):
1. En kopi med `usynket: true` overskrives bare av en ny lokal lagring fra samme vindu og samme kjede. Aldri av
   «Ta med», «Fjern», oppfrisking eller utlogging.
2. `baseRev` er alltid revisjonen kopiens `data` bygger på.
3. Synken sender aldri uten betingelsen på `data_rev`.

All endring av en kopi går gjennom den nye `_offDb.endre` (les og skriv i én transaksjon).

## Montørappen (bare lest)

`src/db/writeRepo.ts` og `src/sync/syncEngine.ts` er uendret siden 03.12. Appen sender fortsatt
`update(...).eq('id')` uten `data_save_id` og `data_rev`. Triggeren fra 263 øker da revisjonen og nuller
lagre-id-en, så webens synk ser en lagring fra appen som «en annen har lagret» → konflikt, ingenting skrives
over. Motsatt vei er som beskrevet i 263: appen kan fortsatt skrive over en nyere web-versjon fra en gammel kopi.
Montørappens arbeidskopi har ucommittede endringer i dokumentfiler som ikke er mine; jeg har ikke rørt noe der.

## Kontroll

| Hva | Resultat |
|---|---|
| Ny `_offlineSyncRegressionTest266` (A–M) | 100/100 |
| `_offlineStartRegressionTest265` (justert for `endre` og `baseRev`) | 89/89 |
| `_dataRevRegressionTest263` | 73/73 |
| Ende-til-ende, nettet av og tjeneren stoppet (`node docs/266/probe/e2e.mjs 4072`) | 35/35 |
| Hele suiten FØR (HEAD) | 117 tester, 108 grønne, 9 røde |
| Hele suiten ETTER (fersk tjener, port 4073) | 118 tester, 110 grønne, 8 røde |

De åtte røde er de samme som før (uten innlogging: prosjektlås E, kundeforslag L/138, fem geo-tester, tak 216).
Den niende i FØR-kjøringen (`_vendorRegressionTest264` E3) er grønn nå; den var rød fordi HEAD-tjeneren ikke
hadde de ucommittede filene. **Mot tjeneren på port 4000** blir tre tester til røde (skrifter fra `vendor/` og
fillista): den tjeneren er startet før 264 og kjenner ikke `.woff2`. Det er tjeneren, ikke koden — samme tester
er grønne mot en fersk tjener.

Regresjonstesten dekker kravene i prompten: lagre uten nett + lukk/åpne → endringen er der og «Ikke synket»;
nett på → sendt én gang; tapt svar → ingen dobbeltlagring; endret revisjon → konflikt med min versjon i
historikken; ti lagringer → én sending; mangler `data_rev` → skrivebeskyttet.

**Ende-til-ende** (håndsjekk punkt 3 og 4 i plan 4.10): ekte nettleser, service worker, IndexedDB, autosave,
liste og synkmotor. Prosjekttabellen er liksom-serveren fra 263, lagret i localStorage, fordi den ekte
databasen mangler `data_rev`. Ingenting ble skrevet til den ekte databasen, og ingen lås ble tatt.
- Punkt 3: endret, lukket midt i (før autosaven), startet igjen uten nett → endringen er der, raden sier «Ikke
  synket». Autosave til maskinen tok 1,7 s.
- Punkt 4: nettet på → sendt av seg selv etter 2,2 s, nøyaktig én gang, revisjon 3 → 4, raden sier «Synket kl.».
- Konflikt: oppdaget av seg selv etter 2,7 s, serverens versjon urørt, min i historikken.
- Det ekte prosjektet (uten `data_rev`) åpnet skrivebeskyttet som i 265.

Skjermbilder (bare stripa øverst): `docs/266/b-linja-uten-nett.png`, `docs/266/d-nettet-tilbake-sendt.png`.

## Ikke prøvd

- Mot en ekte database med `data_rev` (SQL-en er ikke kjørt).
- Installert app og ekte flymodus.
- To faner samtidig i ekte nettleser (Web Locks er bare prøvd i testen).
- Mutasjonsprøve av 266-testen er ikke gjort.

## Funn og valg

Se punkt 32–42 i `prompter/varmeplan/lop-263-offline/SPØRSMÅL.md`. De viktigste:
- Et usynket prosjekt som er slettet på serveren, syns ikke i lista når man er på nett. Kopien ligger trygt, men
  det trengs et panel for det (269).
- Åpner man et prosjekt på nett mens kopien har usendte endringer, åpnes versjonen fra maskinen.
- Knapper inne i et åpent prosjekt som trenger nett, er ikke alle grå ennå (269).
- Underveis ble en kommando med `sed … > fil` nektet. Jeg laget filene med skriveverktøyet i stedet og brukte
  ingen omvei rundt sperren; ingen STOPP.md.

## Kenneth må prøve for hånd

Først: kjør `supabase-migration-263-data-rev.sql` og start dev-tjeneren på port 4000 på nytt. Så:
1. Ta med et prosjekt. Slå på flymodus. Start appen, åpne prosjektet: linja øverst er gul, og du kan tegne.
2. Endre noe. Se at indikatoren blir gul («Lagret på denne maskinen … – ikke synket»).
3. Lukk appen rett etter en endring. Start igjen uten nett: endringen er der, raden sier «Ikke synket».
4. Slå av flymodus: innen et minutt «Synket kl. …». Åpne prosjektet på en annen maskin og se endringen.
5. To maskiner: endre samme prosjekt uten nett på den ene og med nett på den andre. Slå på nettet: raden sier
   «To versjoner – velg», og versjonshistorikken har «Fra offline». Ingenting skal være borte.
6. La en kollega ha prosjektet åpent mens du kommer på nett med endringer: meldingen sier at det sendes når
   prosjektet er ledig.
7. Uten at noen har trykket «Ta med offline»: alt som før.
