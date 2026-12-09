// 271: skjermbilder for/etter: innlogging, registrering, prosjektlista, verktoylinja (lyst og morkt),
// kundesiden, trenger-internett-siden, personvern, admin, PDF-forsiden og faneikonet i 16 og 32 px.
//   node -e ' process.argv.push("etter", "http://localhost:4171"); import("./docs/271/probe/bilder.mjs") '
import fs from "node:fs";
import { openPage, sov, TEMA } from "../../244/probe/cdpklient.mjs";
const [tag, base] = process.argv.slice(-2);
const UT = "docs/271/";
const boks = (p, sel, luft = 0) => p.eval("(() => { const e = document.querySelector(" + JSON.stringify(sel) + "); if (!e) return null; const b = e.getBoundingClientRect(); const L = " + luft + "; return { x: Math.max(0, Math.round(b.left) - L), y: Math.max(0, Math.round(b.top) - L), width: Math.round(b.width) + 2 * L, height: Math.round(b.height) + 2 * L }; })()");
const kjor = (p, kode) => p.eval("(async () => { " + kode + " })()");
const logg = {};
const hopp = (process.argv.find(a => a.startsWith("bare=")) || "").slice(5).split(",").filter(Boolean);
const med = n => !hopp.length || hopp.includes(n);

// 1 · Innlogging, registrering, glemt passord, mobil
if (med("auth")) {
  const p = await openPage(base + "/", 9333, 2);
  await sov(5000);
  await kjor(p, "await Promise.all([...document.fonts].map(f => f.load().catch(() => 0))); return 1;");
  logg.auth = await p.eval("getComputedStyle(document.getElementById(\"auth-screen\")).display");
  await p.shot(UT + tag + "-innlogging.png", await boks(p, "#auth-screen .auth-card", 24));
  await kjor(p, "_authSwitchTab(\"register\"); return 1;");
  await sov(300);
  await p.shot(UT + tag + "-registrering.png", await boks(p, "#auth-screen .auth-card", 24));
  await kjor(p, "_authSwitchTab(\"login\"); _glemtPassordShow(); return 1;");
  await sov(300);
  await p.shot(UT + tag + "-glemt-passord.png", await boks(p, "#auth-screen .auth-card", 24));
  await kjor(p, "_authSwitchTab(\"login\"); return 1;");
  await p.send("Emulation.setDeviceMetricsOverride", { width: 375, height: 760, deviceScaleFactor: 2, mobile: true });
  await sov(400);
  await p.shot(UT + tag + "-innlogging-mobil.png");
  await p.close();
}

// 2 · Prosjektlista (toppen) og verktoylinja, lyst og morkt, og smalt vindu
if (med("topp")) {
  const p = await openPage(base + "/", 9333, 2);
  await sov(5000);
  await kjor(p, "document.getElementById(\"auth-screen\").style.display = \"none\"; document.getElementById(\"project-list-screen\").style.display = \"flex\"; return 1;");
  await sov(300);
  await p.shot(UT + tag + "-prosjektliste-topp.png", { x: 0, y: 0, width: 1400, height: 220 });
  await kjor(p, "document.getElementById(\"project-list-screen\").style.display = \"none\"; document.getElementById(\"app\").style.display = \"flex\"; resizeCanvas(); render(); return 1;");
  await sov(300);
  await p.shot(UT + tag + "-verktoylinje-lys.png", { x: 0, y: 0, width: 1400, height: 64 });
  await p.eval(TEMA("dark"));
  await sov(300);
  await p.shot(UT + tag + "-verktoylinje-mork.png", { x: 0, y: 0, width: 1400, height: 64 });
  await p.eval(TEMA("light"));
  await p.send("Emulation.setDeviceMetricsOverride", { width: 1024, height: 700, deviceScaleFactor: 2, mobile: false });
  await sov(400);
  await kjor(p, "resizeCanvas(); render(); return 1;");
  await p.shot(UT + tag + "-verktoylinje-1024.png", { x: 0, y: 0, width: 1024, height: 64 });
  logg.topbar1024 = await kjor(p, "const t = document.getElementById(\"topbar\"); return { sw: t.scrollWidth, cw: t.clientWidth, h: t.getBoundingClientRect().height };");
  await p.close();
}

// 3 · Kundesiden (?kunde=) med liksom-svar fra databasen
if (med("kunde")) {
  const p = await openPage(base + "/", 9333, 2);
  await sov(5000);
  logg.kunde = await kjor(p, [
    "const pts = [[0, 0], [520, 0], [520, 400], [0, 400]].map(a => ({ x: a[0], y: a[1] }));",
    "const svar = { mode: \"maal\", status: \"open\", note: \"Kan du sjekke veggene?\", org_name: \"Eksempel Elektro AS\", project_name: \"Eksempelveien 1\", floors: [{ id: 1, name: \"Plan 1\" }], rooms: [{ id: 1, name: \"Stue\", floorId: 1, points: pts }], asked_walls: [] };",
    "_db.rpc = async () => ({ data: svar, error: null });",
    "await _kundeLoadByToken(\"liksom\");",
    "await new Promise(r => setTimeout(r, 800));",
    "const tb = document.getElementById(\"topbar\");",
    "return { topbar: tb ? getComputedStyle(tb).display : \"finnes ikke\", synligeLogoer: [...document.querySelectorAll(\".tb-logo, .np-logo, .vp-logo\")].filter(e => e.getBoundingClientRect().width > 0).length };",
  ].join("\n"));
  await p.shot(UT + tag + "-kundeside.png");
  await p.close();
}

