# 252 — Edge Function `slett-konto`

03.12.2026 · `main` · ikke pushet · **migrasjon ikke kjørt** · **funksjon ikke deployet**

## Kort sagt

- Ny Edge Function **`supabase/functions/slett-konto/`**. Brukeren sletter sin egen konto.
- Ny migrasjon **`supabase-migration-252-slett-konto.sql`**. Må kjøres **før** funksjonen deployes.
  Uten den stopper databasen slettingen for alle som har laget et prosjekt eller et garantibevis.
- Logikken er en ren funksjon med 19 tester, alle grønne.
- `index.html` og `admin.html` er ikke rørt. «Slett konto» i web er ikke bygget (valgfritt i prompten).
- Suiten: 113 tester, alle like med 251 (samme åtte røde uten innlogging, ingen nye).
- Migrasjonen er **ikke prøvd mot en database**. Se «Ikke prøvd».

## STEG 0 — tabeller som peker på brukeren

Målt i alle `.sql`-filer i web og i `~/Code/varmeplan-app/docs/supabase-schema/` (appens kopier
sier det samme som web sine). **Dette er filene, ikke databasen.** Hva som faktisk står i Supabase
kan ikke ses herfra.

### Med fremmednøkkel til `auth.users`

| Tabell.kolonne | I dag | Ved sletting av bruker i dag | Etter 252 |
|---|---|---|---|
| `profiles.id` | cascade | Profilen slettes | Uendret (skal slettes) |
| `organization_members.user_id` | cascade | Medlemskapet slettes | Uendret (skal slettes) |
| `room_type_defaults.user_id` | cascade | Brukerens egne W/m²-valg slettes | Uendret (personlig innstilling) |
| `romtegner_projects.user_id` | ingenting (no action) | **Stopper slettingen** | **set null** |
| `warranty_certificates.created_by` | ingenting | **Stopper slettingen** | **set null** |
| `claims.created_by` | ingenting | **Stopper slettingen** | **set null** |
| `claims.approved_by` | ingenting | **Stopper slettingen** | **set null** |
| `feedback.user_id` | ingenting | **Stopper slettingen** | **set null** |
| `org_invitations.invited_by` | ingenting | **Stopper slettingen** | **set null** |
| `profiles.approved_by` | ingenting | **Stopper slettingen** av den som har godkjent andre | **set null** |

Ingen tabell peker på `profiles` med fremmednøkkel.

### Uten fremmednøkkel (bare en uuid)

Ingenting skjer ved sletting. Id-en blir stående og peker på en bruker som ikke finnes.
Urørt i 252.

`kundelenker.created_by`, `project_shares.created_by`, `project_org_status.updated_by`,
`organization_supplier_access.granted_by`, `organizations.created_by_user`,
`organizations.customer_request_decided_by`, `romtegner_projects.locked_by`
(med `locked_by_name`, som er et navn — funksjonen tømmer låsen).

### Uten kobling til brukeren

`certificate_products`, `measurements`, `certificate_photos`, `claim_events`, `claim_photos`,
`project_versions`, `customers`, `contacts`, `erp_customers`. De henger på bevis, sak, prosjekt
eller bedrift, ikke på brukeren. Bilder, signatur og PDF ligger i fillageret `documentation`
under `<bedrift>/<bevis>/`, ikke under brukeren.

### Svar på spørsmålene i prompten

- **Hva ville slettet data som skal bli hos bedriften?** Ingenting, etter filene. De eneste
  `cascade` er profil, medlemskap og personlige W/m²-valg.
- **Hva ville stoppet slettingen?** De sju koblingene merket over. I praksis: **nesten alle**.
  En montør som har laget ett prosjekt eller ett garantibevis kan ikke slettes før migrasjonen
  er kjørt.
- **Ukjent:** eldre Supabase-prosjekter hadde en fremmednøkkel fra `storage.objects.owner` til
  `auth.users` (etter hukommelsen, ikke sjekket). Finnes den i databasen, stopper den sletting av
  alle som har lastet opp et bilde. Kontrollspørringen nederst i migrasjonen viser det.

## Endret

### 1. Migrasjon `supabase-migration-252-slett-konto.sql`

- Går gjennom **alle** fremmednøkler i skjemaet `public` som peker på `auth.users` eller
  `profiles` — også slike som ikke står i noen fil.
- `no action` / `restrict` → `set null`.
- `cascade` på en tabell bedriften skal beholde (prosjekt, bevis, sak, kunde …) → `set null`.
- De tre som skal være `cascade` (tabellen over) røres ikke.
- Annen `cascade`: røres ikke, bare meldt.
- Kolonne som er `NOT NULL`: kan ikke bli `set null`. Røres ikke, meldt som advarsel.
- Sletter ingen rader. Kan kjøres flere ganger (andre gang endrer den ingenting).
- Nederst: en kontrollspørring som lister alle koblinger til brukeren, også utenfor `public`.
  **Forventet: ingen rad med «STOPPER sletting».**

### 2. Edge Function `slett-konto`

Tre filer i `supabase/functions/slett-konto/`:

| Fil | Hva |
|---|---|
| `logikk.ts` | Reglene. Ren funksjon, ingen Supabase. |
| `index.ts` | Koblingen til Supabase (service-role), CORS, svar. |
| `logikk.test.mjs` | 19 tester med falske data. |

