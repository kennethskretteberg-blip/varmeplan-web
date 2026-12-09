// 271: skriver endringsloggen og STATUS.md. Kjores en gang for committen (HASH271 star som plassholder) og en gang
// etterpa med hashen som siste argument.
import fs from "node:fs";
const hash = process.argv[process.argv.length - 1];
if (/^[0-9a-f]{7,40}$/.test(hash)) {
  for (const f of ["docs/endringslogg.md", "STATUS.md", "docs/271/RAPPORT.md"]) { const s = fs.readFileSync(f, "utf8"); fs.writeFileSync(f, s.split("HASH271").join(hash)); }
  console.log("satt inn", hash); process.exit(0);
}
const logg = fs.readFileSync("docs/271/probe/logg.txt", "utf8").trim();
let e = fs.readFileSync("docs/endringslogg.md", "utf8");
const anker = "\n---\n\n## 270 ";
if (e.split(anker).length !== 2) throw new Error("endringslogg-anker");
e = e.replace(anker, () => "\n---\n\n" + logg + "\n" + anker);
fs.writeFileSync("docs/endringslogg.md", e);
let s = fs.readFileSync("STATUS.md", "utf8").split("\n");
const sett = (felt, tekst) => { const i = s.findIndex(l => l.startsWith("- **" + felt + ":**")); if (i < 0) throw new Error(felt); s[i] = "- **" + felt + ":** " + tekst; };
sett("Sist oppdatert", "09.12.2026");
sett("Sist gjort", fs.readFileSync("docs/271/probe/sist.txt", "utf8").trim());
sett("Neste steg", fs.readFileSync("docs/271/probe/neste.txt", "utf8").trim() + " " + s.find(l => l.startsWith("- **Neste steg:**")).replace("- **Neste steg:** ", "Fra før (løp 263, gjelder fortsatt): "));
fs.writeFileSync("STATUS.md", s.join("\n"));
for (const f of ["logg.txt", "sist.txt", "neste.txt"]) fs.unlinkSync("docs/271/probe/" + f);
console.log("ok");
