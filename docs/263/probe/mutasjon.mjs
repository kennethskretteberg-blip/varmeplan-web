// 263: biter testen? Hver runde tar bort ÉN rettelse (i fanen, ikke i fila) og kjører
// _dataRevRegressionTest263. Testen skal da bli rød på de deltestene som hører til.
//   node docs/263/probe/mutasjon.mjs        → docs/263/probe/mutasjon.json
import fs from 'node:fs';
import { openPage } from '../../198/probe/cdp.mjs';
const runder = {
  'ingen endring (kontroll)': ``,
  'lagring uten revisjonssjekk (som før 263)': `_dataRevUpdate = async () => 'legacy';`,
  'tapt svar regnes ikke som lagret': `_dataRevSameContent = () => false; { const f = _dataRevNewId; _dataRevNewId = () => { _dataRevSent = []; return f(); }; }`,
  'funn 1 urettet (_syncAfterReconnect krever _projectDirty)': `_syncAfterReconnect = async function () { if (!_supabaseProjectId || !_projectDirty) return; try { await _saveToSupabase(); _projectDirty = false; } catch (e) {} };`,
  'funn 2 urettet (kopien slettes når skyen er «nyere»)': `{ const f = _recoveryDecide; _recoveryDecide = (e, c) => { const d = f(e, c); const l = e && e.data && e.data.project && e.data.project.savedAt; return (d.action === 'offer' && (d.changedInCloud || (c && c.saved_at > l))) ? { ...d, action: 'delete' } : d; }; }`,
  '_format stemples ikke': `{ const f = _buildSaveData; _buildSaveData = function () { const d = f(); delete d._format; return d; }; }`,
  'ny nøkkel i lagringsformatet uten at DATA_FORMAT økes': `{ const f = _buildSaveData; _buildSaveData = function () { const d = f(); d.nyttFelt = []; return d; }; }`,
  'nyere format åpnes som vanlig': `_dataRevOpened = function (row) { _dataRevSetBaseFromRow(row); _pendingCloudSync = false; return true; };`,
};
const ut = {};
for (const [navn, kode] of Object.entries(runder)) {
  const p = await openPage('http://localhost:4000/');
  try {
    ut[navn] = await p.eval(`(async () => {
      try { await _loadProducts(); } catch (e) {}
      ${kode}
      const t = await _dataRevRegressionTest263();
      const fail = t.results.filter(x => !x.ok);
      return { bestaatt: t.results.length - fail.length, av: t.results.length, rode: fail.map(x => x.name) };
    })()`);
  } catch (e) { ut[navn] = { unntak: String(e.message).slice(0, 300) }; }
  await p.close();
}
fs.writeFileSync('docs/263/probe/mutasjon.json', JSON.stringify(ut, null, 1));
for (const [n, r] of Object.entries(ut)) console.log((r.rode ? r.bestaatt + '/' + r.av : 'KASTER') + '  ' + n + (r.rode && r.rode.length ? '\n      ' + r.rode.join('\n      ') : ''));
process.exit(0);
