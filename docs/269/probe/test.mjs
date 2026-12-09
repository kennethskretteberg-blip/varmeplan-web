// 268 (fra 267): laster siden, viser JS-feil ved innlasting og kjører de navngitte regresjonstestene.
//   node docs/268/probe/test.mjs <adresse> <test1> [test2 …]
import { openPage, sov } from '../../198/probe/cdp.mjs';
const url = process.argv[2];
const tester = process.argv.slice(3);
const p = await openPage(null);
await p.send('Log.enable');
await p.goto(url);
await sov(6000);
const feil = p.events.filter(e => e.method === 'Runtime.exceptionThrown').map(e => (e.params.exceptionDetails.exception && e.params.exceptionDetails.exception.description || e.params.exceptionDetails.text || '').slice(0, 500));
console.log('JS-feil ved innlasting:', JSON.stringify(feil));
for (const t of tester) {
  let ut;
  try {
    ut = await p.eval(`(async () => { if (typeof ${t} !== 'function') return { mangler: true }; const r = await ${t}(); const rs = r.results || []; return { ok: r.ok, n: rs.length, gode: rs.filter(x => x.ok).length, rode: rs.filter(x => !x.ok).map(x => ({ name: x.name, got: x.got })) }; })()`);
  } catch (e) { ut = { evalFeil: e.message }; }
  console.log(t + ': ' + JSON.stringify(ut, null, 1).slice(0, 9000));
}
await p.close();
process.exit(0);
