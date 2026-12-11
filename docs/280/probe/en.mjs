// 280: kjører én regresjonstest i en ny fane og skriver de røde radene.
//   node -e ' import("./docs/280/probe/en.mjs") ' x <adresse> <testnavn> [bredde]
import { openPage, sov } from '../../198/probe/cdp.mjs';
const p = await openPage(null);
if (process.argv[4]) await p.send('Emulation.setDeviceMetricsOverride', { width: +process.argv[4], height: 900, deviceScaleFactor: 1, mobile: false });
await p.goto(process.argv[2] + '/');
await sov(1500);
const n = process.argv[3];
const r = await p.eval(`(async () => { try { await _loadProducts(); } catch (e) {} const t = await ${n}(); const a = Array.isArray(t) ? t : t.results;
  return { ok: a.filter(x => x.ok === true || x.pass === true).length, alle: a.length, rode: a.filter(x => !(x.ok === true || x.pass === true)) }; })()`);
console.log(n, r.ok + '/' + r.alle);
for (const x of r.rode) console.log('  RØD', JSON.stringify(x).slice(0, 700));
await p.close();
process.exit(0);
