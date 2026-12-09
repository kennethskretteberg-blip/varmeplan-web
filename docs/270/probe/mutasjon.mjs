// 270: biter testen? Bytter _dataRevPatch i fanen (ikke i fila) med varianter der sikringen er tatt bort,
// og kjører _offlineHardeningRegressionTest270.   node docs/270/probe/mutasjon.mjs [adresse]
import fs from 'node:fs';
import { openPage, sov } from '../../198/probe/cdp.mjs';
const url = process.argv[2] || 'http://localhost:4092/';
const MUT = {
  'ingen (kontroll)': null,
  'skriver uten betingelse på revisjonen': s => s.replace(".eq('id', projectId).eq('data_rev', rad.data_rev).select('id, data_rev')", ".eq('id', projectId).select('id, data_rev')"),
  'leser ikke på nytt når skrivingen traff 0 rader': s => s.replace("if (u.data && u.data.length) return { ok: true, rev: u.data[0].data_rev };", "return { ok: true, rev: (u.data && u.data[0] || {}).data_rev };"),
  'feil fra databasen regnes som ok': s => s.replace("return { ok: false, feil: u.error };\n      }", "return { ok: true };\n      }"),
  'uten kolonnen: slår av revisjonen globalt': s => s.replace("medRev = false;\n      les =", "medRev = false; _dataRevDisabled = true;\n      les ="),
};
const ut = {};
for (const [navn, fn] of Object.entries(MUT)) {
  const p = await openPage(null);
  await p.goto(url); await sov(5000);
  const r = await p.eval(`(async () => {
    const kilde = _dataRevPatch.toString();
    const mut = ${fn ? '(' + fn.toString() + ')(kilde)' : 'kilde'};
    if (${fn ? 'true' : 'false'} && mut === kilde) return { feil: 'mutasjonen traff ikke koden' };
    (0, eval)('window._dataRevPatch = ' + mut);
    const t = await _offlineHardeningRegressionTest270();
    return { gode: t.results.filter(x => x.ok).length, av: t.results.length, rode: t.results.filter(x => !x.ok).map(x => x.name.slice(0, 60)) };
  })()`);
  ut[navn] = r; console.log(navn + ': ' + JSON.stringify(r));
  await p.close();
}
fs.writeFileSync('docs/270/probe/mutasjon.json', JSON.stringify(ut, null, 1));
process.exit(0);
