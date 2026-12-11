# 277 — valg jeg tok underveis

Ingen av disse stoppet arbeidet. Si fra hvis noen skal være annerledes.

1. **Standarden er som før.** Uten lagrede bredder legger tabellen seg ut selv, nøyaktig som før 277. Første
   gang du drar i et skille (eller dobbeltklikker), fryses alle kolonnene der de står på skjermen, og bare den
   du tok i, endres. Alternativet var faste standardbredder for alle; det ville endret lista for alle brukere.
2. **Plassen som blir til overs, havner foran handlingsikonene.** Ikonene står alltid inntil høyre kant. Gjør
   du kolonnene smale, blir det et tomt felt mellom «Oppdatert» og ikonene. Alternativet er at ikonene følger
   rett etter «Oppdatert» og det tomme feltet kommer til høyre for dem.
3. **Breddene er i piksler og like på alle maskiner.** På en mindre skjerm kan tabellen da måtte rulles
   sidelengs (som den alt gjør i dag når den er for bred); ikonene står fast til høyre. Alternativet er ett
   oppsett per maskin, men du ba om at det skulle følge brukeren.
4. **Minstebredder:** Firma 70, Prosjekt 110, Prosjektert av 44, Type 40, Status 80, Oppdatert 70 px. Største
   bredde er 900 px.
5. **Overskriften kortes også med «…»** når kolonnen er smalere enn overskriften («PROSJEKTERT …»). Ellers
   kunne «Prosjektert av», som bare viser initialer, ikke gjøres smalere enn ordet.
6. **«Tilbakestill kolonner» er en liten tekstlenke** under flisene i Verktøy, ikke en egen flis. Flisene der
   er kalkulatorer; dette er en innstilling.
7. **Smal skjerm = under 900 px, eller berøringsskjerm.** Der er håndtakene skjult, og de lagrede breddene
   brukes ikke: lista er som i dag. Breddene ligger urørt og gjelder igjen på bred skjerm.
8. **Status-kolonnen når breddene er satt:** «Tilbud 479908 · Ordre 797345» står på én linje og kortes med «…»
   (i dag brytes den over to linjer). Selve statusmerket kortes også («Tilbud …») hvis kolonnen er smalere enn
   det. Hold musa over cella for å se status, tilbudsnr. og ordrenr. I standardoppsettet er alt som i dag.
9. **Dobbeltklikk tilpasser til alle radene lista viser nå** (med gjeldende søk og filter), ikke bare dem som
   er innenfor vinduet. Overskriften regnes med.
10. **Håndtaket ligger på venstre side av skillet** (de siste 9 px av kolonnen til venstre). En tynn strek
    vises når musa er over overskriften, og blir turkis når du er på håndtaket.
11. **To maskiner samtidig:** den som lagrer sist, vinner. En bredde som er endret uten nett, vinner over
    profilen når siden lastes på nytt, og sendes når nettet er tilbake.
12. **«Oppdatert» har også fått hele teksten ved musepeker**, siden den kan kuttes når kolonnen er smal.
13. **En annen økt (278) endret `index.html` i samme arbeidskopi mens jeg arbeidet.** Se rapporten for hvordan
    committen er laget.
