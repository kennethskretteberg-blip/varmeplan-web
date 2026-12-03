# 258 — `slett-konto` fjerner også invitasjoner til e-posten

Løp 257 (oppfølging av løp 246), spørsmål 36. Kenneth valgte 03.12.2026: slett invitasjonene.
`main`, ikke pushet. Ingen SQL. **Funksjonen er ikke deployet** (TIL-KENNETH steg 4).

## Målt først (steg 0)

- `org_invitations` har `id` (uuid) og `email` (text, ingen normalisering i tabellen).
- `slett-konto` bruker `service_role`, så ingen regel (policy) eller kolonne trengs. **Ingen migrasjon.**
  `kjor-sql-246.sh` og steg 3 i `TIL-KENNETH.md` er ikke endret.
- `hentBruker` ga bare id og superadmin. E-posten hentes nå fra samme Auth-svar (`u.email`),
  før brukeren slettes.

## Endret

- `supabase/functions/slett-konto/logikk.ts`: nytt ryddesteg «invitasjoner», sist i ryddingen
  (etter Auth, medlemskap, profil og låser). `normEpost` / `sammeEpost`: små bokstaver, uten
  mellomrom foran og bak. Lageret henter kandidater; logikken velger hvilke som er samme e-post,
  og sletter på id. Bruker uten e-post: det letes ikke. Feil → logglinja
  «rydding feilet: invitasjoner» (faste ord, ingen e-post), svaret er fortsatt `ok`.
- `supabase/functions/slett-konto/index.ts`: `hentInvitasjoner` (`ilike` med `%` rundt, så rader
  med store bokstaver eller mellomrom kommer med; `%`, `_` og `\` i e-posten er escapet) og
  `slettInvitasjoner` (`delete … in (id)`).
- `personvern/index.html` og utkastet i Cowork: «Ventende invitasjoner til e-postadressen din
  slettes samtidig.» under «Hvor lenge → Brukerkonto».
- `index.html`: én ny deltest E1 i `_personvernRegressionTest251` (setningen står på siden).

## Tester

| | Før | Etter |
|---|---|---|
| `node --test supabase/functions/slett-konto/logikk.test.mjs` | 19 av 19 | **28 av 28** (de 19 gamle urørt og grønne, 9 nye) |
| `_personvernRegressionTest251` | 26/26 | **27/27** |
| Hele web-suiten (`node docs/258/probe/kjor.mjs`) | 114 tester, 8 røde, 5374 deltester | 114 tester, **de samme 8 røde**, 5375 deltester |

De ni nye: samme e-post slettes (også `  Cato@ElFirma.NO ` og `CATO@ELFIRMA.NO`, uansett status);
andre e-poster røres ikke (heller ikke `xcato@…` og `cato@elfirma.no.example`); e-post i Auth med
store bokstaver/mellomrom; ingen invitasjoner; bruker uten e-post; feil i lesing eller sletting gir
`ok` og én logglinje uten e-post; ingenting røres ved 401/403/409/500; rekkefølgen; `normEpost`.

De åtte røde er de samme som før (uten innlogging): `_prosjektlaasRegressionTest` 66/67,
`_kundeforslagRegressionTest` 270/271, `_takRegressionTest216` 56/58 og fem `_geo…` som kaster.

## Ikke prøvd

- Funksjonen er ikke kjørt i Deno, og spørringen mot `org_invitations` er ikke prøvd mot en database.
  Bare logikken er testet (i Node, med falske data).
- Prøv i TIL-KENNETH steg 9: testkonto med en ventende invitasjon → «Slett konto» →
  `select count(*) from org_invitations where lower(trim(email)) = '<e-posten>'` skal gi 0.

## Funn og valg (spørsmål 6–8 i løpets `SPØRSMÅL.md`)

- Alle invitasjoner til e-posten slettes, også godtatte og utløpte. Teksten sier «ventende».
- Ingen migrasjon.
- `TIL-KENNETH.md` er ikke rørt av 258 (260 oppdaterer den). Der står «19 av 19»; riktig er 28 av 28.

## Husk

`slett-konto` er **ikke deployet**. Den deployes i TIL-KENNETH steg 4, etter at 252 er kjørt:
`supabase functions deploy slett-konto`. Da kommer 258 med.
