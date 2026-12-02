# 245 – spørsmål

Jeg har tatt et valg på hvert punkt og gått videre. Si fra der du vil ha det annerledes.

1. **Fast bildekolonne for alle rader, eller bare der det finnes bilde?** Valgt: fast kolonne i hele lista (`etter-folie.png`) – alle produktnavn starter på samme sted, og tilbehør uten bilde får bare luft foran navnet (ingen ramme). Alternativet (`etter-folie-variantB.png`) lar tilbehørsnavnene starte helt til venstre i Produkt-kolonnen, men da hopper navnene inn og ut i «Tilbehør varmefolie». Byttes med ett ord: `PRODUCT_IMAGE_BOX.fixedColumn`.
2. **Brede bilder ser lavere ut.** InSnow-bildene er 1200 × 342 og fyller boksens bredde (14 mm), men blir bare 4 mm høye; InFloor og underlagsplata fyller høyden (9 mm). Alle ligger i samme boks, men ser ikke like «tunge» ut. Vil du ha dem likere, hjelper det mest med nye InSnow-bilder som er tettere beskåret og mindre avlange (omtrent 3:2).
3. **Bildene også på skjermen?** Min anbefaling: ja, men bare i materiallista i PDF-dialogens forhåndsvisning (så den viser det PDF-en får) – ikke i sidepanelet, der plassen er trang. Ikke gjort nå (skjermen skulle ikke røres). Forhåndsvisningen viser derfor fortsatt lista uten bilder.
4. **InSnow 20T og 40T bruker kabelbildet du leverte for «f.eks. 30T».** Koblingen går på familien InSnow + kabel. Si fra hvis 20T/40T skal ha egne bilder.
5. **Trappekabel (InSnow i «Varmekabel (trapp)») får også InSnow-kabelbildet.** Samme produkt, så jeg lot det følge med.
6. **Uten nett eller hvis bildet ikke lastes:** lista tegnes nøyaktig som før 245 (gamle kolonnebredder), uten melding. Lastes bare noen av bildene, får de radene bilde og resten ikke. Greit?
7. **Kolonnebreddene endres litt når lista har bilder:** Lev.art.nr 24 → 20 mm og El.nr 20 → 17 mm, for at produktnavnet ikke skal kortes mer enn før (det har 74 mm, mot ca. 70 mm brukt i dag). Lev.art.nr på over ca. 12 tegn vil gå inn i El.nr-kolonnen – jeg fant ingen så lange i katalogen.
8. **Vercel er ikke prøvd** (ingenting er pushet). Etter push: åpne `https://varmeplan.no/produktbilder/infloor.jpg` og se at bildet kommer. Mappa er en vanlig statisk mappe, som `icons/`, så jeg venter ingen overraskelse.

## Familier som mangler bilde

Cenika (ville fått bilde med én ny rad i `PRODUCT_FAMILY_IMAGES` + en fil):

- **IceFix 20W** (frostsikring rør, 27 artikler)
- **MultiPipe 10** (27 artikler)
- **FlexFoil-tilbehøret:** tilkoblingsklemme AMP (CVA54124), Kapton Disc (CVA54214), lerretstape (CVA54211), vulk tape (CVA54213), plastfolie (CVA54212), dobbeltsidig tape (CVA54210), FlexFoil tang (CVA55200), RKK-kabel (CVA54120–54123)
- **Kabeltilbehøret:** stålnett (CVA10900) og resten av `CABLE_ACCESSORIES` (strips CV087193 har ikke CVA-nummer og må i så fall kobles på eget art.nr)
- **InSnow 20T / 40T** hvis de skal skilles fra 30T (se spørsmål 4)

Andre leverandører (får ikke bilde i dag, og regelen «bare Cenika» må utvides hvis de skal ha det):

- **Aluboard** rett plate og vendeplate (Varmecomfort)
- **FLXHEAT 3 mm 8 W/m** (Varmecomfort)
