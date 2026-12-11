// 279: kjører _partViewResetRegressionTest279 på koden slik den er, og så med én del av rettelsen tatt
// bort om gangen (i fanen, ikke i fila). Testen skal være grønn først og rød for hver mutasjon.
//   node -e ' import("./docs/279/probe/mutasjon.mjs") ' x <adresse>     → docs/279/probe/mutasjon.json
import fs from 'node:fs';
import { openPage, sov } from '../../198/probe/cdp.mjs';
const BASE = process.argv[2];
const MUT = {
  'ingen (koden som den er)': ``,
  'M1 _partViewApply gjør ingenting': `window._partViewApply = () => {};`,
  'M2 _partViewApply oppdaterer bare chipene (som _restoreProject før 279)': `window._partViewApply = () => { _updatePartViewChips(); };`,
  'M3 _partViewApply skjuler aldri tabellen': `window._partViewApply = () => { if (_partViewMode() === 'list') _showListModule(); _updatePartViewChips(); };`,
  'M4 _partViewApply viser aldri tabellen': `window._partViewApply = () => { if (_partViewMode() !== 'list') _hideListModule(); _updatePartViewChips(); };`,
  'M5 _resetProjectState tømmer ikke S.ui.partView': `(() => { const r = _resetProjectState; window._resetProjectState = function () { const pv = S.ui.partView; r(); S.ui.partView = pv; _partViewApply(); }; })();`,
  'M6 _restoreProject legger ikke visningen på skjermen': `(() => { const r = _restoreProject, a = _partViewApply; window._restoreProject = function (d) { window._partViewApply = () => {}; try { return r(d); } finally { window._partViewApply = a; } }; })();`,
  'M7 _resetProjectState skjuler ikke tabellen': `(() => { const r = _resetProjectState, a = _partViewApply; window._resetProjectState = function () { window._partViewApply = () => {}; try { return r(); } finally { window._partViewApply = a; } }; })();`,
};
const ut = {};
for (const [navn, kode] of Object.entries(MUT)) {
  const p = await openPage(BASE + '/');
  await sov(1200);
  try {
    ut[navn] = await p.eval(`(async () => {
      try { await _loadProducts(); } catch (e) {}
      ${kode}
      const t = await _partViewResetRegressionTest279();
      const fail = t.results.filter(x => !x.ok);
      return { pass: t.results.length - fail.length, total: t.results.length, fail: fail.map(x => x.name + ' → ' + String(x.got).slice(0, 160)) };
    })()`);
  } catch (e) { ut[navn] = { unntak: String(e.message).slice(0, 400) }; }
  await p.close();
  console.log(navn, '→', ut[navn].unntak || (ut[navn].pass + '/' + ut[navn].total), (ut[navn].fail || []).length ? '\n   ' + ut[navn].fail.join('\n   ') : '');
}
fs.writeFileSync('docs/279/probe/mutasjon.json', JSON.stringify(ut, null, 1));
process.exit(0);
