// 278: biter testen? Bytter én funksjon i fanen (ikke i fila) med en variant der regelen er tatt bort,
// og kjører _sourceKeepRegressionTest278. Hver mutasjon skal gi minst én rød.
//   node -e ' import("./docs/278/probe/mutasjon.mjs") ' x <adresse>
import fs from 'node:fs';
import { openPage, sov } from '../../198/probe/cdp.mjs';
const url = process.argv[2] || 'http://localhost:4278/';
const MUT = [
  ['ingen (kontroll)', null, null],
  ['lagringen tar ikke med merket (som før 278)', '_buildSaveData', s => s.replace('...(_projSource !== undefined ? { _source: _projSource } : {}),', '')],
  ['web setter merket selv på alle prosjekter', '_buildSaveData', s => s.replace('...(_projSource !== undefined ? { _source: _projSource } : {}),', '_source: "felt" + "app",')],
  ['åpningen leser ikke merket', '_restoreProject', s => s.replace('_projSource = _projSourceLes(data);', '')],
  ['bare «feltapp» slipper gjennom (verdien endres)', '_projSourceLes', s => s.replace('(data && data._source !== undefined) ? data._source : undefined', '(data && data._source === "felt" + "app") ? data._source : undefined')],
  ['«Dupliser» med nett beholder merket', '_duplicateProject', s => s.replace('_projSourceFjern(newData);', '')],
  ['«Dupliser» uten nett beholder merket', '_offDupliser', s => s.replace('_projSourceFjern(d);', '')],
  ['fjerningen gjør ingenting', '_projSourceFjern', s => s.replace('delete data._source;', '')],
  ['gammel versjon fra historikken tar bort merket', '_restoreVersion', s => s.replace('_projSourceBehold(() => _restoreProject(vRow.data))', '_restoreProject(vRow.data)')],
  ['«behold» beholder aldri', '_projSourceBehold', s => s.replace('if (id && _projSource === undefined) _projSource = foer;', '')],
  ['nytt prosjekt arver merket', '_resetProjectState', s => s.replace('_projSource = undefined;', '')],
  ['`_source` regnes som en del av formatet', '_dataFormatKeysNow', s => s.replace('for (const u of _DATA_FORMAT_UTENFOR) k.delete(u);', '')],
];
const ut = {};
for (const [navn, fn, mut] of MUT) {
  const p = await openPage(null);
  await p.goto(url); await sov(4000);
  const r = await p.eval(`(async () => {
    if (${fn ? 'true' : 'false'}) {
      const kilde = ${fn || 'String'}.toString();
      const ny = (${mut ? mut.toString() : 's => s'})(kilde);
      if (ny === kilde) return { feil: 'mutasjonen traff ikke koden' };
      (0, eval)('window.${fn} = ' + ny);
    }
    const t = await _sourceKeepRegressionTest278();
    return { gode: t.results.filter(x => x.ok).length, av: t.results.length, rode: t.results.filter(x => !x.ok).map(x => x.name.slice(0, 50)) };
  })()`);
  ut[navn] = r; console.log((fn && (r.feil || !r.rode.length) ? 'IKKE FANGET  ' : 'ok  ') + navn + ': ' + JSON.stringify(r).slice(0, 400));
  await p.close();
}
fs.writeFileSync('docs/278/probe/mutasjon.json', JSON.stringify(ut, null, 1));
process.exit(0);
