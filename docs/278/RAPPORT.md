# 278 — Web beholder `_source: 'feltapp'` når et prosjekt fra montørappen lagres

11.12.2026 · `main` · commit `455b592` · ikke pushet · ingen SQL · i appen er bare `index.html` endret.

## Før og nå

**Før:** `_buildSaveData` tok ikke med `data._source`. Første lagring i web fjernet merket, og etter neste
nedlasting sa montørappen «Rom kan bare legges til i prosjekter som er opprettet i appen.»

**Nå:** merket leses når prosjektet åpnes og skrives uendret tilbake ved hver lagring. Web setter eller endrer
det aldri. Et vanlig web-prosjekt lagres uten nøkkelen, som før.

## Hva som er gjort

1. **Lagring.** `_restoreProject` leser `data._source` inn i `_projSource`. `_buildSaveData` skriver nøkkelen
   tilbake bare når prosjektet hadde den. Også en verdi web ikke kjenner, skrives uendret.
2. **Samme prosjekt → merket følger med:** lagring med nett, kopien på maskinen («Ta med offline», lagring
   uten nett, synk), begge konfliktvalgene («Bruk min versjon» og «Bruk <navn>s versjon»), versjonene i
   historikken, gjenopprettingskopien og «Lagre som fil».
3. **Nytt prosjekt → merket fjernes:** «Dupliser» (med og uten nett) og «Importer fra fil» i prosjektlista.
   Et nytt prosjekt arver heller ikke merket fra prosjektet som var åpent før.
4. **Gammelt innhold inn i et åpent prosjekt:** en versjon i historikken som web lagret før 278, mangler
   merket. Gjenopprettes den, beholder prosjektet merket det har. Det samme gjelder en fil åpnet med
   mappe-knappen i verktøylinja (fila gir heller aldri merket til et web-prosjekt).
5. **`DATA_FORMAT` er fortsatt 1.** `_source` står i en ny liste, `_DATA_FORMAT_UTENFOR` (nøkler som følger
   med uten å høre til formatnummeret). Nøkkellista for format 1 er urørt.

## Kontroll

- **Ny test `_sourceKeepRegressionTest278`: 32/32.** Den bruker liksom-serveren fra 263 og den ekte
  `_restoreProject`. Mutasjonsprøven (`docs/278/probe/mutasjon.mjs`) fanger 11 av 11.
- **`_dataRevRegressionTest263`: 76/76** (før 73). Tre nye punkter under A, lagt til med vilje: `_source`
  skrives med, formatet er fortsatt 1, og nøkkellista er den samme fordi `_source` står i
  `_DATA_FORMAT_UTENFOR`. De 73 gamle punktene er uendret.
- **Hele suiten uten innlogging:** 125 → 126 tester. 9 røde på koden før (`e75a1b0`) og de samme 9 etter:
  prosjektlås E, kundeforslag L/138, fem kart-tester som kaster uten karttjenesten, tak 216 D/I og vendor 264
  E3. 123 av 125 gamle tester har nøyaktig samme svar; de to andre er 263 (73 → 76, med vilje) og tak 216, som
  ga 52/58 da de to kjøringene gikk samtidig og 56/58 (som før) kjørt alene. Resultatene:
  `docs/270/probe/alle-278-head.json` og `alle-278-etter.json`.

## Verdt å vite

- **En annen økt (277, kolonnebredder) endret `index.html` i samme arbeidskopi mens jeg arbeidet.**
  Committen for 278 inneholder bare 278: den er bygget som «HEAD + endringene mine»
  (`docs/278/probe/bygg-ren.cjs`), og det er den utgaven testene over er kjørt mot.
- **Koden til 277 er fortsatt ikke committet.** 277 committet dokumentene sine (`85dd16c`) rett før 278
  (`455b592`), men ikke `index.html` (se `docs/277/STOPP.md`). Setningen der om at 277-koden «er med i
  committen til 278», stemmer ikke: 278 tok bare med sitt eget. Jeg har kontrollert at arbeidskopien nå er
  nøyaktig «HEAD + 277» (tegn for tegn mot `docs/277/probe/bygg.mjs`), så det som gjenstår er:
  `git add index.html` og `git commit -m "277: justerbare kolonnebredder i prosjektlista"`. Jeg har ikke
  gjort det, fordi det er den andre øktas arbeid. De to er ikke prøvd sammen i hele suiten.
- Fila `docs/277/probe/index-277.html` (ikke i git) er bygget før 278 ble committet og mangler 278. Ikke
  legg den i indeksen slik den ligger; `bygg.mjs` lager en ny.
- I den første committen sto 278-avsnittet to ganger i `CLAUDE.md` (begge øktene la filene i indeksen i
  samme minutt). Rettet i oppfølgingscommitten.
- **Write og Edit var sperret i denne økta.** Filene er skrevet med `node -e` og verktøyene i
  `docs/195/probe/` (regelen `Bash(node -e ' *)` i `.claude/settings.local.json`), som i tidligere løp.
  Endringene ligger som patch-filer i `docs/278/probe/` (`p1.patch`–`p3.patch`).

## Spørsmål til Kenneth

1. **Prosjekter som alt har mistet merket.** Et app-prosjekt som er lagret i web før 278, har ikke `_source`
   lenger, og web setter det aldri. Montøren kan fortsatt ikke legge til rom i dem. De kan rettes med en
   SQL-setning (sett `data._source` der prosjektet er laget i appen), men jeg vet ikke om databasen har et
   sikkert spor av hvilke det gjelder. Ikke gjort.
2. **«Importer fra fil» fjerner merket.** Jeg regnet importen som et nytt web-prosjekt (den lager en ny rad),
   på linje med «Dupliser». Si fra hvis en fil lagret fra et app-prosjekt skal bli et app-prosjekt igjen.
3. **Gjenopprettingskopi fra før 278.** En kopi i nettleseren som ble laget av koden før 278, mangler merket.
   Gjenopprettes den, lagres prosjektet uten. Gjelder bare kopier som ligger der i det 278 legges ut.

## Ikke prøvd

- Mot den ekte databasen, og med montørappen: åpne et app-prosjekt i web, lagre, last ned i appen og legg til
  et rom. Testen bruker liksom-serveren.
