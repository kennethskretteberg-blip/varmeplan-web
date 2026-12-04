# 262 – Varmeplan uten internett: kartlegging og plan

Dato: 04.12.2026. Ingen kode er endret. Denne mappa inneholder bare planen, spørsmålene og måleskriptene.

## Kort fortalt (for Kenneth)

**Det du får**

- Varmeplan starter selv om PC-en ikke har nett. Du ser prosjektene du har merket «Ta med offline», og kan tegne og lagre som vanlig.
- Alt du gjør uten nett, lagres på maskinen med en gang, også om du lukker programmet. Når nettet kommer tilbake, sendes det til serveren av seg selv. Da er det backup, og kollegene ser det.
- I prosjektlista står det tydelig om et prosjekt er «Ikke synket» eller «Synket kl. 14:32».
- Har Fredrik endret det samme prosjektet mens du var uten nett, blir **begge versjonene tatt vare på**. Du får beskjed og velger hvilken som gjelder. Den andre ligger i versjonshistorikken.
- Med nett får du fortsatt alltid nyeste versjon av programmet. Den lagrede kopien brukes bare når nettet mangler.

**Det du ikke får**

- Bare prosjektene du selv har tatt med, virker uten nett. Resten av lista er ikke tilgjengelig.
- Alt som henter noe utenfra, virker ikke uten nett: kart og adressesøk, import/tolking av plantegning, kundelenke, deling, e-post, Garantiportalen, dokumentasjon med bilder, versjonshistorikk og statusendringer. Knappene blir grå med en forklaring.
- To versjoner flettes ikke sammen rom for rom. Du velger én hel versjon.
- Første innlogging på en maskin krever nett. Etter en viss tid uten nett (forslag: 14 dager) må maskinen innom nettet igjen.
- iPad er ikke med i første omgang.

**Risikoen**

- Det verste som kan skje er at endringer forsvinner uten at noen merker det. Planen er bygget rundt at det ikke skal kunne skje: ingenting skrives over på serveren uten at serveren først har sjekket at ingen andre har endret prosjektet i mellomtiden.
- Det nest verste er at en gammel, lagret kopi av programmet ødelegger data som er laget av en nyere versjon. Det sikres med et formatnummer som både programmet og databasen sjekker.
- Målingen viser at plass ikke er et problem: et vanlig prosjekt er noen få kilobyte, det største av 438 er 6,7 MB.
- Kartleggingen fant to feil i **dagens** løsning som kan miste endringer etter et nettbrudd (se «Funn»). De bør rettes uansett, og ligger i steg 2.

**Omfang:** sju steg. Steg 1 gir «starter uten nett og viser prosjektene som er tatt med». Tre av stegene trenger en liten SQL-fil.

---

## 1. Hva som ble undersøkt

- `sw.js`, `index.html` (oppstart, innlogging, lagring, autosave, lås, versjoner, prosjektliste), `varmeplan-3d.js`, `vercel.json`, `serve-varmeplan.js`, og SQL-filene for lås (060), prosjektnummer, versjoner og tilganger.
- Størrelsen på alle 438 prosjekter dev-brukeren ser i databasen, målt 04.12.2026 (bare lesing, ingen prosjekter åpnet, ingen lås tatt). Skript og tall ligger i `docs/262/probe/`.
- **Ikke undersøkt:** montørappen (`~/Code/varmeplan-app`). Mappa er utenfor rekkevidde for denne økta (lesing ble nektet). Mønsteret derfra er derfor ikke vurdert, se spørsmål 15.

## 2. Slik er det i dag

### Oppstart
- `sw.js` (065) cacher ingenting og sletter alle cacher ved aktivering. Uten nett vises «Varmeplan trenger internett».
- Programmet er én fil, `index.html`, på 8,1 MB. I tillegg hentes dette utenfra ved oppstart:

| Hva | Hvorfra | Låst versjon | Når |
|---|---|---|---|
| supabase-js | jsDelivr, `@2` | **nei** | oppstart |
| xlsx 0.18.5 | jsDelivr | ja | oppstart |
| jspdf 2.5.2 | unpkg | ja | oppstart |
| clipper-lib 6.4.2 | jsDelivr | ja | rett etter oppstart (kabelutlegg blir dårligere uten) |
| pdf.js 3.11.174 + worker | jsDelivr | ja | når en PDF velges som plantegning |
| three 0.160.0 (`+esm`) | jsDelivr | ja | når 3D-visningen åpnes |
| Inter, IBM Plex Mono, Space Grotesk | Google Fonts | nei | oppstart (faller tilbake til systemskrift) |
| Produktbilder (6 filer, 80 kB) | eget domene | – | når PDF lages |
| Kartfliser | cache.kartverket.no | – | prosjekter med kartbakgrunn |

- Oppstarten leser i rekkefølge: økt (`getSession`), `profiles`, `organization_members` + `organizations`, `product_categories` + `heating_products`, `room_type_defaults`, `customers`, prosjektlista. Ingenting av dette lagres mellom øktene.
- Feiler profil-lesingen (f.eks. uten nett), havner en vanlig bruker på «Ingen organisasjon». Mangler supabase-skriptet helt, vises en tom prosjektliste uten innlogging.
- Det finnes ingen versjonskonstant og ingen «ny versjon tilgjengelig»-melding.

