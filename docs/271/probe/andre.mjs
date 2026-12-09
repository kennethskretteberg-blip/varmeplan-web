// 271: endringene utenfor index.html (sw.js, manifestet, admin.html, personvern). Hver bytting ma treffe noyaktig en gang.
//   node -e ' import("./docs/271/probe/andre.mjs") '
import fs from "node:fs";
const bytt = (fil, par) => {
  let s = fs.readFileSync(fil, "utf8");
  for (const [a, b] of par) { const n = s.split(a).length - 1; if (n !== 1) { console.error(fil + ": " + n + " treff for " + a.slice(0, 80)); process.exit(1); } s = s.split(a).join(b); }
  fs.writeFileSync(fil, s); console.log(fil, par.length, "byttinger");
};
const Q = String.fromCharCode(39);
const svgMork = fs.readFileSync("logo/dark_uten-undertekst.svg", "utf8").trim().replace("<svg ", "<svg role=\"img\" aria-label=\"Varmeplan\" class=\"logo\" ");
if (/[`$\\]/.test(svgMork)) { console.error("logoen har tegn som ikke kan sta i en mal-streng"); process.exit(1); }
const fil = n => "  " + Q + n + Q + ",\n";
bytt("sw.js", [
  ["// Varmeplan service worker (065, bygget om i 265).", "// Varmeplan service worker (065, bygget om i 265; 271: ny logo, logo/ i fillista)."],
  ["produktbilder/, icons/,\n", "produktbilder/, icons/, logo/,\n"],
  ["const SW_VERSION = " + Q + "265-1" + Q, "const SW_VERSION = " + Q + "271-1" + Q],
  [fil("/icons/icon-512.png"), fil("/icons/icon-512.png") + fil("/icons/favicon.ico") + fil("/icons/favicon-16.png") + fil("/icons/apple-touch-icon.png") + fil("/icons/icon-maskable-512.png")
    + fil("/logo/light_med-undertekst.svg") + fil("/logo/light_uten-undertekst.svg") + fil("/logo/dark_med-undertekst.svg") + fil("/logo/dark_uten-undertekst.svg")
    + fil("/logo/light_ikon.svg") + fil("/logo/dark_ikon.svg") + fil("/logo/light_uten-undertekst_1200px.png")],
  ["p.startsWith(" + Q + "/icons/" + Q + ")\n", "p.startsWith(" + Q + "/icons/" + Q + ") || p.startsWith(" + Q + "/logo/" + Q + ")\n"],
  ["(vendor/, produktbilder/, icons/, varmeplan-3d.js)", "(vendor/, produktbilder/, icons/, logo/, varmeplan-3d.js)"],
  ["  .logo{font-size:30px;font-weight:800;color:#22d3ee;letter-spacing:-.01em}\n", "  .logo{width:280px;max-width:100%;height:auto;display:block}\n"],
  ["  <div class=\"logo\">Varmeplan</div>\n", "  " + svgMork + "\n"],
  ["const OFFLINE_HTML = `", "// 271: logoen (mork variant, uten undertekst) star INNE i siden som SVG. Siden vises nar nettet mangler, og uten\n// «Ta med offline» finnes det ingen kopi av /logo/ a hente bildet fra.\nconst OFFLINE_HTML = `"],
]);
bytt("manifest.webmanifest", [
  ["\"background_color\": \"#0d0e10\"", "\"background_color\": \"#F6F8FB\""],
  ["\"theme_color\": \"#0d0e10\"", "\"theme_color\": \"#16324F\""],
  ["    { \"src\": \"/icons/favicon.svg\"", "    { \"src\": \"/icons/apple-touch-icon.png\", \"sizes\": \"180x180\", \"type\": \"image/png\" },\n    { \"src\": \"/icons/favicon.svg\""],
]);
bytt("admin.html", [
  ["<!-- 065: samme ikon som appen (Varmeplans, ikke org-logo). Ingen manifest her — admin er ikke appen. -->", "<!-- 065: samme ikon som appen (Varmeplans, ikke org-logo). Ingen manifest her — admin er ikke appen. 271: ny logo (mørk variant, siden er mørk). -->"],
  ["<div class=\"admin-logo\">Varmeplan<span>Admin-panel</span></div>", "<div class=\"admin-logo\"><img src=\"/logo/dark_uten-undertekst.svg\" alt=\"Varmeplan\" width=\"180\" height=\"33\" style=\"display:block;margin-left:-6px\"><span>Admin-panel</span></div>"],
  ["<link rel=\"icon\" href=\"/icons/favicon.ico\" sizes=\"16x16 32x32\">", "<link rel=\"icon\" href=\"/icons/favicon.ico\" sizes=\"16x16 32x32 48x48 64x64\">"],
]);
let a = fs.readFileSync("admin.html", "utf8");
const h1 = "    <h1>Varmeplan Admin</h1>";
if (a.split(h1).length - 1 !== 2) { console.error("admin: h1"); process.exit(1); }
a = a.split(h1).join("    <img src=\"/logo/dark_uten-undertekst.svg\" alt=\"\" width=\"180\" height=\"33\" style=\"display:block;margin:0 0 6px -6px\">\n" + h1);
fs.writeFileSync("admin.html", a);
bytt("personvern/index.html", [
  ["<a class=\"logo\" href=\"/\">Varmeplan</a>", "<a class=\"logo\" href=\"/\" style=\"display:block;line-height:0\"><img src=\"/logo/light_uten-undertekst.svg\" alt=\"Varmeplan\" width=\"180\" height=\"33\" style=\"display:block;margin-left:-6px\"></a>"],
]);
bytt("index.html", [
  ["<link rel=\"icon\" href=\"/icons/favicon.ico\" sizes=\"16x16 32x32\">", "<link rel=\"icon\" href=\"/icons/favicon.ico\" sizes=\"16x16 32x32 48x48 64x64\">"],
]);
process.exit(0);
