# Status – Varmeplan (nettsiden)

Oppdateres på slutten av hver økt. Leses av prosjektoversikten.

- **Prosjekt:** Varmeplan (nettsiden)
- **Mappe:** `~/Code/varmeplan-web`
- **Fase:** bygger
- **Sist oppdatert:** 09.12.2026
- **Sist gjort:** 270 Herding, gjennomgang og TIL-KENNETH (`main`, committet, ikke pushet, ingen SQL; løp 263 Varmeplan uten internett, plan-steg 7 — **løpet er ferdig**, 263–270 ligger på `main`, 8 commits foran `origin/main`). Risikotabellen i PLAN 4.11 er gått gjennom rad for rad. Ett hull rettet: fire handlinger i prosjektlista (arkiver flere, nytt navn, bytt kunde, «Gjør om til prosjektering») skrev hele prosjektet tilbake uten å sjekke om en annen hadde lagret imellom; de skriver nå betinget på revisjonen (`_dataRevPatch`). Varig lagring spørres om igjen ved oppstart så lenge nettleseren sier nei. Nødbryteren for `sw.js` (`/sw-av.txt`) er prøvd ende-til-ende: 18/18, og den rører ikke prosjektkopiene eller usendt arbeid. Ny test `_offlineHardeningRegressionTest270` 25/25. Hele suiten mot koden fra før løpet (`ee7fe3e`), begge uten innlogging: 114 → 122 tester, 8 røde før og de samme 8 etter, 112 av 114 gamle tester med nøyaktig samme svar. Ende-til-ende i Chrome på Mac: 212/212 (seks prøver). Kartfliser er ikke gjort. I løpsmappa: `kjor-sql-263.sh`, `TIL-KENNETH.md` og spørsmål 75–84. **Ingen SQL er kjørt, og ingenting er prøvd mot en database med de nye kolonnene, på Windows, i installert app eller med ekte flymodus.**
- **Neste steg:** Følg `prompter/varmeplan/lop-263-offline/TIL-KENNETH.md` ovenfra og ned: (0) `bash -n` på `kjor-sql-263.sh` og start dev-tjeneren på port 4000 på nytt; (1–2) sikkerhetskopi og SQL med `kjor-sql-263.sh` (263, så 267); (3) `git push`, be Fredrik laste siden på nytt, sjekk at `varmeplan.no/sw-av.txt` gir 404; (4) prøv på Macen i Chrome (to faner, «Ta med offline», nytt prosjekt uten nett, montørappen); så håndsjekken på en Windows-PC (del 3: installert app, flymodus, to brukere). Svar på `SPØRSMÅL.md` i løpsmappa (84 punkter; viktigst 1, 2, 42 om montørappen, 24/69/70 om utlogging, 49, 63/66 og 28). Egen prompt senere: betinget lagring og vennlig feiltekst i montørappen.
- **Blokkert av:** ingenting
- **Live:** https://varmeplan.no
