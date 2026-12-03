# 249 — Side for å sette nytt passord (fra «Glemt passord»-e-post)

03.12.2026 · `main` · ikke pushet · ingen SQL · ingen Edge Function

## Kort sagt

- Skjemaet for nytt passord **fantes** (fra 169, «Velkommen — velg passord»). Det tok alt imot
  `type=recovery`. Det som manglet var «Glemt passord?» i web, kvitteringen etterpå, og plass på
  smal skjerm.
- **Adressen appen skal bruke i `redirectTo`: `https://varmeplan.no/?nyttpassord=1`**
- Ny test `_nyttPassordRegressionTest249` 51/51. Suiten: 112 tester, de 111 gamle like med
  HEAD (samme åtte røde uten innlogging, ingen nye).

## STEG 0 — målt før endring

| Spørsmål | Funn |
|---|---|
| `resetPasswordForEmail` | 0 treff. «Glemt passord» fantes ikke i web. |
| `PASSWORD_RECOVERY` | 0 treff. Web lytter ikke på hendelsen. |
| `type=recovery` | Fantes. `_velkommenDecide` (169) leser hashen ved sidelasting, før supabase-js tømmer den, og viser `#auth-setpw-form` med tittelen «Velg nytt passord». |
| `updateUser` | Fantes. `_velkommenSubmit` kaller `updateUser({ password, data: { password_set: true } })`, minst 8 tegn, to like felt. |
| Invitasjonslenken | `opprett-kundebruker` sender `redirectTo: https://varmeplan.no/?velkommen=1`. Samme skjerm, samme mekanisme. |
| Vercel | `vercel.json` har én redirect (`/romtegner.html` → `/`) og to header-regler. Ingen `cleanUrls`, ingen omskrivinger. Alt serveres fra `index.html` på `/`. En egen sti (`/nytt-passord`) ville krevd en ny regel, så adressen er `/` med en parameter. |
| Flyt | Verken web eller app setter `flowType`, altså standard (implicit). Lenken kommer da tilbake med `#access_token=…&type=recovery`, som er det skjermen leser. |

Avvik fra prompten: prompten antok at siden kanskje ikke fantes. Den fantes, så 249 bygger på den
i stedet for å lage en ny.

## Endret (bare `index.html`)

1. **«Glemt passord?»** under «Logg inn»-knappen. Åpner et lite skjema: e-post og «Send lenke».
   E-posten fra innloggingsfeltet følger med. Kaller
   `resetPasswordForEmail(epost, { redirectTo: 'https://varmeplan.no/?nyttpassord=1' })`. Adressen
   bygges på `_PUBLIC_BASE_URL` som alle andre utgående lenker, også fra localhost.
   Svaret er det samme enten kontoen finnes eller ikke: «Finnes det en konto med …, har vi sendt en
   lenke dit.» For mange forsøk gir «Vent et minutt og prøv igjen.»
2. **Kvittering etter lagret passord** når brukeren kom fra «Glemt passord»: «Passordet er endret.
   Du kan nå logge inn i appen og på varmeplan.no.» med knappen «Fortsett til Varmeplan». Før gikk
   skjermen rett inn i tegneprogrammet. Invitasjon (169) går fortsatt rett inn.
3. **`?nyttpassord=1`** i adressen. Den viser aldri skjemaet alene (et bokmerke skal ikke spørre om
   nytt passord). Den brukes til to ting: en utløpt lenke gir «Trykk «Glemt passord?» for å få en
   ny» i stedet for «Be om en ny invitasjon», og en omlasting midt i skjemaet beholder
   «nytt passord»-teksten. Parameteren fjernes fra adressen når passordet er lagret.
4. **Smal skjerm:** `.auth-card` var fast 440 px bred med 48 px luft. Nå er den aldri bredere eller
   høyere enn vinduet, og under 520 px er lufta mindre og feltene 16 px (iPhone zoomer inn på felt
   under 16 px). Gjelder alle skjemaene på innloggingsskjermen.
5. **Feil rettet underveis:** merket «passord mangler» (localStorage) ble bare ryddet ved innlogging
   for inviterte kontoer. En bruker som ba om nytt passord, åpnet lenken, lukket fanen og så logget
   inn med det gamle passordet, ville blitt spurt om nytt passord ved neste sidelasting. Merket
   ryddes nå ved hver innlogging med passord.
6. Ny melding når økta er borte ved lagring: «Lenken er utløpt. Gå til innloggingen og trykk
   «Glemt passord?» for å få en ny.»

