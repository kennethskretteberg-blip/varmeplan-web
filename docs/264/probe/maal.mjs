// 264: måler appen i bruk — nettloggen (CDP), PDF, Excel, plantegning fra PDF (pdf.js), 3D, skrifter, skjermbilder.
//   node docs/264/probe/maal.mjs foer http://localhost:4065     (før: HEAD)
//   node docs/264/probe/maal.mjs etter http://localhost:4064     (etter)
// Skriver docs/264/probe/<tag>.json, <tag>.pdf, og skjermbildene docs/264/<tag>-*.png.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { openPage, sov } from '../../198/probe/cdp.mjs';
const tag = process.argv[2] || 'foer';
const BASE = process.argv[3] || 'http://localhost:4000';   // etter-målingen går mot en tjener med NY serve-varmeplan.js (se server.cjs)
// Før-målingen går mot server-head.cjs (HEAD på rota, port 4065), etter-målingen mot server.cjs (arbeidskopien, 4064).
// Ingen av adressene har en lagret innlogging, så begge starter på innloggingsskjermen.
const APP = '/';
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const FIX = fs.readFileSync('docs/245/probe/fikstur.js', 'utf8');
const TAK = fs.readFileSync('docs/3d/fixtures/1-filmens-bygg.json', 'utf8');
const ut = { tag, sider: {} };

async function side(navn, url) {
  const p = await openPage(null);
  await p.send('Network.enable');
  await p.send('Network.setCacheDisabled', { cacheDisabled: true });
  await p.goto(url);
  await p.eval(`document.fonts.ready.then(() => 1)`);
  await sov(1200);
  p.ferdig = async () => {
    await sov(500);
    const req = p.events.filter(e => e.method === 'Network.requestWillBeSent').map(e => e.params.request.url).filter(u => !/^(data|blob|about):/.test(u));
    const feil = p.events.filter(e => e.method === 'Network.loadingFailed').map(e => e.params.errorText + ' ' + (p.events.find(x => x.method === 'Network.requestWillBeSent' && x.params.requestId === e.params.requestId) || { params: { request: { url: '?' } } }).params.request.url.slice(0, 120));
    const verter = {};
    for (const u of req) { const h = new URL(u).host; verter[h] = (verter[h] || 0) + 1; }
    const skrifter = await p.eval(`[...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/["']/g, '') + ' ' + f.weight + ' ' + f.unicodeRange.slice(0, 13)).sort()`);
    const unntak = p.events.filter(e => e.method === 'Runtime.exceptionThrown').map(e => JSON.stringify(e.params.exceptionDetails).slice(0, 300));
    ut.sider[navn] = { ...(ut.sider[navn] || {}), verter, eksterne: req.filter(u => !u.startsWith(BASE)).map(u => u.split('?')[0]).filter((u, i, a) => a.indexOf(u) === i).sort(),
      egne: req.filter(u => u.startsWith(BASE)).map(u => u.slice(BASE.length).split('?')[0]).filter((u, i, a) => a.indexOf(u) === i).sort(), feil, skrifter, unntak };
    await p.close();
  };
  return p;
}
// Statuslinja nederst klippes bort i app-bildene: byggstempelet der (gren, commit, starttid fra /__build.json) er ulikt
// mellom de to prøvetjenerne og har ingenting med skriftene å gjøre.
const bilde = async (p, navn) => { const f = `docs/264/${tag}-${navn}.png`; await p.shot(f, /^(app|tak3d)$/.test(navn) ? { x: 0, y: 0, width: 1400, height: 868 } : undefined); return sha(fs.readFileSync(f)); };

