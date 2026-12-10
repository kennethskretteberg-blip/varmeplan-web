# 275 – Ta med alle (aktive) prosjekter, og 30 dager

10.12.2026 · `main` · commit `17e07da` · ikke pushet · ingen SQL

## Hva som er endret

**Valget.** Øverst i panelet «På denne maskinen» står tre valg: «Bare valgte prosjekter» (som før, standard),
«Alle aktive prosjekter» og «Alle prosjekter» (også arkiverte, aldri papirkurven). Når du velger et av de to
siste, vises først hvor mye det gjelder («247 prosjekter, ca. 84 MB»), og ingenting hentes før du bekrefter.
Valget lagres per bruker på maskinen. Ingen får det slått på av seg selv.

**Hentingen.** Går i bakgrunnen, ett prosjekt om gangen, og panelet viser «Henter 120 av 247 …». Du kan arbeide
som vanlig imens. Lukkes appen eller forsvinner nettet, fortsetter den der den slapp neste gang.

**Holdes oppdatert.** Ved oppstart med nett, hvert 15. minutt og når valget endres: én spørring gir radene uten
innhold, og bare prosjekter med ny `data_rev` hentes. Prosjekter som er slettet, lagt i papirkurven, arkivert
(ved «alle aktive») eller som du ikke har tilgang til lenger, fjernes fra maskinen — **aldri hvis de har endringer
som ikke er sendt.** De blir liggende, og panelet sier hvorfor.

**Ingen merker.** Prosjekter som er hentet på grunn av valget, får ikke «Tatt med offline av …». Merket er bare
for dem du velger ut selv. Konfliktregelen (266/267), låsen og synken er urørt.

**Bare egen bedrift.** Ikke delte prosjekter fra andre bedrifter, ikke kundebrukere. Samme tilgang som lista (RLS).

**Plass.** Varig lagring spørres om når valget slås på. Panelet viser brukt plass. Under 200 MB ledig stopper
hentingen med melding.

**Tilbake til «Bare valgte».** Kopiene som ikke er valgt ut, fjernes; usendte og de valgte står.

**30 dager.** Grensen er 30 dager (før 14), varsel fra dag 25 (før 10). Konstanter, tekster og panelet er endret.
`TIL-KENNETH.md` i løpsmappa er oppdatert tre steder.

**Én ting til:** menyvalget «På denne maskinen» vises nå for alle som kan bruke offline (ellers var det ingen vei
til valget for den som ikke har tatt med noe). Lageret åpnes fortsatt ikke før noe er slått på.

## Målt (ekte database, dev-innlogging, bare lesing)

| | |
|---|---|
| Aktive prosjekter i bedriften | 247 |
| Første henting | 59 s |
| Plass i nettleseren | 91 MB (median 9 kB per prosjekt, største 6,9 MB) |
| Anslaget som ble vist | 60 MB – for lavt. Snittet er derfor hevet fra 250 til 350 kB etter målingen (gir ca. 84 MB) |
| Tregeste svar i appen mens den hentet | 70 ms |
| Ny runde uten endringer | 0,5 s, 2 spørringer, 0 hentet |
| Oppstart uten nett til lista (212 rader) | 2,2 s |
| Tilbake til «Bare valgte» (247 kopier fjernes) | 2,4 s |

Ende-til-ende (`docs/275/probe/e2e.mjs`): 19/19. Et prosjekt som ikke var valgt ut, åpnet uten nett og kunne endres.
Ingen skriving til prosjekttabellene. Skjermbildene i `docs/275/` er tatt før snittet ble hevet og før teksten
«Ingen prosjekter er hentet ennå» ble tatt bort mens hentingen går.

## Tester

- Ny: `_offlineAllRegressionTest275` 62/62. Mutasjonsprøven (`docs/275/probe/mutasjon.mjs`): 22 av 22 fanges.
- Hele suiten uten innlogging: 124 tester, 8 røde – de samme 8 som før (prosjektlås E, kundeforslag L/138, fem kart-tester som kaster uten karttjenesten, tak 216 D/I). Ingen nye

**Endret med vilje** (alle på grunn av 14 → 30 dager, eller at menyvalget nå vises):

| Test | Sjekker | Hva |
|---|---|---|
| `_offlineStartRegressionTest265` | B1–B4, I3 | dagene → 24/25/29/30/31; «innen 4 dager» |
| | A7 | mønsteret for oppstartsporten (flagget eller valget) |
| `_offlineSyncRegressionTest266` | K6 | 31 dager, «mer enn 30 dager» |
| `_offlineNewProjectRegressionTest268` | A6, A7 | 31 dager |
| `_offlineUiRegressionTest269` | A9, B1–B11, B13 | dagene → 24/26/31; konstantene 30/25 |
| | C18 | menyvalget vises for alle som kan bruke offline (ikke kundebedrift, ikke uten støtte) |
| `_offlineHardeningRegressionTest270` | G6 | mønsteret for «ingenting tatt med og valget av» |
| `_DIALOG_TEST_216` | panel-raden | tegnes med valget og 26 dager |
| `docs/269/probe/e2e.mjs` | A1 og dagene | 11/15 → 26/31; menyvalget finnes |

## Kenneth må prøve på PC

1. Brukermenyen → «På denne maskinen» → «Alle aktive prosjekter». Stemmer tallet, og kommer spørsmålet om varig
   lagring?
2. La den hente ferdig. Arbeid i et prosjekt imens – merkes det?
3. Flymodus, start appen på nytt, åpne et prosjekt du ikke hadde valgt ut. Endre, lagre, nett på: synkes det?
4. Fra en annen maskin: endre et prosjekt og arkiver et annet. Innen 15 minutter (eller ved omstart) skal det
   første være oppdatert og det andre borte fra PC-en.
5. Bytt tilbake til «Bare valgte»: bare de du har valgt ut, står igjen.
6. Lista skal ikke ha «Tatt med offline av …» på noe du ikke har valgt selv – sjekk fra Fredriks maskin.

Ikke prøvd: installert app, Windows, iPhone, svaret på `persist()` (alltid nei i hodeløs Chrome), og lite plass
på en ekte full disk (bare i testen).
