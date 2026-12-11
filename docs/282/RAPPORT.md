# 282 – Lukk åpne databaseregler: produktene og den gamle tabellen `projects`

11.12.2026 · `main` · ikke pushet · **SQL ikke kjørt** · arbeidskopien var ren ved start.

## STEG 0 – hvem skriver til produktene i dag?

| Sted | Hva | Hvem får det til | Regel som slipper det gjennom i dag |
|---|---|---|---|
| `index.html:105025` `confirmExcelImport` | Excel-import (upsert) | Superadmin (Systemadmin → Produktimport). Eier/admin i en **leverandør**-bedrift (Administrer → Produktimport, linje 108862). Og alle som trykker Ctrl/Cmd+Shift+M, som viser en skjult importknapp | «Service insert/update products» (åpen for alle) |
| `index.html:108692` `_admAddProduct` | «Legg til produkt» (upsert) | Samme meny: superadmin, og eier/admin i en leverandør-bedrift | Samme |
| `admin.html:277` | bare lesing (leverandørnavn) | – | – |
| `scripts/`, `supabase/functions/` (8 stk.) | rører ikke produktene | – | – |
| Montørappen (`src/db/repo.ts:643`) | bare lesing. Utboksen skriver til prosjekter, status og garantibevis, aldri til produkter | – | – |

Ingen kode sletter produkter. Ingenting i repoene trenger «Service»-reglene: navnet tyder på at de var ment for
servernøkkelen (`service_role`), men den går forbi reglene uansett.

**Ja, leverandøren trenger en egen regel.** Menyen «Produktimport» finnes for eier/admin i en leverandør-bedrift
uten at de er superadmin. Uten ny regel ville den slutte å virke for Cenika.

**Tabellen `projects`:** ikke brukt i web, `admin.html`, Edge Functions, skript, `.sql`-filer eller montørappen. (Appen har
en lokal SQLite-tabell med samme navn på telefonen; den har ikke noe med databasen å gjøre.) Derfor fjernes
alle fire reglene. Det kan ikke ses herfra om et annet program bruker tabellen; 0 rader tyder på nei.

Utenfor det jeg får søke i: andre mapper i `~/Code` enn web og montørappen. Importerer du produkter med et eget
skript som bruker anon-nøkkelen, slutter det å virke (bruk servernøkkelen).

## Hva som er laget

`supabase-migration-282-lukk-aapne-regler.sql`. Ingen kode er endret, så suiten er ikke kjørt.

- **Produkter:** de tre «Service»-reglene fjernes. Ny regel: eier/admin i en leverandør-bedrift kan legge til og endre
  produkter der `supplier` er deres egen leverandør (samme kobling som lesereglene). Ikke slette. Superadmin som før.
  Lesing er ikke endret.
- **`projects`:** RLS på, ingen regler. Ingen kommer til fra appen, heller ikke superadmin. Tabellen står.

## ⚠ Ikke prøvd

**Fila er ikke kjørt noe sted, bare lest gjennom.** En lokal, tom Postgres krevde godkjenning jeg ikke hadde. Gir den
rød feil i SQL Editor, send meg feilen. Supabase kjører normalt hele fila som én transaksjon, så da er ingenting endret.

## Slik kjører du den

1. I Terminal:
   ```
   pbcopy < ~/Code/varmeplan-web/supabase-migration-282-lukk-aapne-regler.sql
   ```
2. Supabase → SQL Editor → ny spørring → lim inn → **Run**. Spør Supabase om en «destructive operation», er det fordi
   fila fjerner regler. Bekreft.
3. **Ta vare på resultatet (Export → CSV) første gang.** TILBAKE-radene er det eneste stedet definisjonen av de tre
   `projects_*_company`-reglene finnes etterpå.

## Hva du skal se etter

- **Øverste rad, OPPSUMMERING:** «ALT I ORDEN», eller «SE PAA RADENE UNDER».
- **TEST:** skal begynne med OK. **FEIL** = send meg raden. «KUNNE IKKE PROVES» er ikke en feil i reglene; på
  `projects` er det ventet hvis tabellen har påkrevde felt.
- **ADVARSEL** kan komme uten at 282 har feilet:
  - «Lukkes av 255» → kjør 255 (og 260) etterpå.
  - `organizations` eller `organization_members` → **send meg raden.** Web lar en bedriftsadmin lagre egne
    bedriftsinnstillinger, men en regel som tillater det, finnes ikke i repoet. Er den laget for hånd og for vid, kan en
    admin gjøre bedriften sin til leverandør og dermed endre Cenikas produkter.
- **ETTER:** `projects / RLS` = «paa, 0 regler».

Etterpå: logg inn som en leverandør-admin som ikke er superadmin, og prøv Administrer → Produktimport med ett produkt.
Virker noe ikke, ligger tilbakerullingen øverst i fila.

## Spørsmål

1. **Excel-import fra leverandør uten kolonnen «Leverandør»** blir nå avvist («row-level security»), fordi regelen må
   vite hvem produktet tilhører. Teksten må være lik leverandørnavnet på bedriften. Gjelder ikke superadmin. Skal web
   fylle den inn selv? Jeg har ikke gjort det.
2. **Funn, ikke rettet:** Excel-importen setter `category_id: 1` (folie) på alle rader (`index.html:104986`).
   Importeres kabler eller matter på nytt, flyttes de til folie. Skal det rettes?