**Kall:** `POST`, `Authorization: Bearer <brukerens JWT>`. Ingen body. Funksjonen tar aldri imot
en bruker-id. Den sletter den JWT-en tilhører.

**Svar:**

| Status | Svar | Når |
|---|---|---|
| 200 | `{ "ok": true }` | Kontoen er slettet |
| 401 | `{ "ok": false, "melding": "Du må være logget inn for å slette kontoen." }` | Ingen eller ugyldig JWT |
| 403 | `{ "ok": false, "melding": "Denne kontoen kan ikke slettes her. Skriv til post@varmeplan.no." }` | Superadmin |
| 409 | `{ "ok": false, "melding": "Du er eneste administrator i <bedrift>. Gi en annen administratorrollen først, eller skriv til post@varmeplan.no." }` | Eneste administrator, og bedriften har andre medlemmer |
| 500 | `{ "ok": false, "melding": "Kontoen kunne ikke slettes. Prøv igjen senere, eller skriv til post@varmeplan.no." }` | Databasen eller Auth sa nei. **Ingenting er endret.** |

`melding` er alltid norsk og kan vises rett til brukeren.

**Til 253 (appen):** `supabase.functions.invoke('slett-konto')` gir `error` ved 4xx/5xx. Meldingen
leses da med `await error.context.json()` → `.melding`. Ved 200 ligger `{ ok: true }` i `data`.

**Regler:**

- «Administrator» = rollen `owner` eller `admin`.
- Eneste administrator **alene** i bedriften: kontoen slettes. Bedriften og alt den eier blir stående.
- Bruker i flere bedrifter: én sperre er nok til å stoppe.
- Prosjektlåsen brukeren holder, slippes (`locked_by_name` er et navn).
- Loggen får bare faste ord, statuskode og feilkode. Aldri e-post, navn eller bruker-id.

### Avvik fra prompten: rekkefølgen

Prompten sier «fjern medlemskap og profil, slett så brukeren i Auth». Funksjonen gjør det
**motsatt**: Auth først.

Grunn: stopper databasen slettingen i Auth (migrasjonen er ikke kjørt, eller en kobling vi ikke
kjenner), ville brukeren med promptens rekkefølge stått igjen med innlogging, men uten profil og
bedrift. Med Auth først er enten alt slettet eller ingenting endret. Databasen fjerner profil og
medlemskap i samme transaksjon (`cascade`). Funksjonen fjerner dem likevel en gang til etterpå,
i tilfelle `cascade` ikke står i databasen. Sluttresultatet er det samme som i prompten.

### 3. Ikke bygget

«Slett konto» under profilen i web. Det krever en ny dialog med bekreftelse, rad i
`_DIALOG_TEST_216` og egen test. Det er ikke «enkelt», så det er latt være. Spørsmål 38.

## Testet

| Hva | Før | Etter |
|---|---|---|
| `node --test supabase/functions/slett-konto/logikk.test.mjs` | finnes ikke | **19/19** |
| Suiten i `index.html` (113 tester, 5279 deltester) | 105 grønne, 8 røde | 105 grønne, 8 røde, alle 113 like |
| `grep -rn "service_role" index.html admin.html` | 0 | **0** |
| Ikke-ASCII tegn i migrasjonen | – | 0 |

Testene dekker: ikke innlogget (uten JWT, ugyldig JWT, alt slettet bruker), vanlig medlem,
eneste administrator med og uten andre medlemmer, to administratorer, eier teller som
administrator, flere bedrifter, bedrift uten navn, bruker uten bedrift, superadmin, Auth sier nei
(ingenting endret), medlemskap kan ikke leses (ingenting slettet), rydding feiler etter sletting
(fortsatt `ok`), bevis og prosjekter står urørt, og at verken svar eller logg inneholder e-post
eller navn.

De åtte røde er de samme som i 251 (uten innlogging): `_prosjektlaasRegressionTest`,
`_kundeforslagRegressionTest`, fem `_geo…`-tester og `_takRegressionTest216`.

## Ikke prøvd

- **Migrasjonen er ikke kjørt mot noen database.** Den er lest gjennom, ikke kjørt. Sjekken om
  en lokal Postgres fantes (`pg_isready`) krevde godkjenning, og jeg har ikke gått rundt det.
- **Funksjonen er ikke kjørt i Deno.** `deno` finnes ikke på maskinen. `logikk.ts` er kjørt i
  Node. `index.ts` (koblingen til Supabase) er ikke kjørt.
- **Ingen ekte bruker er slettet.**

## Deploy (Kenneth, etter løpet)

1. Kjør `supabase-migration-252-slett-konto.sql` i Supabase SQL Editor. Les kontrollspørringen
   nederst: ingen rad skal si «STOPPER sletting».
2. `supabase functions deploy slett-konto`
3. Ingen egne secrets.
4. Prøv med en **testbruker**: lag et prosjekt og et garantibevis, slett kontoen, og se at
   prosjektet og beviset fortsatt ligger hos bedriften.

## Spørsmål

Står i løpets `SPØRSMÅL.md`, nr. 33–39.
