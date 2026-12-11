# 276 — valg jeg tok underveis

Ingen av disse stoppet arbeidet. Si fra hvis noen skal være annerledes.

1. **Standarden lagres som et vanlig valg.** Første gang den installerte appen starter med nett for en intern
   bruker uten eget valg, skrives «Alle aktive prosjekter» i `vp_offline_valg`. Appen og fanene på samme
   maskin deler lager, så etterpå står valget også i en vanlig fane **på den maskinen**. Alternativet (regne
   ut ved hver oppstart) ville latt en fane rydde bort det appen nettopp hentet. En maskin der appen aldri
   er startet, har «Bare valgte» i fanen, som før.
2. **Har brukeren valgt «Bare valgte prosjekter» selv, regnes det som et valg** og standarden slår ikke inn.
   De som allerede hadde «Bare valgte» som standard fra 275 uten å ha rørt valget, får «Alle aktive» i appen.
3. **«N endringer venter» teller prosjekter**, ikke enkeltendringer (det er én ventende lagring per prosjekt).
4. **Rekkefølgen i indikatoren:** uten nett er alltid gul («Uten nett – N endringer venter», også prosjekter
   med to versjoner telles, for valget krever nett). Med nett: rød før gul før blå. Forklaringen (hold over)
   sier resten.
5. **Gul brukes også** for «N endringer venter» med nett (sendingen feilet, en kollega har låsen, serveren tok
   ikke imot) og for «Lite plass – hentingen er stoppet».
6. **Blå vises bare når minst 10 prosjekter skal hentes** (`_OFF_IND_MIN_HENT`). Den vanlige oppfriskingen
   hvert 15. minutt er stille.
7. **Indikatoren vises bare når offline er i bruk på maskinen.** En bruker i en vanlig fane som aldri har tatt
   med noe, ser ingen sky.
8. **I verktøylinja i et åpent prosjekt står skyen bare når noe trenger oppmerksomhet** (bare ikonet, teksten
   kommer når du holder over). Når alt er i orden, er linja urørt — den er full på 1400 px, og skyen ville
   dekket en knapp. Når skyen står der på en smal skjerm, dekker den én knapp mer enn brukerknappen gjør fra
   før (linja kan rulles sideveis som før).
9. **«Uten nett» i et åpent prosjekt** vises som før med linja øverst og den gule lagreindikatoren; linja øverst
   i prosjektlista er borte. Unntak: 30-dagersvarselet står fortsatt som linje i lista.
10. **«Synk nå»** ligger nå bare i panelet «På denne maskinen» og i et åpent prosjekt (linja i lista hadde knappen).
11. **Menyen:** uten statusvalg (brukere uten trinn) vises ⋯ bare når menyen har noe i seg. Høyreklikk på raden
    åpner samme meny. Uten nett og i papirkurven åpnes den ikke.
12. **Ordbruk:** raden sier «Ikke sendt». Panelet, lagreindikatoren og «Nytt – ikke synket» sier fortsatt
    «synket». Skal alt hete «sendt»?
13. **Det som ligger igjen:** `supabase-migration-267-offline-merke.sql` står i repoet som historikk. Tabellen
    `project_offline_marks` og radene er urørt. `kjor-sql-263.sh` spør fortsatt om 267 — svar nei, eller ja;
    appen bruker den ikke. `vp_offline_maskin` i localStorage lages ikke lenger (gamle verdier ligger).
14. **Ende-til-ende-prøvene fra 265–275** (`docs/*/probe/e2e.mjs`) er ikke kjørt på nytt og ikke rettet. De
    som ser etter «Synket …», linja «Uten nett» i lista, knappen på raden eller merket fra 267, vil feile
    på de punktene. Egen prompt hvis de skal holdes ved like.
15. **`docs/claude/CLAUDE.md`** (sikkerhetskopien) var allerede langt bak og er ikke oppdatert.