### Lagring
- `_saveToSupabase` bytter hele `data`-blobben med `update(row).eq(id)`. Det finnes **ingen sjekk** av om serverens versjon er endret siden prosjektet ble åpnet. Bare prosjektlåsen (060) hindrer at to skriver over hverandre.
- Hver lagring sender også `user_id` og `org_id` for den som lagrer. Eier og bedrift på raden følger altså siste lagring.
- Autosave (5 s etter siste endring) skriver alltid en kopi til IndexedDB-databasen `varmeplan_recovery` (lageret `autosaves`, nøkkel = prosjekt-id eller `__draft__`), og deretter til skyen hvis nettet er der. Kopien slettes når skylagringen lykkes. Det er dette `indexedDB` rundt linje 115407 er: en krasj-/nettbrudd-kopi av det åpne prosjektet, ikke et offline-lager.
- Plantegninger ligger **inne i** `data` som base64 (`bgs`, `bgRefs`). De følger altså prosjektet uten ekstra arbeid. Unntaket er kartbakgrunn med fliser (194), som hentes fra Kartverket hver gang.
- Versjoner: hver tiende autosave og hver manuelle lagring legger en full kopi i `project_versions` (maks 50 av typen autosave). Tabellen har `version_type` som fri tekst og ingen kolonne for hvem som lagret.
- Prosjektnummer settes av en trigger ved INSERT, per bedrift. Klienten sender det aldri.
- Låsen: 60 s hjerteslag, sover etter 3 min uten hjerteslag, og en trigger avviser `data`-skriving fra andre enn den som har en våken lås.

### Funn i dagens kode (uavhengig av offline)
1. **Etter et nettbrudd sendes ikke endringene av seg selv.** Autosave uten nett setter `_projectDirty = false` («lagret lokalt»). `_syncAfterReconnect` krever `_projectDirty = true` og gjør derfor ingenting når nettet kommer tilbake. Endringene går først opp ved neste endring, eller via gjenopprettingsbanneret ved neste oppstart.
2. **Gjenopprettingskopien kan bli slettet i stillhet.** `_checkForRecovery` sammenligner maskinens klokke (`savedAt`) med serverens `updated_at`, og sletter den lokale kopien hvis serveren er «nyere». Målt: `updated_at` flyttes av mye annet enn innhold. For 269 av 438 prosjekter ligger `updated_at` mer enn ett døgn etter siste lagring av innholdet (statusendringer og lignende). Endrer en kollega status på prosjektet mens jeg har ulagrede endringer lokalt, slettes kopien min.
3. `updated_at` kan derfor **ikke** brukes til å oppdage konflikter. `data.project.savedAt` (stemples av klienten ved hver lagring) følger innholdet, men er klientens klokke.
4. supabase-js er ikke låst til en versjon. En ny utgave fra CDN kan endre oppførsel uten at vi har endret noe.
5. Prosjektlista prøver alle tolv kolonnesett etter tur når nettet mangler, før den gir opp.
6. Utlogging rydder ikke `varmeplan_recovery`.
7. På utviklingsmaskinen ligger 5,2 MB i `localStorage` under `arqely_mat_bench_history` (bare localhost). Det er nær grensen for hva `localStorage` tåler, og økta til Supabase ligger i samme lager.

## 3. Målt: hvor mye plass tar prosjektene

438 prosjekter, hele `data`-kolonnen som JSON (`docs/262/probe/maal2.json`):

| | Størrelse |
|---|---|
| Minste | 1 kB |
| Median (typisk) | 6 kB |
| 75 % er under | 40 kB |
| 90 % er under | 707 kB |
| 95 % er under | 1,7 MB |
| 99 % er under | 4,4 MB |
| Største (P218: 10 etasjer, 10 plantegninger, 33 rom) | 6,7 MB |
| Alle 438 til sammen | 107 MB |

- 92 prosjekter har plantegning. Plantegningene er 94,8 av de 107 MB (88 %). Én plantegning: median 0,5 MB, 90 % under 1,7 MB, største 2,7 MB.
- Uten plantegninger: median 6 kB, 90 % under 58 kB, største 2,0 MB (P312, der kabelutlegget alene er 1,9 MB).
- 32 prosjekter er over 1 MB, 2 over 5 MB, ingen over 10 MB.
- 1 prosjekt har kartbakgrunn med fliser. Ingen har referansetegninger, tak eller dokumentasjon i blobben.
- Det største prosjektet lagt i IndexedDB: 6,81 MB på disk for 6,88 MB JSON, skrevet på 9 ms og lest på 2 ms (`maal3.json`). Lokal plass er altså omtrent lik JSON-størrelsen.
- Nettleseren i testen hadde en kvote på ca. 10 GB. Alle 438 prosjekter ville brukt 1 % av den.
- Produktkatalogen: 321 produkter = 357 kB, 8 kategorier = 1,5 kB.
- `project_versions` har 1 158 rader totalt; det største prosjektet har 19.
- Programmet selv: `index.html` 8,1 MB. Bibliotekene og skriftene er ikke målt (anslag 3–5 MB).

Konklusjon: plass er ikke en begrensning på PC. Ti store prosjekter med plantegninger er 30–70 MB.