// ── 1 · appen: oppstart, PDF, Excel, plantegning fra PDF ─────────────────────────────────────────
{
  const p = await side('app', BASE + APP);
  const r = { bilder: {} };
  r.oppstart = await p.eval(`({ supabase: typeof window.supabase, createClient: !!(window.supabase && window.supabase.createClient), db: typeof _db !== 'undefined' && !!_db,
    XLSX: window.XLSX && window.XLSX.version, jspdf: !!(window.jspdf && window.jspdf.jsPDF), jspdfVersjon: window.jspdf && window.jspdf.jsPDF && window.jspdf.jsPDF.version,
    skjerm: ['auth-screen', 'project-list-screen', 'app'].filter(id => { const e = document.getElementById(id); return e && getComputedStyle(e).display !== 'none'; }) })`);
  r.clipper = await p.eval(`_cblLoadClipper().then(ok => ({ ok, tilstand: _cblClipperState, versjon: typeof ClipperLib !== 'undefined' && ClipperLib.version }))`);
  r.bilder.oppstart = await bilde(p, 'oppstart');
  // Alle skriftsnitt lastes FØR eksporten. Tegningene i PDF-en lages på lerret, og et lerret venter ikke på en skrift
  // som er underveis: uten dette avgjør tilfeldig lastetid om første eksport får Inter eller systemskrift i bildene.
  r.skriftsnitt = await p.eval(`Promise.all([...document.fonts].map(f => f.load().then(() => 1, () => 0))).then(a => a.reduce((x, y) => x + y, 0) + '/' + a.length)`);
  // PDF: folieprosjektet fra 245, full eksport (forside, rom med tegning, materialliste, motstand)
  const pdf = await p.eval('(async () => { const PROSJ = "folie", HVA = "full", VARIANT = "";\n' + FIX + '\n})()');
  if (pdf.b64) {
    const b = Buffer.from(pdf.b64, 'base64'); fs.writeFileSync(`docs/264/probe/${tag}.pdf`, b);
    // Dato-stempel og fil-ID er nye for hver eksport (jsPDF). Alt annet skal være likt.
    const norm = b.toString('latin1').replace(/\/CreationDate \(D:[^)]*\)/g, '/CreationDate (D:X)').replace(/\/ID \[ <[0-9A-Fa-f]+> <[0-9A-Fa-f]+> \]/g, '/ID [ X ]');
    r.pdf = { bytes: b.length, sider: pdf.sider, bilder: pdf.bilder, sha256: sha(b), sha256UtenStempel: sha(Buffer.from(norm, 'latin1')), feil: pdf.feil };
  } else r.pdf = { feil: pdf.feil || 'ingen PDF' };
  // Excel: materiallista, fanget før nedlasting
  r.excel = await p.eval(`(async () => { const ekte = XLSX.writeFile; let ut = null;
    XLSX.writeFile = (wb, navn) => { ut = { navn, ark: wb.SheetNames, celler: JSON.stringify(wb.SheetNames.map(n => XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1 }))), b64: XLSX.write(wb, { type: 'base64', bookType: 'xlsx' }) }; };
    try { await _exportMaterialListXLSX(); } catch (e) { return { feil: String(e) }; } finally { XLSX.writeFile = ekte; }
    return ut; })()`);
  if (r.excel && r.excel.b64) { const b = Buffer.from(r.excel.b64, 'base64'); r.excel = { navn: r.excel.navn, ark: r.excel.ark, bytes: b.length, sha256Celler: sha(r.excel.celler), antallTegnCeller: r.excel.celler.length }; }
  // Appen med prosjektet på lerretet (skriftene i sidepanel, verktøylinje og tegning)
  await p.eval(`(() => { for (const id of ['auth-screen', 'project-list-screen']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
    document.getElementById('app').style.display = 'flex'; resizeCanvas(); setInitialView(); try { fitAll(); } catch (e) {} renderSidebar(); updateCtxBar(); render(); })()`);
  await p.eval(`document.fonts.ready.then(() => 1)`); await sov(700);
  await p.eval(`render()`); await sov(200);
  r.bilder.app = await bilde(p, 'app');
  // Plantegning fra PDF: én side laget med jsPDF, lest av pdf.js
  r.pdfjs = await p.eval(`(async () => { const d = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }); d.setFontSize(28); d.text('Plantegning 264', 30, 40); d.rect(30, 60, 120, 80); d.line(30, 60, 150, 140);
    const fil = new File([d.output('arraybuffer')], 'plan264.pdf', { type: 'application/pdf' });
    const alertFor = window.alert; let varsel = null; window.alert = t => { varsel = String(t); };
    const forNokler = Object.keys(S.bgs || {}).length;
    _loadBgPdf(fil, 'plan264.pdf');
    for (let i = 0; i < 150; i++) { await new Promise(r => setTimeout(r, 100)); if (varsel || Object.keys(S.bgs || {}).length > forNokler) break; }
    window.alert = alertFor;
    const k = Object.keys(S.bgs || {}), bg = k.length ? S.bgs[k[0]] : null;
    const src = bg && (bg.dataUrl || (bg.img && bg.img.src) || '');
    return { varsel, versjon: window.pdfjsLib && window.pdfjsLib.version, worker: window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions.workerSrc, nokler: k, w: bg && bg.img && bg.img.naturalWidth, h: bg && bg.img && bg.img.naturalHeight, bilde: src }; })()`);
  if (r.pdfjs.bilde) { r.pdfjs.bildeTegn = r.pdfjs.bilde.length; r.pdfjs.bildeSha256 = sha(r.pdfjs.bilde); } delete r.pdfjs.bilde;
  ut.sider.app = r;
  await p.ferdig();
}

