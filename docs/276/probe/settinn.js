// 276: setter innholdet i en tekstfil inn i index.html FØR en linje som er nøyaktig lik ankeret (må finnes én gang).
//   node -e ' require("./docs/276/probe/settinn.js") ' <tekstfil> <ankerfil>
const fs = require("fs");
const [, tekstFil, ankerFil] = process.argv;
const tekst = fs.readFileSync(tekstFil, "utf8"), anker = fs.readFileSync(ankerFil, "utf8").replace(/\n+$/, "");
const l = fs.readFileSync("index.html", "utf8").split("\n");
const treff = l.map((x, i) => x === anker ? i : -1).filter(i => i >= 0);
if (treff.length !== 1) { console.error("ankeret finnes " + treff.length + " ganger"); process.exit(1); }
l.splice(treff[0], 0, ...tekst.replace(/\n$/, "").split("\n"));
fs.writeFileSync("index.html", l.join("\n"));
console.log("satt inn", tekst.split("\n").length, "linjer før linje", treff[0] + 1);
