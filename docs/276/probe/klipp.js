// 276: sletter linjene fra..til (1-basert, begge med) i en fil. Uten "ja" som siste argument vises bare
// første og siste linje som ville blitt slettet.
//   node -e ' require("./docs/276/probe/klipp.js") ' <fil> <fra> <til> [ja]
const fs = require("fs");
const [, fil, fra, til, ja] = process.argv;
const l = fs.readFileSync(fil, "utf8").split("\n");
const a = Number(fra), b = Number(til);
console.log("FØR   " + (a - 1) + ": " + (l[a - 2] || "").slice(0, 150));
console.log("FRA   " + a + ": " + (l[a - 1] || "").slice(0, 150));
console.log("TIL   " + b + ": " + (l[b - 1] || "").slice(0, 150));
console.log("ETTER " + (b + 1) + ": " + (l[b] || "").slice(0, 150));
if (ja === "ja") { l.splice(a - 1, b - a + 1); fs.writeFileSync(fil, l.join("\n")); console.log("slettet", b - a + 1, "linjer"); }
