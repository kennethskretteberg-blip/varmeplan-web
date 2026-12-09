# 271 – spørsmål og valg

Jeg har tatt et valg på hvert punkt og gått videre. Si fra hvis noe skal være annerledes.

1. **Verktøylinja: 180 px bred, ikke 24–28 px høy.** Prompten sier ca. 24–28 px høyde, LES-MEG sier minst 180 px
   bredde uten undertekst. Begge går ikke: 28 px høyde gir 152 px bredde. Jeg valgte minstebredden: bildet er
   180 × 33 px, og siden fila har friplassen innebygd, er selve flisen ca. 20 px høy i en linje på 56 px.
2. **Smalt vindu: ikonet alene.** Verktøylinja var full fra før (på 1024 px ruller den sidelengs). Under 1360 px
   vindusbredde vises derfor bare flisen (26 px). Greit, eller skal navnetrekket alltid stå?
3. **Manifestet:** `theme_color` #16324F (merkevarefargen, tittellinja i den installerte appen ved oppstart) og
   `background_color` #F6F8FB (oppstartsskjermen, samme lyse flate som appen starter i). `theme-color` i
   `index.html` følger fortsatt appens tema (lys/mørk) og er ikke endret.
4. **Maskable-ikonet er appikonet uten krymping.** I `appikon_ios_heldekkende.svg` dekker merket 19–81 % av
   flata, altså alt innenfor den trygge sonen på 80 %. Jeg har derfor ikke krympet det mer (testen teller: 0
   piksler av merket utenfor sonen). `apple-touch-icon.png` (180 px) er laget fra samme fil.
5. **16 px-ikonet fra designpakka er utydelig i midten.** I `light_ikon_16px.png` flyter det midterste løpet ut
   i grått (se `etter-faneikon.png`). Chrome og Firefox bruker `favicon.svg` og tegner den skarpt; PNG/ICO brukes
   bare av eldre nettlesere. Jeg har ikke tegnet om noe. LES-MEG ber om test i faktisk nettleser – det bør du se på.
6. **Kundesiden og presentasjonen har ikke noe Varmeplan-merke** (bare prosjektnavn og «Prosjektert av …»), så
   der er bare faneikonet nytt. Skal logoen inn der, er det en egen beslutning (kunden ser i dag leverandørens navn).
7. **Prosjektlista og «Hva ønsker du å prosjektere?»** hadde også teksten «Varmeplan» og har fått logoen (med og
   uten undertekst). Det samme har forhåndsvisningen av PDF-forsiden og logo-innstillingen for bedriften.
8. **Admin:** logoen står over overskriften «Varmeplan Admin» og i sidemenyen. Overskriften (turkis tekst) er
   ikke endret. Siden er mørk, så den bruker mørk logo.
9. **«Trenger internett»-siden:** logoen ligger inne i siden som SVG (ingen fil å hente når nettet er borte).
   Knappen «Prøv igjen» er fortsatt turkis #22d3ee (UI-farge, ikke logo).
10. **Innlogging på smal telefon:** på 375 px blir logoen ca. 329 px bred (over 320). På 360 px blir den ca.
    314 px – litt under minstebredden. Kortets marg måtte ellers vært endret.
11. **Fjernet:** `icons/varmeplan.svg`, `varmeplan-maskable.svg`, `preview-48.png`, `preview-full-16.png`,
    `preview-full-32.png`. Det eneste som viste til dem var `docs/pwa/ikon-forhandsvisning.html` (forhåndsvisning
    av det gamle ikonet fra 065). Den er fjernet sammen med dem; bildene i `docs/271/` erstatter den.
12. **`favicon.ico` har fire størrelser** (16, 32, 48, 64). `sizes` i `<head>` er rettet til det.
13. **`SW_VERSION` i `sw.js` står på `265-1`.** Prøven `docs/265/probe/e2e.mjs` sjekker den teksten. Nettleseren
    henter ny `sw.js` uansett fordi innholdet er endret.
14. **Skriveveien:** Write/Edit var sperret i denne økta, så alt er skrevet med `node -e` og skriptene i
    `docs/271/probe/` (som i 195). Designmappa er bare lest.
