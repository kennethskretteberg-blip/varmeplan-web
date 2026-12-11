// 276: bytter hele linjer etter linjenummer. Patch-fila har blokker
//     @@@ LINJE <fra> <til> <tekst som linje <fra> må inneholde>
//     …ny tekst (kan være tom = linjene slettes)…
//     @@@ SLUTT
// Linjenumrene gjelder fila slik den er FØR patchen (blokkene brukes nedenfra og opp).
// Alt-eller-ingenting: stemmer ikke kontrollteksten i én blokk, skrives ingenting.
//   node -e ' require("./docs/276/probe/linje.js") ' <patchfil> <målfil>
const fs = require("fs");
const [, patchFil, maalFil] = process.argv;
const patch = fs.readFileSync(patchFil, "utf8");
const l = fs.readFileSync(maalFil, "utf8").split("\n");
const re = /^@@@ LINJE (\d+) (\d+) (.*)\n([\s\S]*?)^@@@ SLUTT$/gm;
const blokker = []; let m;
while ((m = re.exec(patch))) blokker.push({ fra: +m[1], til: +m[2], sjekk: m[3], ny: m[4].replace(/\n$/, "") });
if (!blokker.length) { console.error("ingen blokker"); process.exit(1); }
for (const b of blokker) if (!(l[b.fra - 1] || "").includes(b.sjekk)) { console.error("LINJE " + b.fra + " inneholder ikke: " + b.sjekk + "\n  har: " + (l[b.fra - 1] || "").slice(0, 160)); process.exit(1); }
blokker.sort((a, b) => b.fra - a.fra);
for (const b of blokker) l.splice(b.fra - 1, b.til - b.fra + 1, ...(b.ny === "" && true ? (b.tom ? [""] : []) : b.ny.split("\n")));
fs.writeFileSync(maalFil, l.join("\n"));
console.log("byttet", blokker.length, "blokker i", maalFil);