// 4 · Trenger-internett-siden fra sw.js (HTML-en hentes ut av fila og vises som den er)
if (med("sw")) {
  const sw = await (await fetch(base + "/sw.js")).text();
  const start = sw.indexOf("const OFFLINE_HTML = `") + 22, slutt = sw.indexOf("`;", start);
  fs.writeFileSync(UT + "probe/offline-" + tag + ".html", sw.slice(start, slutt));
  const p = await openPage("http://localhost:4171/docs/271/probe/offline-" + tag + ".html", 9333, 2);
  await sov(1200);
  await p.shot(UT + tag + "-trenger-internett.png", { x: 300, y: 220, width: 800, height: 460 });
  await p.close();
}

// 5 · Personvernsiden og admin (toppen)
if (med("sider")) {
  const p = await openPage(base + "/personvern", 9333, 2);
  await sov(1500);
  await p.shot(UT + tag + "-personvern-topp.png", { x: 0, y: 0, width: 1400, height: 200 });
  await p.goto(base + "/admin.html");
  await sov(2500);
  await p.shot(UT + tag + "-admin.png", { x: 0, y: 0, width: 1400, height: 500 });
  await p.close();
}

// 6 · PDF-forsiden (pdf.js fra vendor/, 110 DPI)
if (med("pdf")) {
  const p = await openPage(base + "/", 9333, 1);
  await sov(5000);
  const r = await kjor(p, fs.readFileSync("docs/271/probe/pdf-fikstur.js", "utf8")).catch(e => ({ feil: String(e.message).slice(0, 600) }));
  logg.pdf = { feil: r.feil, sider: r.sider, bilder: r.bilder, bytes: r.b64 ? Buffer.from(r.b64, "base64").length : 0 };
  if (r.b64) {
    fs.writeFileSync(UT + "probe/" + tag + "-forside.pdf", Buffer.from(r.b64, "base64"));
    const png = await kjor(p, [
      "await new Promise((ok, feil) => { const s = document.createElement(\"script\"); s.src = \"/vendor/pdfjs-dist-3.11.174/pdf.min.js\"; s.onload = ok; s.onerror = feil; document.head.appendChild(s); });",
      "pdfjsLib.GlobalWorkerOptions.workerSrc = \"/vendor/pdfjs-dist-3.11.174/pdf.worker.min.js\";",
      "const bin = atob(" + JSON.stringify(r.b64) + "); const buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);",
      "const pdf = await pdfjsLib.getDocument({ data: buf }).promise; const pg = await pdf.getPage(1), vp = pg.getViewport({ scale: 110 / 72 });",
      "const cv = document.createElement(\"canvas\"); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);",
      "const g = cv.getContext(\"2d\"); g.fillStyle = \"#fff\"; g.fillRect(0, 0, cv.width, cv.height);",
      "await pg.render({ canvasContext: g, viewport: vp }).promise; return cv.toDataURL(\"image/png\").split(\",\")[1];",
    ].join("\n")).catch(e => { logg.pdf.png = String(e.message).slice(0, 400); return null; });
    if (png) fs.writeFileSync(UT + tag + "-pdf-forside.png", Buffer.from(png, "base64"));
  }
  await p.close();
}

// 7 · Faneikonet i 16 og 32 px, forstorret 12 ganger, pa lys og mork fanelinje
if (med("ikon")) {
  const p = await openPage("http://localhost:4171/docs/245/probe/tom.html", 9333, 1);
  const en = (f, s, farge) => "<div style=\"font:11px system-ui;color:" + farge + ";text-align:center\"><img src=\"" + base + "/icons/" + f + "\" width=\"" + s + "\" height=\"" + s + "\" style=\"width:" + s * 12 + "px;height:" + s * 12 + "px;image-rendering:pixelated;display:block;margin-bottom:6px\">" + f + " · " + s + " px</div>";
  const liten = (f, s) => "<img src=\"" + base + "/icons/" + f + "\" width=\"" + s + "\" height=\"" + s + "\">";
  const html = [["#dfe3ea", "#222"], ["#2b2d31", "#ddd"]].map(([bg, fg]) => "<div style=\"background:" + bg + ";padding:24px;display:flex;gap:32px;align-items:flex-end\">"
    + en("favicon-16.png", 16, fg) + en("favicon-32.png", 32, fg) + en("favicon.svg", 16, fg) + en("favicon.svg", 32, fg) + liten("favicon-16.png", 16) + liten("favicon-32.png", 32) + liten("favicon.ico", 16) + "</div>").join("");
  await kjor(p, "document.body.style.margin = \"0\"; document.body.innerHTML = " + JSON.stringify(html) + "; await Promise.all([...document.images].map(i => i.decode().catch(() => 0))); return 1;");
  await sov(500);
  const h = await p.eval("document.body.scrollHeight");
  await p.send("Emulation.setDeviceMetricsOverride", { width: 1500, height: h, deviceScaleFactor: 1, mobile: false });
  await p.shot(UT + tag + "-faneikon.png", { x: 0, y: 0, width: 1500, height: h });
  await p.close();
}
console.log(tag, JSON.stringify(logg));
process.exit(0);