Urørt: `vercel.json`, `sw.js`, Edge Functions, `admin.html`, innebygd visning i appen (`?embed=app`).

## Supabase — må stå riktig (ikke sjekket, kan ikke ses herfra)

- **Authentication → URL Configuration → Redirect URLs** må dekke
  `https://varmeplan.no/?nyttpassord=1`. Står mønsteret `https://varmeplan.no/**` der (prompten sier
  det trolig ble lagt inn 03.11), er adressen dekket.
  Mangler adressen, sender Supabase brukeren til Site URL uten parameteren. Skjemaet vises likevel
  (hashen har `type=recovery`), men en utløpt lenke gir da invitasjonsteksten.
- **Email Templates → Reset Password** er engelsk som standard. Bør skrives på norsk. Lenken i malen
  må være `{{ .ConfirmationURL }}`.

## Tester

`_nyttPassordRegressionTest249` 51/51:

- A (10): når skjemaet vises, utløpt lenke, rydding av adressen.
- B (18): ulike passord → feil og intet kall; 7 tegn → feil og intet kall; tomt → feil; serveren
  avviser → norsk melding; riktig → ett kall til `updateUser` med passordet og `password_set`;
  kvitteringen har teksten fra prompten; appen åpnes ikke av seg selv; «Fortsett» går inn.
- C (2): invitasjon går rett inn som før.
- D (13): «Glemt passord?» står under innloggingen; tom og ugyldig e-post avvises uten kall;
  riktig kall med `redirectTo`; kvitteringen røper ikke om kontoen finnes.
- E (5): kortet og «Lagre»-knappen ligger innenfor vinduet; CSS-reglene for smal skjerm finnes og
  står i riktig rekkefølge.
- F (3): ingen logg av passord, ingen servernøkkel, merket ryddes ved innlogging.

`_velkommenRegressionTest` (169) 23/23 som før.

Målt i headless Chrome på 360 × 640 og 1400 × 900 (`docs/249/probe/smal.json`): på alle seks
skjermene (innlogging, glemt passord, nytt passord, nytt passord med feil, kvittering, registrering
steg 2) ligger kortet og alle knapper og felt innenfor vinduet, og siden ruller ikke sidelengs.
Kortet er 336 px bredt på 360 px skjerm. Skjermbilder: `docs/249/smal-*.png` og `bred-*.png`.
Bredden før endringen er ikke målt i nettleser; den er lest av CSS-en (fast 440 px).

Hele suiten (`docs/249/probe/alle.mjs`, sammenlignet med `docs/249/probe/sammenlign.js`):

| | Tester | Grønne | Røde | Deltester |
|---|---|---|---|---|
| Før (målt på `2fa22f9`; `index.html` er uendret derfra til HEAD `9a41520`) | 111 | 103 | 8 | 5212 |
| Nå | 112 | 104 | 8 | 5263 |

De åtte røde er de samme som før, med samme tall: `_prosjektlaasRegressionTest` 66/67,
`_kundeforslagRegressionTest` 270/271, fem `_geo…`-tester som kaster, og `_takRegressionTest216`
56/58. Alle 111 gamle tester gir nøyaktig samme resultat som før.

Første kjøring av suiten viste **én ny rød**: `_kundelenkeRegressionTest` 329/330 («ingen utgående
lenke bygges på location.origin»). Jeg hadde bygd `redirectTo` på `location.origin`. Rettet til
`_PUBLIC_BASE_URL` (én linje). Deretter er `_kundelenkeRegressionTest` (330/330),
`_nyttPassordRegressionTest249`, `_velkommenRegressionTest` og `_takRegressionTest216` kjørt på
nytt. Resten av suiten er ikke kjørt en gang til etter den ene linja.

## Ikke prøvd

- **Ekte e-post.** Ingen e-post er sendt og ingen ekte lenke er åpnet. Testen bruker en stubb for
  Supabase. Hele runden (be om lenke → e-post → åpne på telefon → nytt passord → logg inn i appen)
  må prøves av Kenneth etter push.
- iPhone og Android. Smal skjerm er målt i headless Chrome, ikke på telefon.

## Funn, ikke rettet

- Innloggingsskjermen har ingen luft mellom feltene og knappen. Gjelder alle skjemaene, også før 249.
- `curl` mot port 4000 og 9333 krevde godkjenning i denne økta. Portene ble i stedet bekreftet ved
  at CDP-harnessen fikk svar fra begge.
