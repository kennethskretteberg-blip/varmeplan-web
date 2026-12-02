// 245: legger 245 øverst i endringsloggen og foran «Sist gjort» / «Neste steg» i STATUS.md.
const fs = require("fs");
const kort = "PDF-materiallista har fått et lite produktbilde foran navnet, ett per produktfamilie: seks bilder i ny mappe `produktbilder/` (400 px JPEG, 80 kB til sammen) for InFloor, EcoMat, FlexFoil, InSnow kabel, InSnow 300T matte og underlagsplata CVA54206. Koblingen ligger ett sted, `PRODUCT_FAMILY_IMAGES`: varmeprodukter på produkttype (kategoriens `module_type`) + familienavnet først i navnet, underlagsplata på art.nr; tilbehør har ingen produkttype og kan bare treffe på art.nr, så FlexFoil-tape, -klemme, -plastfolie og Kapton får aldri foliebildet; bare Cenika (art.nr `CVA` + siffer, og leverandørnavnet må være Cenika når det er satt – `supplier_id` er tom på flere Cenika-produkter). Bildet ligger i en boks på 14 × 9 mm (hele bildet, sentrert), rader med bilde er 10,5 mm høye med teksten midt på, rader uten bilde 5 mm som før. Bildekolonnen er fast for hele lista når prosjektet har et bilde; da er Lev.art.nr 20 mm og El.nr 17 mm, og produktnavnet kortes ikke mer enn før. Bildene lastes før PDF-en bygges og legges inn én gang per familie; uten nett eller ved feil lages PDF-en som før, uten melding. Typisk folieprosjekt (8 sider): 360,7 → 380,2 kB. `sw.js` og `vercel.json` urørt; Vercel ikke prøvd (ikke pushet). Romsider, Tilbud, Excel, Visma/GBAO10 og skjermen urørt. Ny `_productImagesRegressionTest245` 53/53; suiten 111 tester, de 110 gamle like med HEAD (samme åtte røde uten innlogging, ingen nye).";
let e = fs.readFileSync("docs/endringslogg.md", "utf8");
const anker = "## 246 — ";
if (e.split(anker).length !== 2 || e.includes("## 245 — ")) throw new Error("endringslogg: anker");
e = e.replace(anker, "## 245 — Små produktbilder i materiallista i PDF-en (02.12.2026, `HASH245`, `main`, ikke pushet, ingen SQL)\n\n" + kort + " Familier uten bilde (IceFix, MultiPipe, tilbehøret, Aluboard/FLXHEAT) står i `docs/245/SPØRSMÅL.md`. Se `docs/245/RAPPORT.md`.\n\n" + anker);
fs.writeFileSync("docs/endringslogg.md", e);
let s = fs.readFileSync("STATUS.md", "utf8");
const a1 = "- **Sist gjort:** ", a2 = "- **Neste steg:** ";
if (s.split(a1).length !== 2 || s.split(a2).length !== 2) throw new Error("STATUS: anker");
s = s.replace(/- \*\*Sist oppdatert:\*\* .*/, "- **Sist oppdatert:** 02.12.2026");
s = s.replace(a1, a1 + "245 Små produktbilder i materiallista i PDF-en (`main`, committet `HASH245`, ikke pushet, ingen SQL): " + kort + " Se `docs/245/RAPPORT.md`. Før det: ");
s = s.replace(a2, a2 + "Kenneth lager PDF av et folieprosjekt og et kabelprosjekt, ser på materiallista, og svarer på `docs/245/SPØRSMÅL.md` (fast bildekolonne eller bare der det finnes bilde; brede InSnow-bilder ser lave ut; bildene også i forhåndsvisningen; egne bilder for InSnow 20T/40T; smalere Lev.art.nr/El.nr-kolonner; skaffe bilder til IceFix, MultiPipe og tilbehøret). Etter push: se at `https://varmeplan.no/produktbilder/infloor.jpg` åpner. Deretter: ");
fs.writeFileSync("STATUS.md", s);
console.log("ok");
