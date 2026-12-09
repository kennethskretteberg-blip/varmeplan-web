// 271: setter regresjonstesten (docs/271/probe/test.js) inn i index.html etter _pwaBoot_src, og midtstiller logoen i admin-innloggingen.
import fs from "node:fs";
let s = fs.readFileSync("index.html", "utf8");
const a = "function _pwaBoot_src() { return (window.__pwaBootSrc || ''); }";
if (s.split(a).length !== 2) throw new Error("anker");
if (s.includes("async function _logoRegressionTest271")) throw new Error("testen er alt satt inn");
s = s.replace(a, () => a + "\n" + fs.readFileSync("docs/271/probe/test.js", "utf8").replace(/\n$/, ""));
fs.writeFileSync("index.html", s);
let h = fs.readFileSync("admin.html", "utf8");
const m = "display:block;margin:0 0 6px -6px";
if (h.split(m).length === 3) { h = h.split(m).join("display:block;margin:0 auto 6px"); fs.writeFileSync("admin.html", h); }
console.log("ok", /new jsPDF\(/.test(s));
