// 249 (kopi av docs/245/probe/alle.mjs, skriver til docs/249/probe): kjører ALLE regresjonstester
// (function _xxxRegressionTest[NNN]) i index.html, hver i sin fane, og skriver docs/249/probe/<TAG>.json.
//   TAG=alle-etter node docs/249/probe/alle.mjs        BARE=_a,_b begrenser til noen tester
import fs from 'node:fs';
import { openPage } from '../../245/probe/cdpklient.mjs';
const html = fs.readFileSync(process.env.SRC || 'index.html', 'utf8');
const names = [...new Set([...html.matchAll(/^(?:async )?function (_[A-Za-z0-9]*RegressionTest[0-9]*)\b/gm)].map(m => m[1]))];
const url = process.env.URL0 || 'http://localhost:4000/';
// Også som argumenter: node docs/249/probe/alle.mjs <TAG> [test1,test2]
if (process.argv[2]) process.env.TAG = process.argv[2];
if (process.argv[3]) process.env.BARE = process.argv[3];
const bare = process.env.BARE ? process.env.BARE.split(',') : null;
const ut = {};
for (const n of names) {
  if (bare && !bare.includes(n)) continue;
  const p = await openPage(url, 9333, 1, Number(process.env.W || 1400), Number(process.env.H || 900));
  try {
    ut[n] = await p.eval(`(async () => {
      try { await _loadProducts(); } catch (e) {}
      if (typeof ${n} !== 'function') return { raw: 'finnes ikke som global' };
      const t = await ${n}();
      const arr = Array.isArray(t) ? t : (t && Array.isArray(t.results) ? t.results : null);
      if (!arr) return { raw: String(JSON.stringify(t)).slice(0, 200) };
      const fail = arr.filter(x => !(x.ok === true || x.pass === true));
      return { pass: arr.length - fail.length, total: arr.length, fail: fail.map(x => (x.name || x.label || JSON.stringify(x).slice(0, 120)) + (x.got !== undefined ? ' ⇒ ' + String(JSON.stringify(x.got)).slice(0, 400) : '')) };
    })()`);
  } catch (e) { ut[n] = { unntak: String(e.message).slice(0, 200) }; }
  await p.close();
  console.log(n, JSON.stringify(ut[n]).slice(0, 300));
}
fs.writeFileSync(`docs/249/probe/${process.env.TAG || 'alle'}.json`, JSON.stringify(ut, null, 1));
console.log('tester:', Object.keys(ut).length, '→', process.env.TAG);
process.exit(0);
