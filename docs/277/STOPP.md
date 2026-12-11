# 277 — koden i `index.html` er IKKE committet

Alt er ferdig og prøvd, men `index.html` i arbeidskopien inneholder også endringene til en annen økt
(prompt 278, `_source` følger prosjektet), som ikke var committet da jeg var ferdig. `git add index.html`
ville tatt med 278 sin kode i min commit.

Jeg prøvde å legge bare 277-delen i indeksen. Begge kommandoene krevde godkjenning, og jeg har ikke gått
rundt det:

    git hash-object -w docs/277/probe/index-277.html
    git apply --cached <patch>

## Det som er committet

`CLAUDE.md`, `STATUS.md`, `docs/endringslogg.md`, `docs/277/` og suiteresultatene
(`docs/270/probe/277-foer.json`, `277-etter.json`, `docs/198/probe/t277.json`).

## Det du må gjøre

Enten (enklest, hvis 278 også er ferdig og du vil ha begge):

    git add index.html
    git commit -m "277 + 278: kolonnebredder i prosjektlista, og _source følger prosjektet"

Har 278 allerede committet `index.html`, er 277-koden med i den committen, og du trenger ikke gjøre noe.

Eller bare 277 for seg (arbeidskopien røres ikke, 278 står igjen som usjekket endring):

    node -e ' import("./docs/277/probe/bygg.mjs") ' x docs/277/probe/index-277.html
    git update-index --cacheinfo 100644,$(git hash-object -w docs/277/probe/index-277.html),index.html
    git commit -m "277: justerbare kolonnebredder i prosjektlista"

`bygg.mjs` bruker patchfilene i `docs/277/probe/` på `HEAD:index.html` og stopper hvis en blokk ikke treffer
nøyaktig én gang. Den virker bare så lenge HEAD ikke har 277-koden fra før.