// ── 2 · 3D-visningen av et tak ───────────────────────────────────────────────────────────────────
{
  const p = await side('tak3d', BASE + APP);
  await p.eval(`(async () => { window._scheduleAutoSave = () => {}; window._showToast = () => {};
    for (const id of ['auth-screen','project-list-screen']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
    _resetProjectState(); S.project.name = '264'; addPart('roof');
    document.getElementById('app').style.display = 'flex'; resizeCanvas();
    const part = S.project.parts[0], fid = S.floors.find(f => f.partId === part.id).id;
    S.ui.activePartId = part.id; S.ui.activeFloorId = fid; window.__fid = fid;
    S.tak = { [fid]: ${TAK} }; _takStepOpen[fid] = 3;
    setInitialView(); try { fitAll(); } catch (e) {} renderSidebar(); updateCtxBar(); render(); document.activeElement && document.activeElement.blur(); })()`);
  await sov(300);
  const aapnet = await p.eval(`_tak3dOpen()`);
  let klar = false; for (let t = 0; t < 20000 && !klar; t += 100) { klar = await p.eval(`!!(_tak3d && _tak3d.vis)`); if (!klar) await sov(100); }
  await sov(600);
  const r = await p.eval(`(() => { const c = document.querySelector('#tak3d-view canvas'); return { melding: (document.getElementById('tak3d-msg') || {}).textContent || '', lerret: c ? [c.width, c.height] : null,
    liste: (document.getElementById('tak3d-liste') || {}).textContent.replace(/\\s+/g, ' ').slice(0, 400) }; })()`);
  ut.sider.tak3d = { aapnet, klar, ...r, bilder: { tak3d: await bilde(p, 'tak3d') } };
  await p.ferdig();
}

// ── 3 · personvernsiden og admin ─────────────────────────────────────────────────────────────────
for (const [navn, sti] of [['personvern', '/personvern/index.html'], ['admin', '/admin.html']]) {
  const p = await side(navn, BASE + sti);
  const info = await p.eval(`({ tittel: document.title, body: getComputedStyle(document.body).fontFamily, supabase: typeof window.supabase })`);
  ut.sider[navn] = { ...info, bilder: { [navn]: await bilde(p, navn) } };
  await p.ferdig();
}

fs.writeFileSync(`docs/264/probe/${tag}.json`, JSON.stringify(ut, null, 1));
for (const [n, s] of Object.entries(ut.sider)) console.log(n, '· verter:', JSON.stringify(s.verter), '· feil:', s.feil.length, '· unntak:', s.unntak.length);
console.log(JSON.stringify({ skriftsnitt: ut.sider.app.skriftsnitt, bilder: Object.fromEntries(Object.entries(ut.sider).map(([n, x]) => [n, Object.values(x.bilder || {}).map(h => h.slice(0, 12)).join(' ')])), oppstart: ut.sider.app.oppstart, clipper: ut.sider.app.clipper, pdf: ut.sider.app.pdf, excel: ut.sider.app.excel, pdfjs: ut.sider.app.pdfjs, tak3d: { klar: ut.sider.tak3d.klar, melding: ut.sider.tak3d.melding, lerret: ut.sider.tak3d.lerret } }, null, 1));
process.exit(0);
