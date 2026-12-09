// 263: BARE LESING mot den ekte databasen (ingen innlogging, ingen skriving).
// Spør etter kolonnen data_rev, som ikke finnes før SQL-fila er kjørt, og ser om klienten
// kjenner igjen svaret som «kolonnen mangler» (fail-open).
//   node docs/263/probe/ekte-feil.mjs      → docs/263/probe/ekte-feil.json
import fs from 'node:fs';
import { openPage } from '../../198/probe/cdp.mjs';
const p = await openPage('http://localhost:4000/');
const ut = await p.eval(`(async () => {
  if (!_db) return { feil: 'ingen _db' };
  const a = await _db.from('romtegner_projects').select('data_rev').limit(1);
  const b = await _db.from('romtegner_projects').select('data_rev, saved_at:data->project->savedAt').eq('id', '00000000-0000-0000-0000-000000000000').maybeSingle();
  const c = await _db.from('romtegner_projects').select('saved_at:data->project->savedAt').eq('id', '00000000-0000-0000-0000-000000000000').maybeSingle();
  const kort = r => ({ data: r.data, error: r.error ? { code: r.error.code, message: r.error.message } : null, kjentIgjenSomManglendeKolonne: _dataRevColMissing(r.error) });
  return { 'select data_rev': kort(a), 'gjenopprettingens spørring (med data_rev)': kort(b), 'gjenopprettingens spørring (uten data_rev)': kort(c) };
})()`);
fs.writeFileSync('docs/263/probe/ekte-feil.json', JSON.stringify(ut, null, 1));
console.log(JSON.stringify(ut, null, 1));
await p.close();
process.exit(0);
