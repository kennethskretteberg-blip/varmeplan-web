# Status – Varmeplan (nettsiden)

Oppdateres på slutten av hver økt. Leses av prosjektoversikten.

- **Prosjekt:** Varmeplan (nettsiden)
- **Mappe:** `~/Code/varmeplan-web`
- **Fase:** bygger
- **Sist oppdatert:** 09.12.2026
- **Sist gjort:** 271 Ny logo (Standard 01) (`main`, commit `HASH271`, ikke pushet, ingen SQL). Designpakka er tatt inn: ny mappe `logo/` og nye `icons/` (favicon, 192, 512, heldekkende Apple-ikon og maskable på #16324F); de gamle ikonfilene er fjernet. Manifestet har `theme_color` #16324F og `background_color` #F6F8FB. Logoen står på innloggingskortet (med undertekst, skjult `<h1>`), i prosjektlista, i verktøylinja (180 px, mørk variant i mørkt tema, ikonet alene under 1360 px), på PDF-forsiden (teksten «VARMEPLAN» hvis bildet ikke lastes), på «trenger internett»-siden, i `admin.html` og på personvernsiden. Mer luft i skjemaene på innloggingskortet (18 px mellom feltene, 26 px til knappen). `sw.js` tar med `logo/` for offline. Ny test `_logoRegressionTest271` 46/46; hele suiten uten innlogging: 123 tester, 8 røde før og de samme 8 etter. Skjermbilder før/etter i `docs/271/`. **Ikke prøvd i installert app, på iPhone, på Windows eller i en vanlig nettleserfane.** Løp 263 (263–270) ligger fortsatt upushet på `main`; med 271 er det 10 commits foran `origin/main`.
- **Neste steg:** 271: se på `docs/271/etter-*.png` og svar på `docs/271/SPØRSMÅL.md` (viktigst 1 og 2 om størrelsen i verktøylinja, 5 om 16 px-ikonet, 6 om logo på kundesiden); etter push: sjekk faneikonet i en vanlig fane og installer appen på nytt for å se nytt ikon. Fra før (løp 263, gjelder fortsatt): Følg `prompter/varmeplan/lop-263-offline/TIL-KENNETH.md` ovenfra og ned: (0) `bash -n` på `kjor-sql-263.sh` og start dev-tjeneren på port 4000 på nytt; (1–2) sikkerhetskopi og SQL med `kjor-sql-263.sh` (263, så 267); (3) `git push`, be Fredrik laste siden på nytt, sjekk at `varmeplan.no/sw-av.txt` gir 404; (4) prøv på Macen i Chrome (to faner, «Ta med offline», nytt prosjekt uten nett, montørappen); så håndsjekken på en Windows-PC (del 3: installert app, flymodus, to brukere). Svar på `SPØRSMÅL.md` i løpsmappa (84 punkter; viktigst 1, 2, 42 om montørappen, 24/69/70 om utlogging, 49, 63/66 og 28). Egen prompt senere: betinget lagring og vennlig feiltekst i montørappen.
- **Blokkert av:** ingenting
- **Live:** https://varmeplan.no
