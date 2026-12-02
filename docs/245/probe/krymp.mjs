// 245: leser originalbildene (bare lesing) og skriver 400 px brede JPEG (kvalitet 0,8) til produktbilder/.
// Nedskaleringen gjøres i headless Chrome (canvas), hvit bakgrunn, i to trinn (skarpere).
//   node -e ' import("./docs/245/probe/krymp.mjs") '
import fs from "node:fs";
import { openPage } from "../../244/probe/cdpklient.mjs";
const SRC = process.env.HOME + "/Documents/Claude Cowork/Romtegner/Romtegner/prompter/varmeplan/245-produktbilder/";
fs.mkdirSync("produktbilder", { recursive: true });
const p = await openPage("http://localhost:4000/sw.js", 9333, 1);
for (const f of fs.readdirSync(SRC).filter(f => /\.jpe?g$/i.test(f))) {
  const b64 = fs.readFileSync(SRC + f).toString("base64");
  const r = await p.eval(`(async () => {
    const img = new Image(); img.src = "data:image/jpeg;base64,${b64}"; await img.decode();
    const W = 400, H = Math.round(img.naturalHeight * W / img.naturalWidth);
    const mk = (w, h, src) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d");
      x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.imageSmoothingQuality = "high"; x.drawImage(src, 0, 0, w, h); return c; };
    const c = mk(W, H, mk(W * 2, H * 2, img));
    return { ow: img.naturalWidth, oh: img.naturalHeight, w: W, h: H, data: c.toDataURL("image/jpeg", 0.8).split(",")[1] };
  })()`);
  const buf = Buffer.from(r.data, "base64");
  fs.writeFileSync("produktbilder/" + f, buf);
  console.log(f, r.ow + "x" + r.oh, "->", r.w + "x" + r.h, buf.length, "byte");
}
await p.close(); process.exit(0);
