# 251 — Personvernerklæring på varmeplan.no/personvern

03.12.2026 · `main` · ikke pushet · ingen SQL · ingen Edge Function

## Kort sagt

- Ny, egen side: **`personvern/index.html`**. Adresse: **`https://varmeplan.no/personvern`**.
- Teksten er utkastet fra Cowork, uendret. Siden er merket **«Utkast — ikke publisert»** i en gul
  boks øverst, og de fire **[KONTROLLER]**-merkene står på plass i teksten.
- Lenken «Personvern» er lagt inn to steder i web: nederst på innloggingskortet og i brukermenyen.
- Ny test `_personvernRegressionTest251` 16/16. Suiten: 113 tester, de 112 gamle like med 249
  (samme åtte røde uten innlogging, ingen nye).
- Siden er **ikke prøvd på Vercel** (ikke pushet).

## STEG 0 — målt før endring

| Spørsmål | Funn |
|---|---|
| «personvern» i `index.html` | 0 treff, som i måling 245. |
| Vercel | `vercel.json` har én viderekobling og to header-regler. Ingen `cleanUrls`, ingen omskrivinger. Ingen byggesteg: filene i repoet legges ut som de er. |
| `personvern.html` eller `personvern/index.html`? | Uten `cleanUrls` svarer `personvern.html` bare på `/personvern.html`. En mappe med `index.html` svarer på `/personvern`. `cleanUrls` ville også flyttet `/admin.html`, så den er ikke slått på. Valgt: mappe. |
| `sw.js` | Henter alltid fra nett ved navigasjon og lagrer ingenting. Den står ikke i veien for en ny side. Urørt. |
| Forhåndsvisningsserveren | `serve-varmeplan.js` sender alt uten filendelse til `index.html`. `/personvern` ville altså vist appen. Trengte en egen rute. |
| Skrift og farger | Inter (brødtekst) og Space Grotesk (logoen), lyst tema: bakgrunn `#f5f7fa`, kort `#ffffff`, tekst `#0f1729`, aksent `#0891b2`. |

## Endret

1. **`personvern/index.html`** (ny). Statisk side uten skript og uten innlogging. Samme skrift og
   farger som det lyse temaet i `index.html`. Logoen og «Til varmeplan.no» øverst går til `/`.
   E-postadressen og datatilsynet.no er gjort trykkbare. Tabellen er en vanlig tabell.
2. **Gul boks øverst:** «Utkast — ikke publisert», og linja «Punkter merket [KONTROLLER] er ikke
   bekreftet.» (fra boksen i utkastet). Boksen «UTKAST 02.12.2026 …» fra utkastet er tatt bort.
3. **«Sist oppdatert: [dato]»** til Kenneth publiserer.
4. **`<meta name="robots" content="noindex">`** så lenge siden er utkast.
5. **`vercel.json`:** én omskriving, `/personvern` → `/personvern/index.html`. Mappa skal svare på
   `/personvern` av seg selv; omskrivingen er lagt til for å være sikker.
6. **`serve-varmeplan.js`:** ny rute for `/personvern` og `/personvern/`, så siden kan vises lokalt.
7. **`index.html`:** lenken «Personvern» nederst på innloggingskortet (synlig på alle skjemaene
   der), og raden «Personvern» i brukermenyen rett over «Logg ut». Begge åpner siden i ny fane.
   Ny test `_personvernRegressionTest251`.

Urørt: `sw.js`, `admin.html`, Edge Functions, kundeflatene (`?kunde=`, `?present=`), innebygd
visning i appen (`?embed=app`).

### Slik fjerner Kenneth utkast-merkingen

Står også som kommentar øverst i `personvern/index.html`:

1. Bytt hvert `[KONTROLLER …]`-merke med riktig verdi (søk på `class="kontroller"`, fire steder).
2. Fjern blokken mellom «UTKAST-BOKS START» og «UTKAST-BOKS SLUTT».
3. Fjern linja `<meta name="robots" content="noindex">`.
4. Bytt `[dato]` med datoen.

## Sjekket

**`curl` ble nektet i denne økta** (krevde godkjenning, som i 249). Jeg har ikke gått rundt det med
en annen `curl`-form. Siden er i stedet sjekket på to måter, begge med verktøy løpet alt bruker:

