// 245: tre prosjekter med EKTE katalogprodukter → PDF av materiallista før (HEAD-kopi) og etter,
// PNG av lista (pdf.js, 150 DPI), og en «typisk» full PDF av folieprosjektet for filstørrelsen.
//   node -e ' import("./docs/245/probe/pdf245.mjs") '
import fs from "node:fs";
import { openPage } from "../../244/probe/cdpklient.mjs";
const FIX = fs.readFileSync("docs/245/probe/fikstur.js", "utf8");
const SIDER = { foer: "http://localhost:4000/docs/245/probe/head/index.html", etter: "http://localhost:4000/" };
const JOBBER = [["infloor", "liste", ""], ["folie", "liste", ""], ["insnow", "liste", ""], ["folie", "full", ""], ["folie", "liste", "B"]];
const ut = {};
for (const [tag, url] of Object.entries(SIDER)) for (const [prosj, hva, variant] of JOBBER) {
  if (variant && tag === "foer") continue;
  const p = await openPage(url, 9333, 1);
  const r = await p.eval("(async () => { const PROSJ = " + JSON.stringify(prosj) + ", HVA = " + JSON.stringify(hva) + ", VARIANT = " + JSON.stringify(variant) + ";\n" + FIX + "\n})()");
  const navn = tag + "-" + prosj + (hva === "full" ? "-full" : "") + (variant ? "-variant" + variant : "");
  if (r.b64) fs.writeFileSync("docs/245/probe/" + navn + ".pdf", Buffer.from(r.b64, "base64"));
  ut[navn] = { bytes: r.b64 ? Buffer.from(r.b64, "base64").length : 0, sider: r.sider, bilder: r.bilder, rader: r.rader, sisteY: r.sisteY, feil: r.feil, kortet: r.kortet };
  console.log(navn, JSON.stringify(ut[navn]));
  await p.close();
}
const p = await openPage("http://localhost:4000/docs/245/probe/tom.html", 9333, 1);
await p.eval(`new Promise((res, rej) => { const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js";
  s.onload = () => { pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js"; res(1); }; s.onerror = () => rej(new Error("pdf.js")); document.head.appendChild(s); })`);
for (const [navn, info] of Object.entries(ut)) {
  if (/-full/.test(navn) || !info.bytes) continue;
  const h = Math.min(297, Math.round((info.sisteY || 150) + 14));
  const r = await p.eval(`(async () => { const buf = await (await fetch("/docs/245/probe/${navn}.pdf")).arrayBuffer(); const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
    const pg = await pdf.getPage(1), vp = pg.getViewport({ scale: 150 / 72 }), k = 150 / 25.4;
    const cv = document.createElement("canvas"); cv.width = Math.round(210 * k); cv.height = Math.round(${h} * k);
    const g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height);
    await pg.render({ canvasContext: g, viewport: vp }).promise;
    return cv.toDataURL("image/png").split(",")[1]; })()`);
  fs.writeFileSync("docs/245/" + navn + ".png", Buffer.from(r, "base64"));
  console.log("png", navn);
}
await p.close();
fs.writeFileSync("docs/245/probe/pdf245.json", JSON.stringify(ut, null, 1));
process.exit(0);
