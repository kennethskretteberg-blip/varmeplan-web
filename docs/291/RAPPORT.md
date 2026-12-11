# 291 — Edge Function `send-garantibevis` (11.12.2026, løp 281)

Montøren skal kunne sende det signerte garantibeviset (PDF) til sluttkunden fra appen (292 kobler
på). Kjent svakhet 12 i `lop-246-app-store/TIL-KENNETH.md`.

**Ikke deployet. SQL ikke kjørt. Ingen ekte e-post sendt. `index.ts` er ikke kjørt i Deno** (Deno
finnes ikke på maskinen); bare logikken er testet, i Node.

## Filer

| Fil | Hva |
|---|---|
| `supabase/functions/send-garantibevis/logikk.ts` | Reglene som ren funksjon (ingen Supabase, Deno eller nett) |
| `supabase/functions/send-garantibevis/index.ts` | Koblingen til Supabase og Resend |
| `supabase/functions/send-garantibevis/logikk.test.mjs` | 42 tester, `node --test` |
| `supabase-migration-291-sendt-garantibevis.sql` | Ny tabell `certificate_sends` (additiv, ikke kjørt) |
| `docs/291/probe/mutasjon.mjs` | Biter testen? 12 av 12 mutasjoner fanges |

## Kall og svar

`POST`, `Authorization: Bearer <brukerens JWT>`,
`{ certificateId: "<uuid>", to: "kunde@x.no" | ["a@x.no", "b@y.no"], copyToMe: true }`

| Status | Når | `melding` |
|---|---|---|
| 200 | Sendt | `{ ok: true, sentAt, mottakere, kopiTilMeg, logget }` (`logget: false` = sendt, men loggen kunne ikke skrives) |
| 400 | Ugyldig bevis-id | Fant ikke garantibeviset. |
| 400 | Ingen adresse | Skriv inn e-postadressen til kunden. |
| 400 | Ugyldig adresse | «x» er ikke en gyldig e-postadresse. |
| 400 | Mer enn 3 | Du kan sende til høyst 3 adresser. |
| 400 | Brukeren har ingen e-post | Fant ikke e-postadressen din. Logg inn på nytt og prøv igjen. |
| 401 | Ikke innlogget | Du må være logget inn for å sende garantibeviset. |
| 404 | Finnes ikke **eller** ingen tilgang (samme svar) | Fant ikke garantibeviset, eller du har ikke tilgang til det. |
| 404 | Ingen PDF i mappa | Fant ingen PDF for dette garantibeviset. Åpne beviset og lag PDF-en på nytt. |
| 409 | Ikke signert | Garantibeviset må være signert før det kan sendes. |
| 429 | 10 sendinger siste døgn | Garantibeviset er sendt mange ganger i dag. Prøv igjen i morgen. |
| 500 | Feil | Noe gikk galt. Prøv igjen senere. |
| 502 | Resend sa nei | E-posten kunne ikke sendes. Prøv igjen senere. |

supabase-js: ved 4xx/5xx ligger svaret i `error.context` → `await error.context.json()` (som `slett-konto`).

## Tilgang

1. Brukeren fra JWT-en (`auth.getUser(jwt)`); anon-nøkkelen gir 401.
2. Beviset leses med **brukerens egen tilgang** (anon-nøkkel + JWT → RLS på `warranty_certificates`).
3. Bare `status = 'signed'`.
4. **service_role bare i `hentPdf`**, etter 2 og 3: lister `documentation/<org>/<bevis>/` og laster
   ned den nyeste `.pdf` (samme valg som appens «Åpne PDF»; appen og web gir fila ulike navn).
5. Loggen skrives og leses med brukerens tilgang.

`service_role` i klientfiler (`index.html`, `admin.html`, `personvern/`, appens `app/` og `src/`): **0 treff**.

## E-posten

Fra `FROM_EMAIL`, svar-til = montørens e-post (fra innloggingen), kopi til montøren som blindkopi
når `copyToMe`. Emne «Garantibevis – <anleggsadresse>» (sluttkundens adresse, ellers prosjektets).
Ingen leverandørnavn (testet). Eksempel:

> Hei Kari Kunde,
>
> Elfirma AS har montert elektrisk varme (Bad, Storgata 5, 0155 Oslo). Garantibeviset er signert
> 11.12.2026 og ligger ved som PDF.
>
> Ta vare på garantibeviset. Du trenger det hvis det blir feil på anlegget, og det bør følge
> boligen hvis den selges.
>
> Har du spørsmål, kan du svare på denne e-posten. Svaret går til Elfirma AS.
>
> Hilsen
> Elfirma AS

## Migrasjonen

`certificate_sends`: `id`, `certificate_id` (cascade), `org_id`, `sent_by` (→ auth.users, **on delete
set null**, stopper ikke `slett-konto`), `sent_at`, `recipient_count` (1–3), `copy_to_me`. Ingen
adresser. RLS: lese = den som kan lese beviset; skrive = signert bevis brukeren kan lese, `sent_by =
auth.uid()`, `sent_at` ± 2 min; ingen kan endre eller slette. Kontrollen nederst i fila skal gi
`tabell 1, rls true, regler 2, anon_kan_lese false, blokkerer_sletting_av_bruker 0`.
For appen (292): «Sendt til kunden» = `max(sent_at)` fra `certificate_sends` for beviset.

## Deploy (Kenneth, etter at SQL-en er kjørt)

```
cd ~/Code/varmeplan-web && supabase functions deploy send-garantibevis --project-ref nhzhffertfqdeslhzyxx
```

Ingen nye secrets (`RESEND_API_KEY` og `FROM_EMAIL` finnes). Prøv med et signert testbevis og din
egen adresse som `to`, se at PDF-en ligger ved og at «Svar» går til montøren.

## Tester

- `node --test supabase/functions/send-garantibevis/logikk.test.mjs`: **42/42** (ikke innlogget,
  ikke tilgang, ikke signert, ugyldig adresse ×15, for mange mottakere, ok, kopi, PDF mangler,
  Resend-feil, logg-feil, grense per døgn, ingen adresser i logg eller konsoll, tekst).
- Mutasjoner: **12 av 12** fanges (`node docs/291/probe/mutasjon.mjs`).
- Hele web-suiten (`index.html` er **ikke endret**): 132 tester, 12 røde (`docs/291/probe/suite-t291.json`).
  Forventet var 8. De ekstra er skrift/vendor/pwa (224, 225, 264, pwa) – tjeneren på 4000 ble startet
  27.10, før 264, og kjenner ikke `.woff2` (CLAUDE.md) – og `_foilManualWidthRegressionTest244` 4/9,
  rød også ved ny kjøring alene (avhenger av katalogen fra databasen). `_prosjektlaasRegressionTest`
  var grønn denne gangen. Ingen av dem kan komme av denne endringen, siden ingen fil som siden laster
  er endret. Tjeneren er ikke startet på nytt.

## Avvik og merknader

- Funksjonen `send-warranty-email` fantes fra før (aldri koblet på, bruker service_role til alt og
  sender leverandørnavn). Den er **ikke** endret eller brukt.
- Grense på 10 sendinger per bevis per døgn er lagt til (ikke i prompten). Spørsmål 16.
- Økta brukte én gang `cd` til app-repoet (en lesekommando) mot regelen; ingen git-kommando ble kjørt
  der, og alt etterpå er kjørt med fulle stier.
- Spørsmål 13–18 i løpets `SPØRSMÅL.md`.
