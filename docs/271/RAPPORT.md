# 271 – Ny logo i Varmeplan web (Standard 01)

09.12.2026, `main`, én commit («271: ny logo (Standard 01) …», hashen står i `STATUS.md` og `docs/endringslogg.md`).
Ikke pushet. Ingen SQL. Designmappa er bare lest; alt er kopiert inn i repoet.

## Hva som er endret

**Filer inn i repoet** (`docs/271/probe/kopier.mjs`, sha256 i `kopier.json`):
- `logo/`: `light_med-undertekst.svg`, `light_uten-undertekst.svg`, `dark_med-undertekst.svg`,
  `dark_uten-undertekst.svg`, `light_ikon.svg`, `dark_ikon.svg`, og `light_uten-undertekst_1200px.png` (til PDF).
  Alle er byte for byte like originalene.
- `icons/`: `favicon.svg` (= `light_ikon.svg`), `favicon.ico` (16/32/48/64), `favicon-16.png`, `favicon-32.png`,
  `icon-192.png`, `icon-512.png` – kopiert uendret. `apple-touch-icon.png` (180 px) og `icon-maskable-512.png`
  er laget fra `appikon_ios_heldekkende.svg` (heldekkende #16324F, merket innenfor den trygge sonen på 80 %).
- Fjernet: `icons/varmeplan.svg`, `varmeplan-maskable.svg`, `preview-48.png`, `preview-full-16.png`,
  `preview-full-32.png`, og `docs/pwa/ikon-forhandsvisning.html` (det eneste som viste til dem).

**Manifestet:** `theme_color` #16324F, `background_color` #F6F8FB, og `apple-touch-icon.png` lagt til i ikonlista.

**Luft i skjemaene på innloggingskortet** (innlogging, registrering steg 1 og 2, glemt passord, nytt passord,
invitasjonskode): felt → neste etikett 18 px (før 0), siste felt → knappen 26 px (før 0; 14 i «Glemt passord»).

## Stedene logoen eller merket er byttet

| Sted | Før | Nå |
|---|---|---|
| Faneikon, app-ikon, Apple-ikon (`icons/`, `<head>` i `index.html` og `admin.html`, `personvern`) | turkis V på svart | mørkeblå flis med kabel og oransje prikk |
| Innloggingskortet (`#auth-screen`) | teksten «Varmeplan» + undertekst | lys logo med undertekst, 342 px (mørk i mørkt tema); skjult `<h1>` «Varmeplan» |
| Prosjektlista (toppen av `#project-list-screen`) | teksten «Varmeplan» + undertekst | lys logo med undertekst, 360 px |
| «Hva ønsker du å prosjektere?» (`#module-screen`) | teksten «Varmeplan» | logo uten undertekst, 180 px |
| Verktøylinja (`#topbar .tb-logo`, også `_applyAppBranding` med bedriftslogo foran) | turkis tekst «Varmeplan» | logo uten undertekst, 180 × 33 px; mørk variant i mørkt tema; ikonet alene under 1360 px vindusbredde. Ingen klikkhandling, som før |
| Bedriftens logo-innstilling (forhåndsvisningen «[logo] Varmeplan») | turkis tekst | logoen |
| PDF-forsiden (`exportPDF`) | grå tekst «VARMEPLAN» | logoen (PNG, 12 mm høy). Lastes den ikke, står teksten som før |
| Forhåndsvisningen av PDF-forsiden i eksportdialogen | turkis tekst «VARMEPLAN» | logoen |
| «Varmeplan trenger internett» (`sw.js`) | turkis tekst (#22d3ee) | mørk logo, innebygd som SVG |
| `admin.html`: sidemenyen og de to innloggingskortene | turkis tekst «Varmeplan» | mørk logo (overskriften «Varmeplan Admin» står) |
| `personvern/index.html`: topplinja | turkis tekst «Varmeplan» | lys logo, lenke til `/` som før |

**Ikke endret, med vilje:**
- Kundesiden (`?kunde=`) og presentasjonen (`?present=`) har ikke noe Varmeplan-merke i dag (målt: 0 synlige
  logoer, verktøylinja er skjult). Bare faneikonet er nytt der. «Lenken er avsluttet»-siden har heller ikke merke.
- `#22d3ee` står igjen overalt der den er UI-farge (aksent i mørkt tema, knappen «Prøv igjen», tegnefarger).
  Den eneste bruken som logofarge utenom ikonfilene var «trenger internett»-siden.
- `theme-color` i `<head>` følger fortsatt appens tema.
- Den lille teksten «Varmeplan» under bedriftens logo på PDF-sidene 2 og utover (`_pdfStampBranding`).

**Offline:** `FILER` i `sw.js` har nå de sju filene i `logo/` og alle ikonene som brukes; `/logo/` regnes som
programfil. Ingen gammel ikonfil sto i lista. `CLAUDE.md` har fått avsnittet «Logo og ikoner (271)».

## Kontroll

- **`_logoRegressionTest271`: 46/46.** Ikonfilene og størrelsene, de heldekkende ikonene piksel for piksel,
  manifestet, logoen og skjult `<h1>` på innlogging, lys/mørk, luften i alle seks skjemaene, verktøylinja,
  PDF-logoen, ingen henvisning til fjernede filer, og fillista i `sw.js`.
- **Hele suiten** (uten innlogging, fersk prøvetjener, `docs/271/probe/alle-etter.json`) mot kjøringen fra 270
  på koden før endringen: 122 → 123 tester, **8 røde før og de samme 8 etter**, alle 122 gamle tester med
  nøyaktig samme svar, 6004 → 6050 deltester.
- Én gammel test er rettet: `_productImagesRegressionTest245` telte alle bilder i PDF-en og ble rød (52/53) da
  forsiden fikk logo. Den hopper nå over logoen (53/53).
- **Skjermbilder** i `docs/271/`, `foer-*.png` og `etter-*.png`: innlogging (også mobil, registrering, glemt
  passord), prosjektlista, verktøylinja (lys, mørk, 1024 px), kundesiden, PDF-forsiden, «trenger internett»,
  admin, personvern og faneikonet i 16 og 32 px forstørret 12 ganger. Lages med `docs/271/probe/bilder.mjs`.

**Ikke prøvd:** installert app (oppstartsskjerm og tittellinje med de nye manifestfargene), iPhone-hjemskjerm,
Windows-oppgavelinje, og faneikonet i en vanlig Chrome/Safari/Firefox-fane. Offline er prøvd med regresjonstesten
(fillista og at filene finnes), ikke med ende-til-ende-prøvene fra 265–270. Admin innlogget (sidemenyen) er ikke
sett på bilde – bare innloggingskortet.

Valg og spørsmål: `SPØRSMÅL.md` (14 punkter; viktigst 1, 2, 5 og 6).
