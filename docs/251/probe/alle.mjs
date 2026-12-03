// 251 (kopi av docs/249/probe/alle.mjs, skriver til docs/251/probe): kjører ALLE regresjonstester
// (function _xxxRegressionTest[NNN]) i index.html, hver i sin fane, og skriver docs/251/probe/<TAG>.json.
//   node docs/251/probe/alle.mjs <TAG> [test1,test2]
import fs from 'node:fs';
import { openPage } from '../../245/probe/cdpklient.mjs';
const html = fs.readFileSync('index.html', 'utf8');
const names = [...new Set([...html.matchAll(/^(?:async )?function (_[A-Za-z0-9]*RegressionTest[0-9]*)\b/gm)].map(m => m[1]))];
const url = 'http://localhost:4000/';
const TAG = process.argv[2] || 'alle';
const bare = process.argv[3] ? process.argv[3].split(',') : null;
const ut = {};
for (const n of names) {
  if (bare && !bare.includes(n)) continue;
  const p = await openPage(url, 9333, 1, 1400, 900);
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
fs.writeFileSync(`docs/251/probe/${TAG}.json`, JSON.stringify(ut, null, 1));
console.log('tester:', Object.keys(ut).length, '→', TAG);
process.exit(0);