---

## 4. Teknisk plan

Tallene under følger spørsmålene i prompten.

### 4.1 Starte uten nett

**Prinsipp: nett først, lagret kopi bare når nettet mangler.**

- **Bibliotekene flyttes inn i repoet.** supabase-js (låst til eksakt versjon), xlsx, jspdf, clipper-lib, pdf.js med worker, three med OrbitControls, og skriftene som woff2-filer, legges i en mappe `vendor/` og serveres fra varmeplan.no. Da er «programmet» et kjent sett filer fra ett sted, og de kan lagres sammen. Bivirkning: jsDelivr, unpkg og Google Fonts forsvinner fra personvernerklæringen. Dette er ikke et byggesteg; filene kopieres inn én gang og byttes for hånd ved oppgradering. three må legges inn som ferdige ESM-filer (jsDelivrs `+esm` lages på forespørsel og kan ikke kopieres som den er).
- **Ny `sw.js`:**
  - Navigasjon (selve `index.html`): hent fra nettet som i dag. Lykkes det, vises svaret **og** en kopi legges i cachen. Feiler det (ingen forbindelse, eller ikke svar innen ca. 8 s), vises kopien. Finnes ingen kopi, vises «trenger internett»-siden som i dag.
  - `vendor/`, `produktbilder/`, `icons/`, `varmeplan-3d.js`: samme regel, nett først.
  - Supabase, karttjenesten, tolkemotoren og Kartverket: urørt forbi, aldri cachet.
  - Kopien lages bare på maskiner der brukeren har slått på offline (har tatt med minst ett prosjekt). Alle andre får nøyaktig dagens oppførsel. Det holder 065-sikkerheten for de som ikke bruker offline, og gjør at feil i den nye koden bare kan ramme de som har valgt det.
  - `skipWaiting` og `clients.claim` beholdes. Opprydding sletter bare cacher med gammelt navn, ikke den gjeldende.
- **«Ny versjon tilgjengelig».** Service workeren husker `ETag` for kopien den lagret. Når appen kjører fra kopien og nettet kommer tilbake, eller har stått åpen i mer enn noen timer, spør den serveren om `ETag` for `/` (liten forespørsel). Er den en annen, vises en linje øverst: «Ny versjon av Varmeplan er klar. Last inn på nytt.» Ulagrede endringer synkes eller lagres lokalt først. Dette hjelper også dagens brukere som lar fanen stå åpen i dagevis.
- **Katalog og brukeropplysninger.** Etter hver vellykket oppstart med nett lagres dette i IndexedDB: produkter og kategorier (357 kB), `room_type_defaults`, profil, medlemskap og aktiv bedrift med moduler, ERP-format og logo, og kundelista. Uten nett leses de derfra. De hardkodede reserveproduktene duger ikke: de har egne id-er som ikke treffer `productId` i lagrede prosjekter, og folie mangler helt.
- **Produktbildene** (6 filer) og bedriftslogoen lagres sammen med programmet.

**Gammel kopi mot nyere data.** Tre lag:

1. Med nett byttes kopien ved hver oppstart. En maskin som har vært på nett, har aldri eldre kode enn prosjektkopiene den har hentet, for begge hentes i samme økt.
2. Nytt felt `data._format` (heltall) stemples ved hver lagring. Programmet har en konstant `DATA_FORMAT`. Åpner gammel kode et prosjekt med høyere format, åpnes det skrivebeskyttet med teksten «Prosjektet er lagret med en nyere versjon av Varmeplan. Koble til nettet for å oppdatere.» Tallet økes når `_buildSaveData` får felt som gammel kode ville mistet. En regresjonstest holder en liste over nøklene i lagringsformatet og blir rød hvis lista endres uten at tallet økes, så dette ikke avhenger av at noen husker det.
3. Databasen avviser en `data`-skriving med lavere `_format` enn det som ligger der (trigger, steg 2). Da kan gammel kode aldri skrive over nyere data, heller ikke fra en fane som har stått åpen i en uke.

### 4.2 Innlogging uten nett

- supabase-js lagrer økta i `localStorage` (`sb-…-auth-token`, 2,5 kB). Tilgangsnøkkelen varer ca. én time og kan ikke fornyes uten nett. Hva `getSession()` da svarer, er ikke målt og må måles med den låste versjonen i steg 1.
- Planen gjør seg derfor ikke avhengig av det: ved hver vellykket oppstart med nett lagres en «offline-identitet» i IndexedDB (bruker-id, navn, e-post, bedrift, rolle, moduler, tidspunkt for siste kontakt med serveren).
- Uten nett slippes brukeren inn når (a) offline-identiteten finnes, (b) økta i `localStorage` fortsatt tilhører samme bruker (ikke logget ut), og (c) siste kontakt med serveren er nyere enn grensen. Forslag: **14 dager**, med varsel fra dag 10. Etter grensen åpnes prosjektene skrivebeskyttet til maskinen har vært på nett. Usynkede endringer slettes aldri av grensen.
- Første innlogging på en maskin, bytte av bruker og nytt passord krever nett.
- **Sikkerhet.** Uten nett finnes det ingen server å spørre, så det eneste som beskyttes lokalt er de prosjektene brukeren selv har tatt med, og katalogen. De er like godt beskyttet som økta er i dag: av Windows-brukeren. Lokale data krypteres ikke (spørsmål 9).
- **RLS er fortsatt eneste sikkerhetsgrense.** Ingenting skrives til serveren uten en gyldig, fornyet økt, og hver skriving går gjennom de samme tabellene og reglene som i dag. Har brukeren mistet tilgangen mens maskinen var uten nett, avviser serveren synken. Endringene blir da liggende lokalt, og brukeren får tilbud om å lagre dem som fil.
- Lokale kopier er merket med bruker-id og vises bare for den brukeren. Ved utlogging slettes synkede kopier; finnes det usynkede endringer, får brukeren advarsel og kan synke, lagre som fil eller la dem ligge til neste innlogging med samme bruker.

