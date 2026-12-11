// 279: fersk fane (ingen #list-module fra før). Åpner (a) et prosjekt LAGRET i Liste og (b) en ren listedel.
//   node -e ' import("./docs/279/probe/fersk.mjs") ' x <adresse>
import { openPage, sov } from '../../198/probe/cdp.mjs';
const p = await openPage(process.argv[2] + '/');
await sov(1500);
const r = await p.eval(`(async () => {
  try { await _loadProducts(); } catch (e) {}
  window._scheduleAutoSave = () => {}; window.alert = () => {};
  const les = () => { const lm = document.getElementById('list-module');
    return { partView: JSON.stringify(S.ui.partView), modus: _partViewMode(), listModule: lm ? lm.style.display : '(finnes ikke)',
      chipListe: document.getElementById('chip-view-list').classList.contains('on') }; };
  _resetProjectState(); S.project.name = 'Lagret i Liste'; addPart('indoor'); _setPartView('list');
  const a = JSON.parse(JSON.stringify(_buildSaveData()));
  _resetProjectState(); S.project.name = 'Ren liste'; addPart('list');
  const b = JSON.parse(JSON.stringify(_buildSaveData()));
  _resetProjectState();
  const lm = document.getElementById('list-module'); if (lm) lm.remove();
  const ut = {};
  _restoreProject(a); ut.lagretIListe = les();
  _resetProjectState(); const lm2 = document.getElementById('list-module'); if (lm2) lm2.remove();
  _restoreProject(b); ut.renListedel = les();
  return ut;
})()`);
console.log(JSON.stringify(r, null, 1));
await p.close();
process.exit(0);
