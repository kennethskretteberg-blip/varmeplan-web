# 283 – Nytt app-ikon og fanikon på nye adresser

11.12.2026 · `main` · ikke pushet · ingen SQL · arbeidskopien var ren ved start.

## Årsak
Ikonfilene på varmeplan.no er de nye (sjekket mot repoet: like), og serveren ber nettleseren sjekke på nytt hver gang. Men 271
byttet innholdet bak de **samme adressene**, og Chrome/Edge bruker adressen til å avgjøre om en installert app har fått
nytt ikon. Dette er den sannsynlige årsaken. Den er ikke bekreftet på PC-en.

## Hva som er gjort
- **Ikonene brukes nå fra `icons/v2/`** i manifestet, `index.html`, `admin.html`, personvernsiden og `FILER` i `sw.js`.
- **Hvorfor ny mappe og ikke `?v=271`:** begge er en ny adresse for manifestet, men `sw.js` ser bort fra alt etter `?` i
  lageret sitt, så gammelt og nytt ikon kunne blitt blandet der. En ny mappe kan ikke misforstås av noen ledd.
- `erProgramfil` i `sw.js` trengte ingen endring (den tar alt under `/icons/`). `SW_VERSION` er `283-1` (sto på `265-1`).
- De gamle filene ligger på de gamle adressene med det nye innholdet. `id` og `start_url` er ikke endret.
- `CLAUDE.md`: nytt ikonbilde skal alltid i en ny mappe.
- Hva du gjør på PC-en: `docs/283/TIL-KENNETH.md`.

## Kontroll
- Ny test `_iconUrlRegressionTest283`: **25/25**, 13 av 13 mutasjoner fanges. `_logoRegressionTest271`: 46/46
  (adressene i den er endret med vilje). Chrome leser manifestet uten feil.
- **Hele suiten: 130 tester og 12 røde før, 131 og 13 røde etter.** Den ekstra er `_productImagesRegressionTest245`: produktbildene ble ikke
  lastet i tide i den ene kjøringen. Kjørt 6 ganger etterpå: 53/53 hver gang. Koden den tester, er ikke endret.
  **Altså ingen nye røde som skyldes 283.**
- 12 røde (mot 8–9 i 281) fordi suiten gikk mot tjeneren på port 4000. Den er startet før 264 og kjenner ikke
  skriftfilene, og det gir røde tester om skrift. Å starte en ny tjener krevde godkjenning.

## Ikke prøvd
- **En installert app på Windows**, i Chrome eller Edge. Det kan bare du se, etter push.
- Hvordan Chrome og Edge oppdaterer ikoner, er skrevet fra kjent oppførsel. Nettsøk var ikke tilgjengelig.
- `docs/265/probe/e2e.mjs` sjekker `SW_VERSION` og er rettet, men ikke kjørt.