### 4.3 Lokal lagring

Ny IndexedDB-database `varmeplan_offline`. `varmeplan_recovery` står urørt som krasjkopi.

| Lager | Nøkkel | Innhold |
|---|---|---|
| `prosjekter` | prosjekt-id | bruker-id, bedrift, radens felt (navn, nummer, status …), hele `data`, revisjonen kopien bygger på (`baseRev`), `tattMed`, `sistSynket`, `usynket` (ja/nei), `lagreId` |
| `konflikter` | prosjekt-id | serverens versjon og min versjon mens valget venter |
| `katalog` | bedrift-id | produkter, kategorier, romtyper, kundeliste, hentet-tidspunkt |
| `identitet` | bruker-id | offline-identiteten (4.2) |

- **Tas med:** hele `data` (rom, utlegg, trapper, plantegninger som base64), radens felt og prosjektnummeret.
- **Tas ikke med:** versjonshistorikken, kundelenker og svar, delinger, garantibevis og bilder (ligger i egne tabeller og i fillageret), kartfliser.
- Kopien oppdateres ved hver lagring, og i bakgrunnen ved oppstart med nett når serveren har en nyere revisjon og kopien ikke har usynkede endringer.
- Plass: se målingene i del 3. Appen ber om varig lagring (`navigator.storage.persist()`), så nettleseren ikke rydder bort kopiene når disken blir full. En installert app får normalt dette innvilget. Et lite panel viser hvilke prosjekter som ligger på maskinen og hvor mye plass de bruker.

### 4.4 Endringskø og synk

Lagringen bytter hele `data`. Det gir en enkel kø: **én ventende lagring per prosjekt**, alltid den nyeste. Ti lagringer uten nett blir én sending.

- **Lagring uten nett:** autosave og «Lagre» skriver prosjektet til `prosjekter` med `usynket = ja` og en ny `lagreId` (tilfeldig id) i én IndexedDB-transaksjon. Det overlever at nettleseren lukkes eller maskinen slås av.
- **Synk starter** når nettet kommer tilbake, ved oppstart, hvert minutt så lenge noe er usynket, og med knappen «Synk nå». Ett prosjekt om gangen, aldri to sendinger for samme prosjekt samtidig.
- **Sendingen** er en betinget oppdatering: «sett `data` der id = X **og** revisjonen fortsatt er `baseRev`». Databasen øker revisjonen i samme operasjon og lagrer `lagreId` på raden. Tre utfall:
  - Én rad oppdatert: ferdig. `usynket = nei`, `baseRev` = ny revisjon, «Synket kl. 14:32».
  - Ingen rad, men radens `lagreId` er min: forrige forsøk kom fram, bare svaret gikk tapt. Ferdig, ingen dobbeltlagring.
  - Ingen rad, og `lagreId` er en annens: konflikt (4.5).
- Feiler sendingen av andre grunner (nett, utløpt økt), står prosjektet som usynket og prøves igjen. Avviser serveren den (tilgang, lås), vises grunnen.
- Rekkefølge: innenfor ett prosjekt finnes bare siste tilstand, så rekkefølgen kan ikke bli feil. Mellom prosjekter spiller den ingen rolle.
- **Den vanlige lagringen med nett får samme betingede oppdatering** (steg 2). Da finnes det bare én lagringsvei, og «siste skriver vinner» er borte også for dem som aldri bruker offline.
- Eier og bedrift sendes ikke ved synk av et eksisterende prosjekt. Kopien husker bedriften prosjektet tilhørte da det ble tatt med.

**Merking**

| Hvor | Tekst |
|---|---|
| Prosjektlista, rad | «På denne maskinen» (tatt med), «Ikke synket» (gul), «Synket kl. 14:32», «To versjoner – velg» (rød) |
| Prosjektlista, handling | «Ta med offline» / «Fjern fra denne maskinen» |
| Lagre-indikatoren | «Lagret på denne maskinen 14:32 – ikke synket» / «Synket 14:32» |
| Linje øverst uten nett | «Uten nett. Endringene lagres på denne maskinen og sendes når nettet er tilbake.» |

### 4.5 Konflikter

