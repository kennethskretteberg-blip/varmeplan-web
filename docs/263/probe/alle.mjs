// 263: som docs/198/probe/alle.mjs, men med argv i stedet for miljøvariabler.
//   node docs/263/probe/alle.mjs <tag>            → docs/263/probe/<tag>.json
// Kjører ALLE regresjonstester (function _xxxRegressionTest[NNN]) i index.html, hver i sin fane.
import fs from 'node:fs';
import { openPage } from '../../198/probe/cdp.mjs';
const tag = process.argv[2] || 'alle';
const html = fs.readFileSync('index.html', 'utf8');
const names = [...new Set([...html.matchAll(/^(?:async )?function (_[A-Za-z0-9]*RegressionTest[0-9]*)\b/gm)].map(m => m[1]))];
const url = 'http://localhost:4000/';
const ut = {};
for (const n of names) {
  const p = await openPage(url);
  try {
    ut[n] = await p.eval(`(async () => {
      try { await _loadProducts(); } catch (e) {}
      if (typeof ${n} !== 'function') return { raw: 'finnes ikke som global' };
      const t = await ${n}();
      const arr = Array.isArray(t) ? t : (t && Array.isArray(t.results) ? t.results : null);
      if (!arr) return { raw: String(JSON.stringify(t)).slice(0, 200) };
      const fail = arr.filter(x => !(x.ok === true || x.pass === true));
      return { pass: arr.length - fail.length, total: arr.length, fail: fail.map(x => x.name || x.label || JSON.stringify(x).slice(0, 120)) };
    })()`);
  } catch (e) { ut[n] = { unntak: String(e.message).slice(0, 200) }; }
  await p.close();
}
fs.writeFileSync(`docs/263/probe/${tag}.json`, JSON.stringify(ut, null, 1));
console.log('tester:', names.length, '→', tag);
process.exit(0);
