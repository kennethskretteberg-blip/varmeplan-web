# 245 – Små produktbilder i materiallista (PDF)

02.12.2026 · `main` · commit `HASH245` · ikke pushet · ingen SQL

## Hva som er endret

PDF-ens materialliste har fått et lite bilde foran produktnavnet på rader der produktfamilien har bilde. Ingenting annet er rørt: romsidene, Tilbud-sida, Excel, Visma/GBAO10 og skjermvisningen er som før.

- **Bildene** ligger i `produktbilder/` (seks JPEG, 400 px brede, kvalitet 80, 5–23 kB, 80 kB til sammen). Originalene i Cowork-mappa er bare lest.
- **Boksen** er 14 × 9 mm. Hele bildet vises, uten beskjæring eller strekk, sentrert på hvit bunn. Rader med bilde er 10,5 mm høye (før 5 mm), og teksten står midt på bildet. Rader uten bilde er 5 mm som før og får ingen ramme.
- **Bildekolonnen er fast** for hele lista når prosjektet har minst ett bilde, så alle navn starter på samme sted (`etter-folie.png`). Alternativet er vist i `etter-folie-variantB.png` – se spørsmål 1.
- **Kolonnene** får fortsatt plass på A4 stående. Med bilder: Lev.art.nr 24 → 20 mm, El.nr 20 → 17 mm, Antall/Enhet/Areal står der de sto. **Produktnavnet kortes ikke mer enn før** (74 mm, mot ca. 70 mm brukt av 46 tegn). Lengste navn i katalogen er 44 tegn og lengste art.nr 8 tegn (337 artikler målt), og ingen navn ble kortet i de tre prøve-PDF-ene.
- **Uten bilde** (ingen familie med bilde i prosjektet, uten nett, 404, feil filtype, eller mer enn 4 s ventetid): PDF-en lages som før 245, med de gamle kolonnebreddene, uten melding og uten stopp.
- Bildene lastes ferdig før PDF-en bygges, og bare de familiene prosjektet bruker. Hvert bilde legges inn **én gang per familie** og brukes om igjen på radene.

## Koblingen produkt → bilde

Ett sted: tabellen `PRODUCT_FAMILY_IMAGES` (i `index.html`, blokken «245 · PRODUKTBILDER I MATERIALLISTA»). Ny familie = én rad + én fil.

| Bilde | Regel |
|---|---|
| `infloor.jpg` | kabel + navn som begynner med InFloor |
| `ecomat.jpg` | matte + EcoMat |
| `flexfoil.jpg` | folie + FlexFoil |
| `insnow-kabel.jpg` | kabel + InSnow (20T, 30T, 40T, også 400 V) |
| `insnow-300t-matte.jpg` | matte + InSnow |
| `underlagsplate-cva54206.jpg` | art.nr `CVA54206` |

- **Produkttypen** er kategoriens `module_type` (cable / mat / foil). Familienavnet må stå først i produktnavnet som eget ord, og også i `product_family` når feltet er satt.
- **Tilbehør har ingen produkttype**, så det kan bare treffe en art.nr-rad. Derfor får tape, klemme, plastfolie, Kapton og RKK aldri foliebildet, selv om de heter «FlexFoil …».
- **Bare Cenika:** art.nr må begynne med `CVA` + siffer, **og** er leverandørnavnet (`supplier`) satt, må det være Cenika. Jeg valgte art.nr-prefikset som hovedregel fordi `supplier_id` er tom på flere Cenika-produkter (InSnow 300T, IceFix, MultiPipe – de legges inn i klienten), mens alle Cenika-artikler i katalogen har `CVA`-nummer og ingen andre har det. Leverandørnavnet er ekstra sikring hvis en annen leverandør skulle få et `CVA`-nummer.

## PDF-størrelse

| Prosjekt | Før | Etter | Bilder i fila |
|---|---|---|---|
| Typisk: folie, 3 rom, forside + oversikt + romsider + materialliste (8 sider) | 360,7 kB | 380,2 kB (+19,5 kB) | 2 nye |
| Bare materiallista – InFloor (4 kabler) | 8,9 kB | 32,7 kB | 1 (4 rader) |
| Bare materiallista – folie + underlagsplate + tilbehør | 12,9 kB | 32,4 kB | 2 (4 rader) |
| Bare materiallista – InSnow kabel + matte | 8,3 kB | 30,1 kB | 2 (5 rader) |

Verste fall er alle seks familiene i ett prosjekt: ca. 80 kB ekstra, uansett antall rader.

Skjermbilder av materiallista: `foer-infloor.png` / `etter-infloor.png`, `foer-folie.png` / `etter-folie.png`, `foer-insnow.png` / `etter-insnow.png`, og `etter-folie-variantB.png`. PDF-ene ligger i `probe/`.

## Vercel og service-worker

- **Vercel:** repoet har ingen byggesteg og ingen `.vercelignore`, så `produktbilder/` serveres som en vanlig statisk mappe, slik `icons/` gjør. `vercel.json` trengte ingen endring. **Ikke prøvd på varmeplan.no** (ingenting er pushet) – se spørsmål 8.
- **`sw.js`:** behandler bare sidenavigasjon; bilder går urørt forbi. Ingen endring. Jeg har ikke lagt til caching for bruk uten nett: service-workeren eier bevisst ingen cache, og appen kan uansett ikke åpne et prosjekt uten nett. Nettleserens vanlige cache holder bildene mellom eksportene.

## Test

- Ny `_productImagesRegressionTest245`: **53/53**. Den sjekker de seks familiene, at FlexFoil-tilbehøret (tape, klemme, plastfolie, Kapton) og alt annet tilbehør unntatt underlagsplata er uten bilde, annen leverandør (også med CVA-nummer eller samme navn), nesten-treff («InFloorPlus», FlexFoil-navn på en kabel), den ekte katalogen, boksen for 1200 × 342 og 1200 × 936, at PDF-en lages uten feil når bildene ikke kan lastes (fire måter), og at 5 rader med bilde gir 3 bilder i fila.
- Hele suiten (`docs/245/probe/alle.mjs`): 111 tester, 103 grønne. De 110 gamle er like med HEAD test for test. De samme åtte er røde uten innlogging, på HEAD og nå; ingen nye.

## Merknader

- En annen økt committet 246 (`fb2bda0`, garantiportalen) i samme arbeidskopi mens jeg jobbet. Sammenligningen over er gjort mot den committen, og 245-committen har bare 245-linjene.
- Originalbildene lå utenfor mappa økta har tilgang til med vanlige verktøy; de ble lest med `node` (bare lesing) og krympet i headless Chrome (`probe/krymp.mjs`).
- Forhåndsvisningen i PDF-dialogen viser materiallista uten bilder (skjermen skulle ikke røres).
- Åtte valg og lista over familier uten bilde står i `SPØRSMÅL.md`.