- **Oppdages** med et revisjonsnummer på prosjektraden (`data_rev`), som en trigger øker hver gang `data` skrives. Ikke `updated_at` (se funn 2 og 3). Triggeren lagrer også hvem som lagret (`data_saved_by`, `data_saved_by_name`) og når, så meldingen kan si «Fredrik».
- **Det første som skjer** ved en konflikt, før brukeren blir spurt: min lokale versjon lastes opp til `project_versions` med type `offline` og etikett «Kenneths versjon fra offline, 04.12.2026 14:32». Fra da av ligger begge versjonene på serveren, og ingenting avhenger av denne PC-en.
- **Valget:**

  > **Fredrik har også endret dette prosjektet**
  > Du tok det med offline tirsdag 14:02. Fredrik lagret sist tirsdag 16:40.
  > Din versjon: lagret på denne maskinen onsdag 09:15 · 12 rom · 3 med kabel
  > Fredriks versjon: 11 rom · 2 med kabel
  > [Bruk min versjon] [Bruk Fredriks versjon] [Se på dem først] [Avgjør senere]

  - «Bruk min versjon»: serverens versjon legges i `project_versions` (type `konflikt`, etikett «Fredriks versjon, erstattet av Kenneth 04.12.2026»), deretter skrives min versjon med betinget oppdatering mot revisjonen jeg nettopp så. Har noen lagret igjen i mellomtiden, kommer dialogen på nytt.
  - «Bruk Fredriks versjon»: den lokale kopien byttes med serverens. Min ligger alt i historikken.
  - «Se på dem først»: åpner hver versjon skrivebeskyttet.
  - «Avgjør senere»: prosjektet står merket «To versjoner – velg». Jeg kan fortsatt arbeide lokalt, men ingenting sendes før valget er tatt.
- Versjonshistorikken får tekst for de to nye typene, og de ryddes ikke bort av 50-grensen (den gjelder bare typen autosave).
- Versjoner flettes ikke sammen. Valget gjelder hele prosjektet.
- Den som fikk sin versjon erstattet, får beskjed neste gang prosjektet åpnes: «Kenneth valgte sin versjon 04.12. Din ligger i versjonshistorikken.» (spørsmål 7).

### 4.6 Prosjektlåsen

Låsen sover etter 3 minutter uten hjerteslag. En bruker uten nett har altså ingen lås, og andre kan åpne og endre prosjektet. Forslag til regel:

1. **«Ta med offline» tar ingen lås.** En lås som varer i dager, sperrer kollegene, og en PC som blir stjålet eller ødelagt ville sperret prosjektet for alltid.
2. **I stedet et synlig merke.** Raden får «Tatt med offline av Kenneth 03.12.». Den som åpner prosjektet på nett, ser: «Kenneth har tatt dette prosjektet med offline. Endrer du det nå, må Kenneth velge mellom versjonene når han er tilbake på nett.» med valgene «Åpne likevel» og «Åpne skrivebeskyttet». Merket fjernes når prosjektet tas av maskinen.
3. **Når nettet kommer tilbake mens prosjektet er åpent,** tar appen låsen på vanlig måte før den synker. Har en annen en våken lås, synkes det ikke; min versjon lastes opp til historikken med en gang, og appen sier «Fredrik arbeider i prosjektet nå. Endringene dine er lagret som egen versjon og sendes når han er ferdig.»
4. **Synk i bakgrunnen** (prosjektet er ikke åpent) tar ikke lås. Triggeren fra 060 avviser skrivingen hvis en annen har en våken lås. Det behandles som punkt 3.
5. Reglene i 060 for arbeid med nett er uendret. Låsen er fortsatt fail-open.

### 4.7 Nye prosjekter uten nett

- Klienten lager prosjektets id selv (`crypto.randomUUID()`), og bruker den som `id` ved INSERT. Det er ingen midlertidig id som må byttes etterpå, og en INSERT som sendes to ganger gir «finnes fra før» i stedet for to prosjekter.
- Prosjektnummeret settes av databasen ved første synk, som i dag. Fram til da viser lista «Nytt – ikke synket» i nummerfeltet, og PDF-forsiden er uten prosjektnummer (med en linje i eksportdialogen som sier hvorfor).
- Bedrift = aktiv bedrift da prosjektet ble laget, eier = brukeren selv. Det er det regelen fra 255 krever. Er brukeren ikke lenger medlem ved synk, avviser serveren, og prosjektet blir liggende lokalt med tilbud om å lagre som fil.
- «Dupliser» uten nett er det samme som nytt prosjekt.
- Må prøves mot databasen i steg 5: at tabellen tar imot en id fra klienten (antatt, ikke målt).

### 4.8 Funksjoner som krever nett

Uten nett blir knappen grå, med forklaring når man holder over eller trykker: «Krever internett». Én felles sjekk (`_krevNett`-mønster) i stedet for en egen løsning per knapp.

