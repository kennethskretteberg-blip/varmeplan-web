// 275: setter regresjonstesten (test.txt) inn i index.html, rett etter _offlineUiRegressionTest269.
const fs = require("fs");
let t = fs.readFileSync("docs/275/probe/test.txt", "utf8");
const a = "Object.assign(kopi('a4'), ";
if (t.split(a).length === 3) t = t.split(a).join("Object.assign(klon(kopi('a4')), ");
let s = fs.readFileSync("index.html", "utf8");
if (s.includes("function _offlineAllRegressionTest275")) throw new Error("finnes fra før");
const i = s.indexOf("_offlineUiRegressionTest269: $");
if (i < 0) throw new Error("fant ikke ankeret");
const j = s.indexOf("\n" + String.fromCharCode(125) + "\n", i) + 3;
s = s.slice(0, j) + t + s.slice(j);
fs.writeFileSync("index.html", s);
console.log("satt inn", t.length, "tegn");
