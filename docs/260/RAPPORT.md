# 260 — Fillageret `documentation`: bare de som skal, kan lese

Løp 257 (oppfølging av løp 246), spørsmål 53. 03.12.2026, `main`, ikke pushet. **SQL ikke kjørt.**

## Hva som er laget

`supabase-migration-260-fillager-lesing.sql`. Den bytter én regel: lesing i bøtta `documentation`.
Ingen klientkode er endret, verken i web eller i appen.

Før: «Authenticated read documentation» slapp inn alle innloggede.
Etter: «documentation les med tilgang» slipper inn

1. medlemmer av bedriften stien tilhører (`<bedrift>/…`),
2. den som ser garantibeviset i tabellen (`<bedrift>/<bevis-id>/…`): bedriften selv, leverandøren
   når beviset har deres produkter, superadmin,
3. den som har tilgang til saken (`claims/<sak-id>/…`),
4. superadmin.

Punkt 2 og 3 spør tabellene `warranty_certificates` og `claims`. Spørringen går gjennom tabellenes
egne regler, så fillageret følger nøyaktig samme regel som Garantiportalen. Det fantes ingen
funksjon å gjenbruke (spørsmål 10).

Fila har kontrollspørringer øverst, viser reglene før og etter, varsler (ADVARSEL) om en ukjent
leseregel eller en offentlig bøtte, har tilbakerulling (kommentert ut) og en test nederst som alltid
rulles tilbake. Den kan kjøres flere ganger.

## STEG 0 — målt

**Bøtta er privat** i `supabase-migration-documentation.sql` (`public = false`). **`getPublicUrl`
brukes ikke** mot `documentation` (bare mot `branding`, som er en annen bøtte). Hva som står i
databasen i dag kan ikke ses herfra; migrasjonen og skriptet sjekker det, og skriptet stopper før
260 hvis bøtta ikke er privat.

Stiene (fra 255): `<org_id>/<bevis-id>/<fil>` (app og web), `claims/<sak-id>/photo-maaling.jpg` (web).

### Lesere

| # | Hvor | Hva | Hvem leser | Sti | Dekket |
|---|---|---|---|---|---|
| 1 | app `cloudFiles.ts` `certificatePdfUri` | «Åpne PDF»: lister mappa (`list`) | montør, egen bedrift | `<org>/<bevis>/` | ja (gren 1) |
| 2 | app `cloudFiles.ts` `fetchCloudFile` | henter PDF eller bilde (`createSignedUrl`) | montør, egen bedrift | `<org>/<bevis>/<fil>` | ja (gren 1) |
| 3 | app `cloudFiles.ts` `signedUrlFor` (`dokumenter.tsx`) | viser bilde fra en annen telefon | montør, egen bedrift | `<org>/<bevis>/<fil>` | ja (gren 1) |
| 4 | app `cloudFiles.ts` `withCloudPhotos` | bilder til PDF ved signering | montør, egen bedrift | `<org>/<bevis>/<fil>` | ja (gren 1) |
| 5 | web `_portalLoadPhotos` | Garantiportalen: bilder (`createSignedUrl`) | leverandør, superadmin | `certificate_photos.storage_path` | ja (gren 2 og 4) |
| 6 | web `_portalOpenPdf` | Garantiportalen: «Åpne PDF» | leverandør, superadmin | `<org>/<bevis>/garantibevis-<id>.pdf` | ja (gren 2 og 4) |
| 7 | app `syncEngine.ts`, web `_docGenerate` | opplasting med `upsert` (trenger også lesing) | montør / bruker, egen bedrift | `<org>/<bevis>/<fil>` | ja (gren 1) |
| 8 | web «Meld feil» | opplasting med `upsert` | bedriften som melder, eller leverandøren (telefonsak) | `claims/<sak>/…` | ja (gren 3) |

Ikke lesere (målt, 0 treff): kundelenker (`?kunde=`), presentasjonslenker (`?present=`),
`admin.html`, `personvern/`, Edge Functions i `supabase/functions/`. Bildene fra «Meld feil» hentes
med i spørringen (`claim_photos`), men vises ikke noe sted i web i dag.

Ingen leser står udekket, så ingen hull er laget.

## Tester

| Hva | Før | Etter |
|---|---|---|
| Hele web-suiten (`node docs/260/probe/kjor.mjs`) | 114 tester, 8 røde, 5375 deltester | 114 tester, **de samme 8 røde**, 5375 deltester |
| `bash -n kjor-sql-246.sh` | ikke kjørt i 256 | **ingen feil** |
| Migrasjonen: bare ASCII | | ja |

De åtte røde er de samme som før (uten innlogging): `_prosjektlaasRegressionTest` 66/67,
`_kundeforslagRegressionTest` 270/271, `_takRegressionTest216` 56/58 og fem `_geo…` som kaster.
`index.html` er ikke endret.

**Ikke prøvd:** migrasjonen mot en database. Skriptet mot en database. Listing av en mappe med den
nye regelen (spørsmål 11).

## Oppdatert i løp 246

- `kjor-sql-246.sh`: nytt steg 4 etter 255. Sjekker først at bøtta er privat, spør j/n, kjører 260,
  og kontrollerer: den nye regelen finnes, den gamle er borte, ingen ADVARSEL, ingen FEIL i testen,
  0 testrader igjen. 258 laget ingen SQL.
- `TIL-KENNETH.md`: steg 1 (commits fra løp 257, testtall), steg 3 (260 i rekkefølgen, kontroll for
  hånd, prøvene etterpå), steg 4 (`slett-konto` endret i 258), steg 6 (ferdig), steg 7 (to merker
  igjen: Vercel og Resend, nye linjenumre), steg 10 (kryptering: 259 la ikke inn linja), steg 13 og
  steg 14 (åtte spørsmål besvart 03.12.2026).

## Kenneth må prøve etter SQL (ingen som superadmin)

1. **Web, vanlig bruker i en installatør-bedrift:** lag et garantibevis med foto og signatur. Skal
   lagres uten feilmelding.
2. **Web, bruker i leverandør-bedriften:** Garantiportalen → åpne et signert bevis fra en annen
   bedrift. Bildene skal vises, «Åpne PDF» skal åpne PDF-en.
3. **Appen, montør:** «Åpne PDF» på et signert bevis som ikke er laget på denne telefonen, og et
   utkast med bilder fra en annen telefon.

Virker ikke én av dem: tilbakerullingsblokka øverst i fila.

## Spørsmål

10–15 i `prompter/feltapp/lop-257-etter-246/SPØRSMÅL.md`.
