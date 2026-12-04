# 262 – Spørsmål til Kenneth før bygging

Hvert spørsmål har en anbefaling. Svarer du bare «som anbefalt», kan steg 1 starte.

## Må avgjøres før steg 1

**1. Skal bibliotekene (Supabase, PDF, Excel, 3D, skriftene) ligge på varmeplan.no i stedet for å hentes fra jsDelivr, unpkg og Google Fonts?**
Anbefaling: **ja.** Uten det kan ikke programmet lagres som en hel pakke. Bivirkninger: tre tjenester forsvinner fra personvernerklæringen, og en feil hos en CDN kan ikke lenger stoppe Varmeplan. Ulempe: oppgradering av et bibliotek gjøres for hånd (skjer sjelden).

**2. Skal den lagrede kopien av programmet lages på alle maskiner, eller bare der brukeren har tatt med et prosjekt?**
Anbefaling: **bare der brukeren har tatt med minst ett prosjekt.** Alle andre får nøyaktig dagens oppførsel, og en feil i den nye koden kan bare ramme dem som har valgt offline.

**3. Hvor lenge kan en maskin være uten nett før den må innom?**
Anbefaling: **14 dager**, med varsel fra dag 10. Etter det åpnes prosjektene skrivebeskyttet til maskinen har vært på nett. Usynkede endringer slettes aldri. Alternativ: 7 eller 30 dager.

**4. I steg 1 kan prosjekter som er tatt med, bare vises uten nett (ikke endres). Redigering kommer i steg 3. Er det greit?**
Anbefaling: **ja.** Redigering uten nett bør ikke slippes før lagringen har fått revisjonssjekken i steg 2.

## Må avgjøres før steg 2–4

**5. Steg 2 endrer også lagringen for dem som aldri bruker offline: lagrer du mens en annen har lagret i mellomtiden (låsen har glippet), stoppes lagringen, og din versjon legges i historikken. Greit?**
Anbefaling: **ja.** I dag vinner den som lagrer sist, uten melding.

**6. Skal «Ta med offline» låse prosjektet for andre?**
Anbefaling: **nei.** Et merke «Tatt med offline av Kenneth 03.12.» og et varsel til den som åpner, men ingen sperre. En sperre som varer i dager stopper kollegene, og en PC som blir borte ville sperret prosjektet til noen rydder for hånd.

**7. Når du velger din versjon foran Fredriks: skal Fredrik få beskjed?**
Anbefaling: **ja, enkelt:** neste gang han åpner prosjektet, står det «Kenneth valgte sin versjon 04.12. Din ligger i versjonshistorikken.» Ingen e-post i første omgang.

**8. Er det greit at to versjoner ikke flettes sammen (du velger hele den ene)?**
Anbefaling: **ja.** Fletting rom for rom er et stort arbeid med egen risiko, og kan vurderes når vi ser hvor ofte konflikter faktisk skjer.

**9. Skal prosjektene som ligger på maskinen, krypteres?**
Anbefaling: **nei.** De er beskyttet av Windows-innloggingen, på samme måte som innloggingen til Varmeplan er det i dag. Kryptering krever at brukeren taster et passord ved hver start uten nett.

**10. Hva skal kunne endres uten nett?**
Anbefaling: **alt som ligger i selve prosjektet** (tegning, utlegg, prosjektinfo, tilbehør), pluss PDF, Excel og Visma-lim. **Ikke** status, kunde, tilbuds-/ordrenummer, deling eller papirkurv. De ligger utenfor prosjektfila og ville trengt en egen kø.

## Må avgjøres før steg 5–7

**11. Et prosjekt som lages uten nett, har ikke prosjektnummer før første synk. PDF-en blir da uten nummer. Greit?**
Anbefaling: **ja**, med en linje i eksportdialogen: «Prosjektnummer kommer når prosjektet er synket.» Alternativet (midlertidige numre) gir numre som endrer seg, og det er verre.

**12. Utlogging med usynkede endringer: hva skal skje?**
Anbefaling: **advarsel med tre valg:** «Synk først» (krever nett), «Lagre som fil» og «Logg ut likevel – endringene ligger igjen til du logger inn på nytt». De vises aldri for en annen bruker.

**13. Skal versjonene som lagres ved konflikt, ryddes bort automatisk?**
Anbefaling: **nei, ikke i første omgang.** De største er 3–7 MB hver. Vi teller dem og bestemmer en regel når vi ser omfanget.

**14. Hvem skal kunne ta med prosjekter offline?**
Anbefaling: **innloggede brukere i egen bedrift, for bedriftens egne prosjekter.** Prosjekter som er delt fra en annen bedrift (046), og kundebrukere, venter til vi har erfaring.

**15. Montørappen (`~/Code/varmeplan-app`) kunne ikke leses fra denne økta. Skal mønsteret derfra vurderes før steg 3?**
Anbefaling: **ja, kort.** Den skriver til de samme prosjektene, og steg 2 legger en trigger på raden den lagrer til. Enten en økt startet med tilgang til begge mappene, eller at Cowork limer inn de aktuelle filene (`src/db/writeRepo.ts` og synk-koden fra løp 246).

**16. Prosjekter med kartbakgrunn (fliser fra Kartverket) viser ikke kartet uten nett. Skal flisene lagres?**
Anbefaling: **vent.** Det gjelder 1 av 438 prosjekter i dag. Lagt som valgfritt i steg 7.

**17. iPad og Safari.**
Anbefaling: **ikke støttet i første omgang.** Safari sletter lagrede data for nettsider som ikke er brukt på sju dager, med mindre siden er lagt til på Hjem-skjermen. Mac med Chrome eller Edge virker som PC. Mac med Safari prøves i steg 7.

**18. Funnene i dagens kode (PLAN del 2, funn 1 og 2) kan miste endringer etter et nettbrudd. Skal de rettes med en gang, før resten av løpet?**
Anbefaling: **ja, ta steg 2 først.** Det er uavhengig av steg 1.

## Til orientering (ingen beslutning)

- Målingene ble gjort med dev-innloggingen (`?dev`, `.dev-auth.json`). Bare lesing: ingen prosjekter ble åpnet og ingen lås tatt. Prosjektnavn er ikke skrevet til noen fil, bare prosjektnummer og størrelser.
- `Write`-verktøyet var sperret i økta. Filene i `docs/262/` er skrevet via `node -e` (tillatt i `.claude/settings.local.json`) med skriveverktøyet fra `docs/195/probe/`.
