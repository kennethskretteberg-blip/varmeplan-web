// 265 (fra 264): kjører ALLE regresjonstester (function _xxxRegressionTest[NNN]) i index.html, hver i sin fane.
//   node docs/265/probe/alle.mjs <tag> <adresse> [head]   → docs/265/probe/<tag>.json  (head = testnavnene leses fra HEAD)
import fs from 'node:fs';
import { openPage } from '../../198/probe/cdp.mjs';
const tag = process.argv[2] || 'alle';
import cp from 'node:child_process';
const html = process.argv[4] === 'head' ? cp.execFileSync('git', ['show', 'HEAD:index.html'], { maxBuffer: 1 << 28 }).toString() : fs.readFileSync('index.html', 'utf8');
const names = [...new Set([...html.matchAll(/^(?:async )?function (_[A-Za-z0-9]*RegressionTest[0-9]*)\b/gm)].map(m => m[1]))];
const url = (process.argv[3] || 'http://localhost:4000') + '/';   // 264: etter-kjøringen går mot 4064 (ny serve-varmeplan.js)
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
fs.writeFileSync(`docs/265/probe/${tag}.json`, JSON.stringify(ut, null, 1));
console.log('tester:', names.length, '→', tag);
process.exit(0);
