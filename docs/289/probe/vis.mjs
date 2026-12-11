// Skjermbilde av Hurtig prosjektering med et folierom (fra appen) og utkast-kortet satt til Folie.
//   node docs/289/probe/vis.mjs <adresse> <fil.png>
import { openPage } from '../../168/cdp/cdp.mjs';
const URL = process.argv[2] || 'http://localhost:4064/';
const FIL = process.argv[3] || 'docs/289/liste-folie.png';
const p = await openPage(URL);
const r = await p.eval(`(async () => {
  for (const n of ['_lockEnterProject','_lockRelease','_dataRevOpened','_kfBeskjedSjekk','_kundeRefreshStatus','_kundeMaybeOpenReview',
    '_scheduleAutoSave','_renderProjectList','_invalidateProjectCache','_vpLinjerPaint','_updateSaveIndicator','_showToast']) window[n] = async () => null;
  window._lockEnterProject = async () => true; window._moduleAvailable = () => true; window._performAutoSave = () => Promise.resolve(); window.alert = () => {};
  _offTattMed = new Map(); _offUtenNett = false;
  const CF = { id: 9289, name: 'TESTFOLIE', module_type: 'foil' }, CK = { id: 9290, name: 'TESTKABEL', module_type: 'cable' };
  const F50 = { id: 928901, category_id: 9289, active: true, product_family: 'TestFolie', name: 'TestFolie 50 cm', voltage: 230, width_mm: 500, netto_width_mm: 490, watt_per_lm: 40, article_no: 'TF289-50' };
  const F30 = { id: 928902, category_id: 9289, active: true, product_family: 'TestFolie', name: 'TestFolie 30 cm', voltage: 230, width_mm: 300, netto_width_mm: 290, watt_per_lm: 25, article_no: 'TF289-30' };
  const K = { id: 928911, category_id: 9290, active: true, product_family: 'TestKabel 10T', name: 'TestKabel 10T 1000W 100m', voltage: 230, cable_length_m: 100, watt_per_m: 10, total_effect_w: 1000 };
  HEATING_PRODUCTS.length = 0; HEATING_PRODUCTS.push(F50, F30, K); PRODUCT_CATEGORIES.length = 0; PRODUCT_CATEGORIES.push(CF, CK);
  const rom = (id, navn, m2, t, prod) => ({ id, name: navn, floorId: 1, partId: 1, listMode: true, shape: 'list', points: [], walls: [], area: m2 * 10000,
    listHindCm2: 0, targetWm2: null, roomType: null, floorType: null, dims: [], annotOffsets: {}, color: '#888', cardVisible: false, moduleType: 'indoor',
    listModType: t, listFamily: _listFamKey(prod), listFamilyBy: 'user', listCount: 1, listDraft: false, listMix: null });
  const data = { _version: 2, _source: 'feltapp', project: { name: 'Folie fra appen', description: '', customer: '', type: 'list',
      parts: [{ id: 1, name: 'Hurtig prosjektering', moduleType: 'list', createdAt: 1 }], createdAt: 1 },
    floors: [{ id: 1, name: 'Plan 1', order: 0, collapsed: false, partId: 1 }], hindrings: [], zones: [], plates: [], mats: [],
    rooms: [rom(1, 'Bad', 6, 'foil', F50), rom(2, 'Gang', 10, 'cable', K)],
    strips: [{ id: 1, roomId: 1, productId: F50.id, labelOnly: true, length_cm: 1250 }],
    cables: [{ id: 1, roomId: 2, productId: K.id, labelOnly: true, spacing_cm: null, cc_mm: null, totalLength_cm: 10000, runs: [] }],
    counters: { nextRoomId: 3, nextFloorId: 2, nextPartId: 2, nextStripId: 2, nextCableId: 2, nextZoneId: 1, nextMatId: 1, nextPlateId: 1 } };
  window._loadFromSupabase = async () => ({ id: 'V', name: 'Folie fra appen', data });
  await _openCloudProject('V');
  const d = _listDraftRoom(); if (!d) return 'intet utkast: ' + S.project.name + ' / del ' + S.ui.activePartId + ' / rom ' + S.rooms.length; _listEditName(d.id, 'Kjøkken'); _listEditArea(d.id, '8'); _listOnType(d.id, 'foil'); _listEditFoilLen(d.id, '7,5');
  renderListModule();
  const a = document.getElementById('auth-screen'); if (a) a.style.display = 'none';
  return document.getElementById('list-module') ? 'ok' : 'ingen liste';
})()`);
console.log(r);
await new Promise(res => setTimeout(res, 500));
await p.shot(FIL);
await p.close();
