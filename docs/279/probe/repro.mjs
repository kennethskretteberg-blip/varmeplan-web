// 279: gjenskaper «neste prosjekt åpner i Liste». To prosjekter laget i fanen, en liksom-server (Map),
// ekte _openCloudProject / _restoreProject / _enterPart / showQuitDialog. Ingenting skrives til databasen.
//   node -e ' import("./docs/279/probe/repro.mjs") ' x <adresse> <tag> [bilde]
//   → docs/279/probe/<tag>.json (og docs/279/<bilde>.png av B etter åpning)
import fs from 'node:fs';
import { openPage, sov } from '../../198/probe/cdp.mjs';
const BASE = process.argv[2], TAG = process.argv[3] || 'repro', BILDE = process.argv[4];
const p = await openPage(BASE + '/');
await sov(1500);
const OPPSETT = `(async () => {
  try { await _loadProducts(); } catch (e) {}
  const srv = new Map(); window.__srv = srv;
  window._loadFromSupabase = async id => srv.has(id) ? JSON.parse(JSON.stringify(srv.get(id))) : null;
  window._lockEnterProject = async () => true; window._lockRelease = async () => {};
  window._dataRevOpened = () => {}; window._kfBeskjedSjekk = async () => null;
  window._kundeRefreshStatus = async () => null; window._kundeMaybeOpenReview = () => {};
  window._scheduleAutoSave = () => {}; window._renderProjectList = () => {}; window._invalidateProjectCache = () => {};
  window.alert = () => {};
  // «Lagre»: prosjektet slik det står nå, til liksom-serveren.
  window.__lagre = id => { srv.set(id, { id, name: S.project.name, data: JSON.parse(JSON.stringify(_buildSaveData())) }); _supabaseProjectId = id; _projectDirty = false; };
  window.__rom = (navn, w, h) => { const pts = [{x:0,y:0},{x:w,y:0},{x:w,y:h},{x:0,y:h}];
    S.rooms.push({ id: S.counters.nextRoomId++, name: navn, floorId: S.ui.activeFloorId, partId: S.ui.activePartId, shape: 'rect',
      points: pts, walls: [], area: compArea(pts), dims: [], annotOffsets: {}, roomType: null, targetWm2: null, floorType: null }); };
  window.__les = () => { const lm = document.getElementById('list-module');
    return { prosjekt: S.project.name, partView: JSON.stringify(S.ui.partView || null), modus: _partViewMode(),
      listModule: lm ? lm.style.display : '(finnes ikke)', chipLerret: document.getElementById('chip-view-canvas').classList.contains('on'),
      chipListe: document.getElementById('chip-view-list').classList.contains('on'), app: document.getElementById('app').style.display,
      radIListe: lm ? [...lm.querySelectorAll('tbody tr')].length : 0 }; };
  // B først: tegnet innedel, aldri satt til Liste.
  _resetProjectState(); S.project.name = 'B (aldri Liste)'; addPart('indoor'); __rom('Stue B', 500, 400); __rom('Kjøkken B', 300, 300); __lagre('B');
  const bLagret = JSON.stringify(srv.get('B').data.ui.partView);
  showQuitDialog();
  // A: tegnet innedel.
  _resetProjectState(); S.project.name = 'A (settes til Liste)'; addPart('indoor'); __rom('Bad A', 200, 200); __lagre('A');
  showQuitDialog();
  return { bLagret };
})()`;
const ut = {};
ut.oppsett = await p.eval(OPPSETT);
await p.eval(`_openCloudProject('A')`); await sov(300);
ut['1 A åpnet'] = await p.eval(`__les()`);
await p.eval(`document.getElementById('chip-view-list').click()`); await sov(200);
ut['2 A etter klikk på Liste'] = await p.eval(`__les()`);
await p.eval(`(() => { __lagre('A'); showQuitDialog(); })()`); await sov(300);
ut['3 A lukket (prosjektlista)'] = await p.eval(`Object.assign(__les(), { liste: document.getElementById('project-list-screen').style.display, aLagret: JSON.stringify(__srv.get('A').data.ui.partView) })`);
await p.eval(`_openCloudProject('B')`); await sov(500);
ut['4 B åpnet etter A'] = await p.eval(`__les()`);
// Uten innlogging ligger innloggingskortet over alt: skjules bare for bildet.
if (BILDE) { await p.eval(`document.getElementById('auth-screen').style.display = 'none'`); await sov(300); await p.shot('docs/279/' + BILDE + '.png', { x: 0, y: 0, width: 1400, height: 900 }); }
// «Nytt prosjekt» etter A i Liste: samme vei som _createProjectInline (nullstill, så første del).
await p.eval(`(() => { showQuitDialog(); })()`);
await p.eval(`_openCloudProject('A')`); await sov(300);
ut['5 A åpnet igjen'] = await p.eval(`__les()`);
await p.eval(`(() => { showQuitDialog(); _resetProjectState(); S.project.name = 'Nytt'; addPart('indoor'); })()`); await sov(300);
ut['6 nytt prosjekt etter A i Liste'] = await p.eval(`__les()`);
fs.writeFileSync('docs/279/probe/' + TAG + '.json', JSON.stringify(ut, null, 1));
console.log(JSON.stringify(ut, null, 1));
await p.close();
process.exit(0);
