# 280 – valg tatt underveis, og spørsmål

1. **Hele dashbordet følger 1800 px i appen, ikke bare tabellen.** Logoen, knappene, Nøkkeltall/Snarveier/Verktøy
   og fanene er midtstilt fra før og ser like ut – de står bare midt på en bredere flate. Søkefeltet og streken
   under fanene strekker seg like bredt som tabellen, så venstre- og høyrekanten er felles. Alternativet (bare
   tabellen bred, resten på 1280) ga to ulike kanter rett over hverandre. Se `etter-app-2560-lys.png`.
   Åpner du Nøkkeltall, legger kortene seg midt på som før. Vil du ha toppen smalere enn tabellen?

2. **1800 px er forslaget ditt, og står ett sted** (`--dash-max-w-app` i CSS-blokken «280»). På skjermen din
   (2540 px) blir det ca. 370 px luft på hver side. Vil du ha mer (2000? hele bredden?), er det ett tall.

3. **Type, Status og Oppdatert er låst til innholdet også i nettleserfanen.** Det var nødvendig for at ekstra
   plass skal gå til Firma og Prosjekt i appen, og jeg lot regelen gjelde begge steder (én regel, ikke to).
   I en fane på 1280 er det nesten ingen plass til overs, så forskjellen der er bare de ca. 77 px «Av» frigjør:
   de går til Firma og Prosjekt. Målt på lista di: før var tabellen 35 px bredere enn plassen (datoen i
   «Oppdatert» var kuttet bak ikonene, se `foer-fane-1920-lys-liste.png`); nå går den akkurat opp.

4. **Har du (eller Fredrik) allerede dratt i en kolonne, endres ingenting av bredden.** Da gjelder de lagrede
   breddene som før (277), også for «Av» – bare overskriften er ny. I appen havner den ekstra plassen da i det
   tomme feltet foran ikonene (spørsmål 2 i `docs/277/SPØRSMÅL.md`). «Tilbakestill kolonner» i Verktøy gir det
   nye standardoppsettet. Skal lagrede bredder strekkes når vinduet er bredere enn da de ble lagret?

5. **«Av»-kolonnen er 44 px**, lik minstebredden kolonnen alt hadde for dra (277). Initialer på fire bokstaver
   får plass uten «…» (prøvd i testen).

6. **Kundebedrifter som logger inn i en installert app får også 1800 px.** Prompten unntar kundeflatene
   (`?present=`, `?kunde=`, `?forslag=`, `?invite=`) og innebygd visning; en innlogget kundebruker ser den
   vanlige prosjektlista og følger samme regel som dere. Si fra om de skal holdes på 1280.

7. **Ikke prøvd i en ekte installert app.** Headless Chrome kan ikke settes i app-modus (målt: nettleseren tar
   imot kommandoen, men siden ser fortsatt «fane»). Bildene merket «app» er tatt med iOS-klassen, som har
   nøyaktig samme CSS-regel (testen sjekker at de to reglene er like). Selve `@media`-treffet i en installert
   app må du se selv: åpne appen på den store skjermen.
