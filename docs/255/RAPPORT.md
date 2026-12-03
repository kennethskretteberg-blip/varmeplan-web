# 255 — Stram inn: nye prosjekter og fillageret `documentation`

03.12.2026 · løp 246 (montørappen klar for App Store) · `main`, ikke pushet · **SQL ikke kjørt**

## Kort

- Ny migrasjon `supabase-migration-255-stram-inn.sql`. Den bytter tre regler og rører ingen data.
- **Ingen klientkode er endret.** Web og app sender allerede egen bedrift og egen bruker, og filstiene
  starter allerede med bedriftens id.
- **Migrasjonen er ikke prøvd mot en database.** Den er lest gjennom for hånd. Et forsøk på å starte en
  lokal Postgres for å prøve den (`initdb`) krevde godkjenning og ble ikke gjort.

## Policy før og etter, i klartekst

### Nytt prosjekt (`romtegner_projects`, INSERT)

| | Regel |
|---|---|
| Før | «Autentiserte kan opprette prosjekter»: alle som er innlogget, i hvilken som helst bedrift, med hvilken som helst `user_id`. |
| Etter | «Medlem oppretter prosjekt i egen bedrift»: bare når `org_id` er en bedrift brukeren er medlem av, **og** `user_id` er brukeren selv. |
| Uendret | «Superadmin full tilgang prosjekter» (gjelder også nye prosjekter). Lesing, oppdatering og sletting. |

Følge: et prosjekt **uten bedrift** (`org_id` tom) kan ikke lenger lages av andre enn superadmin (spørsmål 50).

### Fillageret `documentation` (`storage.objects`)

| | Regel |
|---|---|
| Før | «Authenticated write documentation» (INSERT) og «Authenticated update documentation» (UPDATE): alle som er innlogget, hvor som helst i bøtta. |
| Etter | «documentation skriv egen bedrift» (INSERT) og «documentation oppdater egen bedrift» (UPDATE, både hvilke filer og hva de kan bli til): bare i `<egen bedrifts id>/…`, og i `claims/<sak-id>/…` når brukeren har tilgang til saken. Superadmin: alt. |
| Uendret | Lesing («Authenticated read documentation», alle innloggede). Ingen regel for sletting, som før. Bøtta `branding`. |

Medlemskap avgjøres av `public.user_org_ids()` (fra `supabase-migration-org-member-visibility.sql`).
Funksjonen står ordrett i 255-fila også, så fila virker selv om den migrasjonen ikke er kjørt.

## STEG 0 — målt

**Policyer.** Live-settet på `romtegner_projects` er det Kenneth limte inn 02.11.2026
(`lop-168-demo-cenika/STATUS-MALING.md`), pluss OR-grenen for delte prosjekter på SELECT (046, hvis
kjørt). For `storage.objects` finnes bare filene (`supabase-migration-documentation.sql:233–243`); hva
som faktisk ligger i databasen er ukjent. Migrasjonen viser derfor før-bildet selv, og legger inn en
ADVARSEL-rad hvis en regel den ikke kjenner fortsatt åpner.

**Klientveier som er sjekket (alle virker med de nye reglene, lest i koden):**

| Vei | Sender | Hvor |
|---|---|---|
| Web: nytt prosjekt, hurtigprosjekt, første lagring | `user_id` = innlogget, `org_id` = aktiv bedrift (alltid en bedrift brukeren er medlem av, fra `_userMemberships`) | `_saveToSupabase`, `index.html:114965–115016` |
| Web: «Dupliser» (kopi) | samme to felt | `_duplicateProject`, `index.html:120412–120415` |
| Web: «Importer fra fil» | ingen egen innsetting; fila åpnes og lagres via `_saveToSupabase` | `_importProjectFromFile`, `index.html:120435` |
| Web: superadmin «Vis som …» | endrer ikke `_userOrg`; superadmin har egen regel uansett | `_viewAsOrg` |
| App: nytt prosjekt | `user_id` = økta, `org_id` = valgt bedrift; uten bedrift lages ingenting | `createProject`, `src/db/writeRepo.ts:159–199` |
| App: foto, signatur, PDF | `<org_id>/<bevis-id>/<fil>`, alltid montørens egen bedrift (også for delte prosjekter) | `storagePathFor`, `writeRepo.ts:839`; opplasting `syncEngine.ts:118` (`upsert: true`) |
| Web: garantibevis (foto, signatur, PDF) | `<org_id>/<bevis-id>/…` med aktiv bedrift | `_docGenerate`, `index.html:109809–109827` |
| Web: «Meld feil», foto av måling | `claims/<sak-id>/photo-maaling.jpg` (**ikke** bedriftens mappe) | `index.html:110413` |

