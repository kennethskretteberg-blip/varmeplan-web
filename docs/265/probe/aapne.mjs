// 265: feilsøking — tar med ett prosjekt, går i «uten nett» uten å slå av nettet, åpner kopien og
// viser dialogbokser (alert/confirm) som ellers ville hengt Runtime.evaluate.
//   node docs/265/probe/aapne.mjs [adresse] [prosjektnr]
import { openPage, sov } from '../../198/probe/cdp.mjs';
const BASE = process.argv[2] || 'http://localhost:4066';
const NR = process.argv[3] || '286';
const p = await openPage(null);
const ws = p.send;
const dialoger = [];
const pumpe = setInterval(async () => {
  for (const e of p.events.splice(0)) {
    if (e.method === 'Page.javascriptDialogOpening') { dialoger.push(e.params.type + ': ' + e.params.message.slice(0, 300)); console.log('DIALOG', e.params.type, e.params.message.slice(0, 300)); await ws('Page.handleJavaScriptDialog', { accept: true }); }
    if (e.method === 'Runtime.exceptionThrown') console.log('FEIL', ((e.params.exceptionDetails.exception && e.params.exceptionDetails.exception.description) || e.params.exceptionDetails.text || '').slice(0, 400));
  }
}, 100);
await ws('Page.navigate', { url: BASE + '/?dev' }); await sov(9000);
const id = await p.eval(`((_cachedProjects || []).find(x => String(x._projectNo) === ${JSON.stringify(NR)}) || {}).id`);
console.log('ta med:', await p.eval(`_offTaMed(${JSON.stringify(id)})`));
await ws('Network.enable'); await ws('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
console.log('uten nett:', await p.eval(`(async () => { const i = await _offDb.get('identitet', _currentUser.id); await _offGaaUtenNett(i); return { utenNett: _offUtenNett, liste: (_cachedProjects || []).length }; })()`));
const t = Date.now();
const r = await Promise.race([p.eval(`(async () => { await _openCloudProject(${JSON.stringify(id)}); return { ro: S.ui.readOnly, rom: S.rooms.length, grunn: _roReason && _roReason.kind }; })()`), sov(20000).then(() => 'HENGER')]);
console.log('åpnet:', JSON.stringify(r), Date.now() - t, 'ms');
const steg = {
  undo: `(() => { const n = S.rooms.length; let e; try { pushUndo(); S.rooms.push({ id: 'x265' }); e = S.rooms.length !== n; S.rooms.pop(); } catch (x) { e = 'kastet ' + x.message; } return e; })()`,
  lagre: `(async () => { try { await _saveToSupabase(); return 'LAGRET'; } catch (e) { return e.message; } })()`,
  pdf: `(async () => { const Ekte = window.jspdf.jsPDF; let out = { feil: 'ingen PDF' }; const et = window.showAccessoriesModal; window.showAccessoriesModal = () => Promise.resolve({ items: [] });
    window.jspdf.jsPDF = function (...a) { const d = new Ekte(...a); d.save = function () { const s = d.output(); out = { feil: null, sider: d.internal.getNumberOfPages(), bytes: s.length, bilder: (s.match(/\\/Subtype\\s*\\/Image/g) || []).length }; return d; }; return d; };
    try { await exportPDF({ cover: true, summary: true, floorplan: true, rooms: S.rooms.map(r => r.id), stairs: [], roomTable: true, stairTable: false, materialList: true, resistance: true, cableTable: true, pricing: true, discount: 0, showDGDB: false, docs: false, signature: false, freeText: '' }); }
    catch (e) { out.feil = String((e && e.stack) || e).slice(0, 400); } finally { window.jspdf.jsPDF = Ekte; window.showAccessoriesModal = et; } return out; })()`,
  excel: `(async () => { const ekte = XLSX.writeFile; let ut = { feil: 'ingen fil' }; XLSX.writeFile = (wb) => { ut = { feil: null, ark: wb.SheetNames.length }; };
    try { await _exportMaterialListXLSX(); } catch (e) { ut = { feil: String(e).slice(0, 300) }; } finally { XLSX.writeFile = ekte; } return ut; })()`,
  ut: `(async () => { _quitToProjectList(); await new Promise(r => setTimeout(r, 500)); return ['auth-screen', 'project-list-screen', 'app'].filter(i => getComputedStyle(document.getElementById(i)).display !== 'none'); })()`,
};
for (const [navn, expr] of Object.entries(steg)) {
  const t1 = Date.now();
  const r2 = await Promise.race([p.eval(expr), sov(45000).then(() => 'HENGER')]);
  console.log(navn + ':', JSON.stringify(r2), Date.now() - t1, 'ms');
  if (r2 === 'HENGER') { console.log('  modaler:', await Promise.race([p.eval(`Array.from(document.querySelectorAll('.vp-modal, .modal, #modal-ov, [id$="-modal"], [id$="-ov"]')).filter(e => getComputedStyle(e).display !== 'none' && e.offsetHeight > 0).map(e => (e.id || e.className) + ': ' + e.innerText.slice(0, 120))`), sov(3000).then(() => 'eval henger også')])); break; }
}
await ws('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
await sov(500);
console.log('rydder:', await p.eval(`(async () => { _offUtenNett = false; await _offFjern(${JSON.stringify(id)}, true); return { cacher: (await caches.keys()).length, flagg: localStorage.getItem('vp_offline_paa') }; })()`));
clearInterval(pumpe);
await p.close();
process.exit(0);