| Funksjon | Hva den trenger | Uten nett |
|---|---|---|
| Innlogging, registrering, glemt passord, invitasjon | Supabase Auth | Bare for den som alt er innlogget på maskinen (4.2) |
| Prosjektlista for hele bedriften | Supabase | Viser bare prosjektene som er tatt med |
| Åpne et prosjekt som ikke er tatt med | Supabase | Grå |
| Versjonshistorikk, gjenopprett versjon | `project_versions` | Grå |
| Papirkurv, slett, gjenopprett | Supabase | Grå |
| Salgs- og leveransestatus, «Vi fikk jobben», Visma tilbuds-/ordrenr. | egne kolonner | Grå |
| Bytt kunde, kundekort, kontakter, ERP-register | Supabase | Kundelista vises (lagret kopi), kan ikke endres |
| Adressesøk | Geonorge | Fritekst virker, forslag gjør det ikke |
| Kart: finn bygg, kartbakgrunn, terrengfall, takmodell | karttjenesten + Kartverket | Grå. Kartfliser i et prosjekt som alt har kart, tegnes ikke (blankt felt med tekst) |
| Vær og snølast fra postnummer | `weather_by_postcode` | «Fyll inn manuelt» (finnes i dag) |
| Import og tolking av plantegning (PDF-vektor, DXF, DWG) | tolkemotoren | Grå |
| PDF eller bilde som plantegning | bare pdf.js | **Virker** |
| Kundelenke, kundeforslag, gjennomgang av svar | Supabase + e-post | Grå |
| Presentasjonslenke (lage) | Supabase | Grå. Presentasjon på egen skjerm virker |
| Del med elektriker, kundesøknader, kundemoduler | Supabase | Grå |
| Dokumentasjon/garantibevis, Garantiportal, reklamasjoner | Supabase + fillager | Grå |
| Tilbakemelding | Supabase | Grå |
| Administrasjon, medlemmer, logo, romtype-standarder | Supabase | Grå |
| 3D-visning av tak | three (lagret) | **Virker** |
| PDF-eksport | jspdf (lagret) | **Virker.** Uten kart i bildet; status settes ikke til «Tilbud sendt» før synk |
| Excel, Visma-lim, GBAO10-fil, lagre som fil | lokalt | **Virker** |
| Tegning, automatisk utlegg, trapp, tak, tilbehør, beregninger | lokalt (clipper lagret) | **Virker** |

Sider som aldri får offline: `?kunde=`, `?present=`, innebygd visning i montørappen og `admin.html`.

### 4.9 Serverendringer

Bare tillegg. Ingen RLS-regel løsnes; alle nye skrivinger går gjennom dagens regler.

| Steg | Endring | Hvorfor |
|---|---|---|
| 2 | `romtegner_projects`: `data_rev bigint not null default 0`, `data_saved_by uuid`, `data_saved_by_name text`, `data_saved_at timestamptz`, `data_save_id text` | Oppdage konflikt, vite hvem, unngå dobbeltlagring |
| 2 | Trigger `before update of data`: øker `data_rev`, fyller de fire andre | Klienten kan ikke glemme det, og gammel kode får det med |
| 2 | Samme trigger: avviser skriving der nytt `data._format` er lavere enn det gamle (`FORMAT_FOR_GAMMELT`) | Gammel kode kan ikke skrive over nyere data |
| 4 | Ny tabell `project_offline_marks` (prosjekt, bruker, navn, tidspunkt, maskinnavn). Lesing: de som kan lese prosjektet. Skriving og sletting: bare egne rader | Merket «Tatt med offline av …» |
| 4 | Ingen skjemaendring i `project_versions`; to nye verdier i `version_type` (`offline`, `konflikt`) | Kolonnen er fri tekst. Må bekreftes at det ikke finnes en CHECK i databasen |
| 5 | Ingen. Klient-id ved INSERT må prøves | |

- Triggeren må gå sammen med låsetriggeren fra 060 (begge er `before update of data`; rekkefølgen følger navnet). Den nye skal bare endre NEW-raden og kaste ved formatfeil.
- Alt er fail-open i klienten, som låsen i 060: mangler kolonnen `data_rev`, lagrer appen som i dag og offline-redigering er slått av (steg 3 krever steg 2).
- Edge Functions: ingen nye.
- Montørappen leser og skriver de samme prosjektene. Triggeren gjør at dens lagringer også øker revisjonen uten at appen endres. Om appen sender `data` på en måte som kolliderer, er ikke sjekket (mappa er utenfor rekkevidde).

### 4.10 Testing

**Automatisk**

- Repoet har ikke Playwright, men en egen CDP-klient (`docs/198/probe/cdp.mjs`) mot Chrome på port 9333, og samme protokoll har det Playwright bruker: `Network.emulateNetworkConditions` med `offline: true`. Service workeren har sitt eget mål og må settes offline for seg; det enkleste og sikreste er i tillegg å stoppe dev-tjeneren under testen. Klienten utvides med `offline(på/av)`.
- Nye regresjonstester i `index.html` etter dagens mønster (`_offlineRegressionTest…`), med en liksom-server i minnet i stedet for `_db`, slik andre tester alt bytter ut `_db`:
  - lagring uten nett havner i `prosjekter`, overlever ny sidelasting, og sendes én gang når nettet er tilbake;
  - tapt svar gir ikke dobbeltlagring (`lagreId`);
  - endret revisjon gir konflikt, min versjon ligger i versjonslageret før dialogen vises, og begge valg ender riktig;
  - nytt prosjekt uten nett får samme id før og etter synk, og nummer etter synk;
  - gammelt format åpnes skrivebeskyttet;
  - nøkkellista i `_buildSaveData` mot `DATA_FORMAT`.