Andre innsettinger i `romtegner_projects` finnes ikke (søkt på `.insert(` og `.upsert(` i `index.html`,
`admin.html` og appen). Kundelenke, presentasjon og deling setter ikke inn prosjekter.

**Avvik fra det prompten antok:**
- «Meld feil» legger bildet under `claims/`, ikke under bedriftens id. Regelen har derfor en egen gren
  for den stien. Den som melder kan være leverandøren (telefon), så stien kan ikke bare flyttes til
  «egen bedrift» (spørsmål 51).
- Appen bruker mappa `ukjent/` når medlemskapet ikke er lastet. Den nektes nå. Det endrer ikke noe i
  praksis: selve beviset med bedrift `ukjent` har aldri kunnet lagres.
- Opplasting med `upsert: true` trenger både INSERT- og UPDATE-regelen (og lesing). Begge er strammet likt.

## Testen nederst i fila

Finner en ekte bruker som er medlem av én bedrift og ikke av en annen, later som den er innlogget, og
prøver sju ting: prosjekt i egen bedrift (skal gå), i en annen bedrift, med en annens `user_id` og uten
bedrift (skal nektes), fil i egen mappe (skal gå), i en annens mappe og i `ukjent/` (skal nektes).

**Avvik:** testen står ikke i en bokstavelig `begin … rollback`. SQL Editor viser bare resultatet av
siste spørring, og en `rollback` til slutt ville fjernet svaret. Forsøkene ligger i stedet i en indre
blokk som alltid avsluttes med en feil med vilje; da ruller Postgres tilbake alt blokka gjorde.
Siste testrad teller at ingenting ligger igjen (skal være 0).

## Rekkefølge for Kenneth

1. **Se hvem som merker det (bare lesing):** de to spørringene under «Hvem merker endringen?» øverst i
   fila. Brukere uten bedrift kan ikke lage prosjekt etterpå.
2. **Kjør** hele `supabase-migration-255-stram-inn.sql` i Supabase SQL Editor.
3. **Les tabellen:** tre ETTER-rader med de nye navnene, ingen rad med ADVARSEL, alle TEST-rader
   begynner med OK, og siste rad er 0. Står det «KUNNE IKKE PROVES FRA SQL» på fil-radene, er det ikke
   en feil i reglene; da gjelder punkt 5.
4. **Web, som en vanlig bruker (ikke superadmin, superadmin slipper alltid gjennom):** nytt prosjekt
   og lagre; «Dupliser»; «Importer fra fil» og lagre. Lag et garantibevis med foto i Dokumentasjon.
5. **App:** nytt prosjekt med ett rom; «Dokumentér» med minst ett foto; se at synklinja blir grønn og
   at bildet vises i Garantiportalen. (Krever at dokumentasjonsmigrasjonene fra `TIL-KENNETH` er kjørt.)
6. **Feiler noe:** tilbakerullingsblokka øverst i fila setter de gamle reglene tilbake.

Fila er uavhengig av 252 og kan kjøres før eller etter.

## Tester

`index.html` og `admin.html` er ikke rørt, så suiten er ikke kjørt på nytt (113 tester, åtte røde uten
innlogging, som etter 252). App-repoet er ikke rørt.

## Funn, ikke rettet

- **Lesing i `documentation` er fortsatt åpen for alle innloggede** (prompten: lesing endres ikke).
  Stiene inneholder tilfeldige id-er, men «list» på en bedrifts mappe virker for alle. Bør strammes i
  en egen prompt (se også spørsmål 12).
- En bruker uten bedrift får i web den engelske feilen fra databasen når han lagrer et nytt prosjekt.
- Kommentaren over `createProject` i appen nevner det gamle policynavnet. Ikke rørt (ingen app-commit).
- OPPDATERING av prosjekter har ingen `with check`; Postgres bruker da lese-uttrykket, så et prosjekt
  kan ikke flyttes til en fremmed bedrift. Uendret.
