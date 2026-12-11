# 277 — Prosjektlista: justerbare kolonnebredder

11.12.2026 · `main` · ikke pushet · ingen SQL · bare `index.html` er endret i appen.

## Hva som er gjort

1. **Dra for å endre bredde.** Et håndtak i skillet etter Firma, Prosjekt, Prosjektert av, Type, Status og
   Oppdatert. Musepekeren blir en vannrett pil. Hver kolonne har en minstebredde (70 / 110 / 44 / 40 / 80 / 70 px).
   Avkrysningen og handlingsikonene kan ikke endres; ikonene står alltid inntil høyre kant.
2. **Dobbeltklikk på skillet** gjør kolonnen akkurat bred nok til det lengste innholdet lista viser.
3. **Lang tekst kortes med «…» på én linje** når breddene er satt: firma, prosjektnavn, status og
   tilbud/ordre, og Oppdatert. Hele teksten vises når musa holdes over.
4. **Lagres per bruker** i `profiles.prefs.plCols`, så oppsettet følger deg mellom maskiner. Uten nett lagres
   det på maskinen og sendes når nettet er tilbake.
5. **«Tilbakestill kolonner»** står under flisene i Verktøy-menyen over lista.
6. **Under 900 px og på berøringsskjerm** er lista som i dag: ingen håndtak, breddene brukes ikke.
7. Sortering, filter, søk og avkrysning er urørt. Et dra (eller et klikk på håndtaket) sorterer ikke.

Har du aldri dratt i et skille, er lista nøyaktig som før.

## Kontroll

- Ny `_projectListColumnsRegressionTest277`: **62/62**. Den dekker dra og lagring i `prefs`, minstebredde,
  dobbeltklikk, tilbakestilling, at sortering ikke utløses, ny innlasting (bare profil, bare lokal kopi, en
  annen brukers kopi), uten nett, feilet skriving, smal skjerm og at ikonene aldri er ute av syne.
  Testen skriver ikke til databasen.
- Hele suiten uten innlogging, før (HEAD) og etter (HEAD + bare 277) på like vilkår: **125 tester og 9 røde
  før, 126 tester og de samme 9 røde etter.** Ingen nye. De røde er `_prosjektlaasRegressionTest`,
  `_kundeforslagRegressionTest`, de fem `_geo…`-testene, `_takRegressionTest216` og `_vendorRegressionTest264`.
  (`_takRegressionTest216` ga 52/58 før og 56/58 etter; den varierer med farten på maskinen.)
- Skjermbilder i `docs/277/`: `foer-*.png` og `etter-*.png` (standard lys/mørk, håndtaket, under dra, smal
  Firma, korte kolonner med «…», tilpasset med dobbeltklikk, Verktøy-menyen, tilbakestilt, smal skjerm).
- Mutasjonsprøve er ikke kjørt.

## Ikke prøvd

- Ekte mus i en vanlig Chrome-fane, på Windows og i den installerte appen (alt er prøvd i headless Chrome).
- To maskiner med samme bruker. Lagringen til profilen er bare prøvd mot en liksom-skriving i testen;
  ingenting er skrevet til din profil.
- Berøringsskjerm.

## En annen økt i samme arbeidskopi

Prompt 278 endret `index.html` i samme mappe mens jeg arbeidet. Mine endringer ligger som patchfiler i
`docs/277/probe/` (`p1`–`p5`, `t1`–`t5`), og `bygg.mjs` bygger «HEAD + bare 277». Det er den utgaven
etter-suiten er kjørt mot. Se `STOPP.md` for hva det betyr for committen.

## Prøv selv

1. Dra skillet etter «Firma» mot venstre. «Oppdatert» skal bli helt synlig.
2. Dobbeltklikk skillet etter «Prosjekt».
3. Last siden på nytt: breddene skal stå.
4. Verktøy → «Tilbakestill kolonner».

Valgene jeg tok: `docs/277/SPØRSMÅL.md` (viktigst 2 om det tomme feltet foran ikonene, og 3 om piksler).
