// 271: kopierer logo og ikoner fra designpakka (bare lesing der) inn i repoet, lager de to heldekkende
// PNG-ene fra appikon_ios_heldekkende.svg (i headless Chrome, lerret), og fjerner de gamle ikonfilene.
//   node -e ' import("./docs/271/probe/kopier.mjs") '
import fs from "node:fs";
import crypto from "node:crypto";
import { openPage } from "../../244/probe/cdpklient.mjs";
const D = process.env.HOME + "/Documents/Claude Cowork/Romtegner/Romtegner/Design/";
const KOPI = [
  ["01_Logo/light_med-undertekst.svg", "logo/light_med-undertekst.svg"],
  ["01_Logo/light_uten-undertekst.svg", "logo/light_uten-undertekst.svg"],
  ["01_Logo/dark_med-undertekst.svg", "logo/dark_med-undertekst.svg"],
  ["01_Logo/dark_uten-undertekst.svg", "logo/dark_uten-undertekst.svg"],
  ["01_Logo/light_uten-undertekst_1200px.png", "logo/light_uten-undertekst_1200px.png"],
  ["02_Ikon/light_ikon.svg", "logo/light_ikon.svg"],
  ["02_Ikon/dark_ikon.svg", "logo/dark_ikon.svg"],
  ["02_Ikon/light_ikon.svg", "icons/favicon.svg"],
  ["02_Ikon/favicon.ico", "icons/favicon.ico"],
  ["02_Ikon/light_ikon_16px.png", "icons/favicon-16.png"],
  ["02_Ikon/light_ikon_32px.png", "icons/favicon-32.png"],
  ["02_Ikon/light_ikon_192px.png", "icons/icon-192.png"],
  ["02_Ikon/light_ikon_512px.png", "icons/icon-512.png"],
];
fs.mkdirSync("logo", { recursive: true });
const sha = f => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex").slice(0, 16);
const ut = [];
for (const [fra, til] of KOPI) { fs.copyFileSync(D + fra, til); ut.push({ til, fra, bytes: fs.statSync(til).size, sha: sha(til), lik: sha(til) === sha(D + fra) }); }
// Heldekkende: appikonet har merket pa 19–81 % av flata (kabelen med strek), altsa innenfor den trygge sonen pa 80 %.
const svg = fs.readFileSync(D + "02_Ikon/appikon_ios_heldekkende.svg", "utf8");
const p = await openPage("http://localhost:4171/docs/245/probe/tom.html", 9333, 1);
for (const [til, px] of [["icons/apple-touch-icon.png", 180], ["icons/icon-maskable-512.png", 512]]) {
  const r = await p.eval("(async () => { const img = new Image(); img.src = \"data:image/svg+xml;base64," + Buffer.from(svg).toString("base64") + "\"; await img.decode(); const c = document.createElement(\"canvas\"); c.width = c.height = " + px + "; const g = c.getContext(\"2d\"); g.fillStyle = \"#16324F\"; g.fillRect(0, 0, " + px + ", " + px + "); g.imageSmoothingQuality = \"high\"; g.drawImage(img, 0, 0, " + px + ", " + px + "); const d = g.getImageData(0, 0, 1, 1).data; return { data: c.toDataURL(\"image/png\").split(\",\")[1], hjorne: [d[0], d[1], d[2], d[3]] }; })()");
  fs.writeFileSync(til, Buffer.from(r.data, "base64"));
  ut.push({ til, fra: "02_Ikon/appikon_ios_heldekkende.svg (" + px + " px)", bytes: fs.statSync(til).size, sha: sha(til), hjorne: r.hjorne.join(",") });
}
await p.close();
const BORT = ["icons/varmeplan.svg", "icons/varmeplan-maskable.svg", "icons/preview-48.png", "icons/preview-full-16.png", "icons/preview-full-32.png", "docs/pwa/ikon-forhandsvisning.html"];
for (const f of BORT) if (fs.existsSync(f)) { fs.unlinkSync(f); ut.push({ fjernet: f }); }
fs.writeFileSync("docs/271/probe/kopier.json", JSON.stringify(ut, null, 1));
console.log(ut.map(x => JSON.stringify(x)).join("\n"));
process.exit(0);
