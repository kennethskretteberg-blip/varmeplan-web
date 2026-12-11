# 279 – valg tatt underveis, og spørsmål

1. **Prosjekter lagret i Liste åpner nå faktisk i Liste.** Før 279 gjorde de det bare når tabellen tilfeldigvis
   sto igjen fra forrige prosjekt; i en nylastet side åpnet de i lerretet (chipen sa likevel «Liste»). Nå følger
   skjermen det som er lagret, slik 059 bestemte. Du kan derfor se prosjekter åpne i Liste som ikke gjorde det
   før. Det er riktig etter dataene. Vil du heller at et prosjekt alltid åpner i Lerret, og at Liste bare huskes
   mens prosjektet er åpent? Det er en liten endring, men en annen regel enn 059.

2. **Prosjekter som har fått valget lagret ved en feil, er ikke rettet.** Et prosjekt opprettet rett etter at
   et annet sto i Liste, arvet `partView {1:list}` og lagret det (hull 3 i rapporten). De kan ikke skilles fra
   prosjekter du selv satte til Liste, så jeg har ikke rørt dem. De åpner i Liste til du trykker «Lerret» én
   gang; da er det lagret. Hvor mange det gjelder, er ikke målt (krever innlogging mot databasen).
   Skal jeg telle dem, eller nullstille valget for alle prosjekter?

3. **Jeg rettet tre hull, ikke bare det du meldte.** De har samme årsak, og testen du ba om («B lagret i Liste →
   åpner i Liste», «ren listedel → alltid Liste», «Nytt prosjekt → Lerret») kunne ikke bli grønn uten.

4. **Én funksjon, tre kallsteder.** Jeg lot `_restoreProject` være som den er og la til `_partViewApply()`,
   i stedet for å sende åpningen gjennom `_enterPart`. `_enterPart` nullstiller også valg og velger første
   etasje, og `_restoreProject` åpner i den etasjen prosjektet ble lagret i. Det ville endret mer enn feilen.

5. **Et prosjekt åpner fortsatt i første del**, ikke i delen du sto i sist. Det er uendret. Visningen som
   brukes, er derfor første dels.

6. **Ikke prøvd:** innlogget mot ekte database, ekte flymodus / ekte kopi i IndexedDB (testen bruker et
   liksom-lager og kaller `_offAapneKopi`), gjenoppretting fra versjonshistorikken og «Importer fra fil»
   (begge går gjennom `_restoreProject`, men er ikke kjørt hver for seg).
