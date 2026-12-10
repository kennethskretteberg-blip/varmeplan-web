# 275 – Spørsmål og valg jeg tok

Jeg valgte og gikk videre. Si fra om noe skal være annerledes.

1. **Menyvalget «På denne maskinen» vises nå for alle som kan bruke offline.** Før: bare når noe var tatt med.
   Uten dette fantes ingen vei til valget. Lageret åpnes ikke, og ingenting lagres, før noe er slått på.
2. **Anslaget er et snitt, ikke en måling.** Størrelsen på `data` kan ikke leses fra serveren uten SQL. Det som
   alt ligger på maskinen, telles nøyaktig; resten regnes som 350 kB per prosjekt (målt snitt for de 247 aktive:
   372 kB). Vil du ha nøyaktig tall, trengs en liten SQL-funksjon – ikke laget.
3. **Valget står etter utlogging.** Synkede kopier fjernes ved utlogging som før; ved neste innlogging hentes alt
   på nytt (ca. ett minutt). Alternativ: spørre på nytt hver gang.
4. **Hentede prosjekter har ikke merket «På denne maskinen» i lista** og listes ikke ett for ett i panelet
   (bare en linje med antallet). De med usendte endringer vises som vanlig.
5. **«Fjern fra denne maskinen» mens «alle (aktive)» står på** sletter ikke kopien: den slutter bare å være
   valgt ut (merket ditt fjernes), og du får beskjed.
6. **Bare den aktive bedriften.** Er du med i to bedrifter, hentes den du står i. Kopier fra den andre røres ikke.
7. **Et prosjekt du har valgt ut selv, fjernes ikke når det arkiveres** (bare hvis det slettes eller tilgangen
   forsvinner, som før 275).
8. **200 MB ledig er grensen** for å stoppe hentingen. Tallet er mitt.
9. **En tom liste fra serveren fjerner ingenting**, og heller ikke en økt som ikke er gyldig. Følgen: slettes
   bedriftens aller siste prosjekt, blir kopien liggende til du bytter valg.
10. **Startes appen uten nett, begynner hentingen først når siden lastes på nytt med nett** (ikke i det nettet
    kommer tilbake). Synken av dine egne endringer går som før med en gang.
11. **Er bare navn, status eller kunde endret** (ikke tegningen), oppdateres raden på kopien uten at innholdet
    hentes på nytt.
12. **`docs/claude/CLAUDE.md`** (den gamle sikkerhetskopien) er ikke oppdatert; den var alt bak.