- Ende-til-ende i nettleseren (skript i `docs/<nr>/probe/`): last appen, ta med et prosjekt, slå av nettet, last på nytt (appen skal starte fra kopien), endre, lukk fanen, åpne igjen, slå på nettet, kontroller raden i databasen.
- `_pwaRegressionTest` krever i dag at `sw.js` ikke bruker cache. Den må skrives om med vilje i steg 1: «cacher bare når offline er slått på, og aldri Supabase».
- SQL-filene får samme form som 255 og 260: viser før og etter, og en test som alltid rulles tilbake.

**For hånd på en PC (Windows, Edge eller Chrome, installert app)**

1. Åpne appen med nett, ta med to prosjekter (ett med plantegning). Lukk appen.
2. Slå på flymodus. Start appen fra Start-menyen. Den skal åpne, vise de to prosjektene og «Uten nett».
3. Endre ett prosjekt, lukk appen midt i, start igjen: endringen er der, raden sier «Ikke synket».
4. Slå av flymodus: innen et minutt «Synket kl. …». Åpne prosjektet i en annen nettleser og se endringen.
5. Konflikt: flymodus på PC A, endre. På PC B (med nett) endre samme prosjekt. Flymodus av på A: dialogen kommer, begge valg prøves på hvert sitt prosjekt, og den andre versjonen finnes i historikken.
6. Lag et nytt prosjekt i flymodus, lag PDF, slå på nettet: prosjektet får nummer og ligger i lista hos en kollega.
7. Ny versjon: legg ut en endring mens PC-en er i flymodus, slå på nettet: «Ny versjon er klar».
8. Det samme én gang på Mac (Chrome og Safari).

DevTools → Network → «Offline» kan brukes i stedet for flymodus under utvikling, men flymodus er den ekte prøven (også service workeren mister nettet).

### 4.11 Risiko

Rangert etter hvor ille det er.

| # | Hva kan gå galt | Hvor ille | Sikring |
|---|---|---|---|
| 1 | Endringer går tapt uten at noen merker det (min versjon skriver over Fredriks, eller omvendt) | Verst | Betinget oppdatering mot `data_rev` i databasen. Ved konflikt lastes min versjon opp som egen versjon før noe annet skjer. Ingen kodevei skriver `data` uten revisjonen |
| 2 | Gammel lagret kode skriver over data fra nyere kode | Verst | `data._format` sjekkes i appen (skrivebeskyttet) og i databasen (avvist). Nett først, så kopien byttes ved hver oppstart med nett |
| 3 | Brukerne får gårsdagens versjon selv med nett | Alvorlig, treffer alle | Nett først for `index.html`. Kopien brukes bare når hentingen feiler. Kopien lages bare der offline er slått på. `ETag`-sjekk og «Ny versjon er klar». Ende-til-ende-test som legger ut ny fil og ser at den vises |
| 4 | PC-en ødelegges eller mistes med usynkede endringer | Alvorlig for den det gjelder | Kan ikke fjernes, bare kortes ned: synk straks nettet er der, tydelig «Ikke synket», 14-dagersgrensen, varsel når noe har vært usynket i mer enn et døgn |
| 5 | Nettleseren rydder bort lokale data (full disk, «slett nettleserdata») | Alvorlig | Varig lagring (`persist()`). Panel som viser hva som er usynket. Usynket arbeid kan lagres som fil |
| 6 | Utlogget midt i jobben (økta kan ikke fornyes) | Middels | Offline-identiteten slipper brukeren inn uten gyldig tilgangsnøkkel. Lagring lokalt krever ikke økt. Synk venter på ny innlogging og mister ingenting |
| 7 | Lagringsplassen er full | Middels | Målt: store prosjekter er 3–7 MB mot en kvote i GB. Skrivefeil i IndexedDB gir en tydelig feil, aldri grønn «Lagret». Den forrige kopien beholdes til den nye er skrevet |
| 8 | Dobbeltlagring eller to like prosjekter etter et tapt svar | Middels | `lagreId` på raden, klient-id ved INSERT |
| 9 | Tilgangen er fjernet mens maskinen var uten nett | Middels | Serveren avviser (RLS). Endringene ligger lokalt og kan lagres som fil. Ingen omvei rundt RLS |
| 10 | Feil klokke på PC-en | Lav | Ingen avgjørelse bygger på klientens klokke; revisjonen er et tall fra databasen. Klokka brukes bare i tekst («lagret 09:15») og i 14-dagersgrensen |
| 11 | Delt PC: neste bruker ser den forriges prosjekter | Lav | Kopiene er merket med bruker-id; synkede kopier slettes ved utlogging |
| 12 | Service worker-feil låser brukere ute | Alvorlig hvis det skjer | Ny `sw.js` beholder `skipWaiting`. En nødbryter: finnes fila `/sw-av.txt` på serveren, avregistrerer workeren seg selv og sletter cachen. Bare maskiner med offline slått på er berørt |
| 13 | To faner eller to maskiner med samme bruker uten nett | Lav | Samme regel som for to brukere: revisjonen avgjør, begge versjoner beholdes |
| 14 | Konfliktversjonene fyller databasen | Lav | 3–7 MB per versjon for de største. Telles i panelet for superadmin; ryddes for hånd til vi ser omfanget |

---

## 5. Forslag til løp