- **Ruten `/personvern`** (`docs/251/probe/server.cjs`, resultat i `server.json`): starter en egen
  kopi av `serve-varmeplan.js` på port 4251 og spør den.

  | Adresse | Svar |
  |---|---|
  | `/personvern` | 200, `text/html`, personvernsiden (ca. 8 900 tegn) |
  | `/personvern/` | 200, personvernsiden |
  | `/personvern?x=1` | 200, personvernsiden |
  | `/personvern/index.html` | 200, personvernsiden |
  | `/` | 200, appen som før |
  | `/personvernx` | 200, appen som før |

- **Serveren som kjører på port 4000** ble startet før 251 og har ikke den nye ruten.
  `http://localhost:4000/personvern` viser derfor appen til serveren startes på nytt. Fila selv,
  `http://localhost:4000/personvern/index.html`, svarer den på, og det er den adressen som er målt
  i headless Chrome (`docs/251/probe/side.mjs`, resultat i `side.json`).

Målt i headless Chrome på 360 × 640 og 1400 × 900:

| | 360 × 640 | 1400 × 900 |
|---|---|---|
| Siden ruller sidelengs | nei | nei |
| Noe utenfor vinduet | nei | nei |
| Tabellen | får plass (300 px) | får plass |
| Brødtekst | 16 px Inter | 16 px Inter |
| Gul boks over overskriften | ja | ja |
| [KONTROLLER]-merker | 4 | 4 |
| Skript på siden | 0 | 0 |

Lenken på innloggingskortet er målt på fem skjemaer (innlogging, glemt passord, nytt passord,
registrering steg 1 og 2) i begge bredder: synlig og innenfor vinduet alle steder, og kortet
trenger ikke rulles. Menyen gir radene Innstillinger · Installer Varmeplan · **Personvern** ·
Logg ut.

Skjermbilder i `docs/251/`: `smal-1-topp.png`, `smal-2-hele-siden.png`, `smal-3-innlogging.png`,
og de samme med `bred-`.

## Tester

`_personvernRegressionTest251` 16/16:

- A (4): lenken står sist på innloggingskortet, går til `/personvern`, åpnes i ny fane.
- B (3): menyen har raden, den åpner `/personvern`, «Logg ut» er fortsatt sist.
- C (9): siden svarer med HTML, har riktig overskrift, ingen skript, viewport for telefon, hvert
  [KONTROLLER]-merke er uthevet, gul boks og `noindex` står så lenge et merke står igjen,
  kontaktadressen er med, lenke tilbake til varmeplan.no.

Testen krever ikke lenger boksen når siste merke er fjernet, så den blir grønn også etter at
Kenneth har publisert.

Hele suiten (`docs/251/probe/alle.mjs`, sammenlignet med `docs/251/probe/sammenlign.js`):

| | Tester | Grønne | Røde | Deltester |
|---|---|---|---|---|
| Før (249) | 112 | 104 | 8 | 5263 |
| Nå | 113 | 105 | 8 | 5279 |

Alle 112 gamle tester gir nøyaktig samme resultat som i 249. De åtte røde er de samme:
`_prosjektlaasRegressionTest` 66/67, `_kundeforslagRegressionTest` 270/271, fem `_geo…`-tester som
kaster, og `_takRegressionTest216` 56/58.

## Ikke prøvd

- **Vercel.** Ikke pushet. At mappa svarer på `/personvern` uten skråstrek på Vercel er lest av
  hvordan Vercel legger ut statiske filer, ikke målt. Kenneth åpner
  `https://varmeplan.no/personvern` etter push. Viser den appen i stedet for erklæringen, er det
  omskrivingen i `vercel.json` som ikke virker.
- iPhone og Android. Smal skjerm er målt i headless Chrome, ikke på telefon.
- Lenkene er ikke trykket på i en ekte nettleser med ny fane. Adressen og `target` er lest av siden.

## Funn, ikke rettet

Alle står også i `SPØRSMÅL.md` (28–32).

- **Nettsiden henter filer fra tjenester som ikke står i tabellen i erklæringen:** Google Fonts,
  jsDelivr, unpkg og youtube-nocookie. De får besøkerens IP-adresse. Personvernsiden selv henter
  bare skriften fra Google Fonts. Hører til merket «[KONTROLLER: gjelder også nettsiden?]».
  Teksten er ikke endret.
- **Teksten sier at kontoen kan slettes i appen** (Mer → Profil → Slett konto). Det finnes først
  når 253 er bygget og appen er ute.
- `curl` krever godkjenning i løpet. Prompten ba om `curl`; ruten er prøvd med Node i stedet.