Sju steg. Hvert steg kan tas i bruk og prøves alene. Nummerne er forslag; Cowork setter de endelige.

### Steg 1 – Appen starter uten nett og viser prosjektene som er tatt med
- **Gjør:** bibliotekene og skriftene inn i `vendor/` (supabase-js låst). Ny `sw.js` med nett først og lagret kopi. «Ny versjon er klar». Katalog, bruker og bedrift lagres lokalt. «Ta med offline» / «Fjern fra denne maskinen» i prosjektlista. Uten nett: appen starter, lista viser prosjektene som er tatt med, og de åpnes **skrivebeskyttet**. Nettfunksjonene som er i veien, blir grå med «Krever internett».
- **Verdi alene:** se på tegninger, mål og materiallister og lage PDF ute hos kunde uten nett.
- **Filer:** `sw.js`, `index.html`, ny mappe `vendor/`, `vercel.json` (cache-regler for `vendor/`), `serve-varmeplan.js`, `personvern/index.html` (tre tjenester ut), `CLAUDE.md`.
- **SQL:** nei.
- **Test:** ny `_offlineRegressionTest`, omskrevet `_pwaRegressionTest`, ende-til-ende med nettet av, punkt 1, 2, 7 og 8 i håndsjekken. Måles her: hva supabase-js gjør uten nett.
- Kan deles i 1a (bibliotekene inn, ingen synlig endring) og 1b (resten) hvis prompten blir for stor.

### Steg 2 – Lagring som ikke kan skrive over andres arbeid
- **Gjør:** `data_rev` med trigger, formatnummeret, betinget oppdatering i `_saveToSupabase`, og retting av funn 1 og 2 (synk etter nettbrudd, gjenopprettingskopien som slettes). Ved endret revisjon i dag: lagringen stoppes, min versjon legges i historikken, og brukeren får en enkel melding.
- **Verdi alene:** dagens brukere er beskyttet også når låsen glipper, uavhengig av offline.
- **Filer:** `index.html`, ny `supabase-migration-…-data-rev.sql`.
- **SQL:** ja (kolonner og trigger, bare tillegg).
- **Test:** to faner mot samme prosjekt (målingen fra 060 gjentatt: nå skal B stoppes), SQL-fila med test som rulles tilbake, regresjonstest med liksom-server.

### Steg 3 – Arbeide uten nett og synke eksisterende prosjekter
- **Gjør:** prosjekter som er tatt med, kan redigeres uten nett. Lagring til `prosjekter`, synk når nettet er tilbake, merking i lista og i lagre-indikatoren, «Synk nå», linja øverst uten nett. Konflikt håndteres trygt, men enkelt: min versjon til historikken, raden merkes, ingenting skrives over.
- **Krever:** steg 1 og 2.
- **Filer:** `index.html`.
- **SQL:** nei.
- **Test:** punkt 3 og 4 i håndsjekken, automatisk: lukk-og-åpne, tapt svar, synk én gang.

### Steg 4 – Velg versjon, og «Tatt med offline av …»
- **Gjør:** dialogen i 4.5 med alle fire valg, tekster i versjonshistorikken, merket og varselet i 4.6, låsereglene ved synk.
- **Filer:** `index.html`, ny `supabase-migration-…-offline-merke.sql`, rad i `_DIALOG_TEST_216`.
- **SQL:** ja (én ny tabell med RLS).
- **Test:** punkt 5 i håndsjekken med to maskiner, automatisk for begge valg og «kommer på nytt hvis noen lagrer igjen».

### Steg 5 – Nye prosjekter uten nett
- **Gjør:** nytt prosjekt og «Dupliser» uten nett, klient-id, nummer ved første synk, PDF uten nummer.
- **Filer:** `index.html`.
- **SQL:** nei (men INSERT med egen id prøves mot databasen).
- **Test:** punkt 6 i håndsjekken, automatisk: samme id før og etter, INSERT sendt to ganger gir ett prosjekt.

### Steg 6 – Orden rundt: grå knapper, panel, tidsgrense, utlogging
- **Gjør:** alle funksjonene i 4.8 gjennomgått og merket, panelet «På denne maskinen» (prosjekter, plass, usynket), 14-dagersgrensen med varsel, utlogging med usynkede endringer, varig lagring, rydding ved brukerbytte.
- **Filer:** `index.html`, rad i `_SHORTCUTS` hvis panelet får hurtigtast.
- **SQL:** nei.
- **Test:** gjennomgang av tabellen i 4.8 med nettet av, automatisk for tidsgrense og utlogging.

### Steg 7 – Herding og gjennomgang
- **Gjør:** nødbryteren for `sw.js`, hele offline-suiten samlet, Mac (Chrome og Safari), `TIL-KENNETH.md` med håndsjekken, og en logg over alt som ble utsatt. Valgfritt: kartfliser for prosjekter med kartbakgrunn (1 av 438 i dag).
- **Filer:** `sw.js`, `index.html`, `docs/`.
- **SQL:** nei.
- **Test:** hele suiten mot HEAD, hele håndsjekken.

**Rekkefølgen kan ikke byttes** for 1 → 3 og 2 → 3. Steg 2 kan gjøres før steg 1, og bør det hvis funnene skal rettes raskt. Steg 4 og 5 kan bytte plass.
