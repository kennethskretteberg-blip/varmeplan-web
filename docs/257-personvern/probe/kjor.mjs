// 257-personvern: kjører regresjonstester i headless Chrome (port 9333) mot http://localhost:4000/.
//   node docs/257-personvern/probe/kjor.mjs _personvernRegressionTest251      → én test, skriver alle deltester
//   node docs/257-personvern/probe/kjor.mjs alle                              → hele suiten → alle-etter.json,
//                                                                               sammenlignet med docs/257/probe/alle-257-etter.json (HEAD)
import fs from 'node:fs';
import { openPage } from '../../198/probe/cdp.mjs';
const arg = process.argv[2] || 'alle';
const url = 'http://localhost:4000/';
const kjor = async (n, fullt) => {
  const p = await openPage(url);
  try {
    return await p.eval(`(async () => {
      try { await _loadProducts(); } catch (e) {}
      if (typeof ${n} !== 'function') return { raw: 'finnes ikke som global' };
      const t = await ${n}();
      const arr = Array.isArray(t) ? t : (t && Array.isArray(t.results) ? t.results : null);
      if (!arr) return { raw: String(JSON.stringify(t)).slice(0, 200) };
      const fail = arr.filter(x => !(x.ok === true || x.pass === true));
      return { pass: arr.length - fail.length, total: arr.length, fail: fail.map(x => (x.name || x.label || JSON.stringify(x).slice(0, 120)) + ${fullt ? `' → ' + JSON.stringify(x.got)` : `''`}), alle: ${fullt ? 'arr.map(x => (x.ok ? "OK   " : "FEIL ") + x.name)' : 'undefined'} };
    })()`);
  } catch (e) { return { unntak: String(e.message).slice(0, 200) }; }
  finally { await p.close(); }
};
if (arg !== 'alle') {
  const r = await kjor(arg, true);
  console.log(arg, r.total != null ? r.pass + '/' + r.total : JSON.stringify(r));
  (r.alle || []).forEach(x => console.log('  ' + x));
  (r.fail || []).forEach(x => console.log('  RØD: ' + x));
  process.exit(0);
}
const html = fs.readFileSync('index.html', 'utf8');
const names = [...new Set([...html.matchAll(/^(?:async )?function (_[A-Za-z0-9]*RegressionTest[0-9]*)\b/gm)].map(m => m[1]))];
const e = {};
for (const n of names) e[n] = await kjor(n, false);
fs.writeFileSync('docs/257-personvern/probe/alle-etter.json', JSON.stringify(e, null, 1));
const h = JSON.parse(fs.readFileSync('docs/257/probe/alle-257-etter.json', 'utf8'));
const kort = x => x.total != null ? x.pass + '/' + x.total + (x.fail && x.fail.length ? ' [' + x.fail.join(' | ') + ']' : '') : (x.unntak ? 'KASTER' : JSON.stringify(x).slice(0, 60));
const rode = x => Object.keys(x).filter(n => !(x[n].total != null && x[n].pass === x[n].total));
const sum = x => Object.values(x).reduce((s, v) => s + (v.total || 0), 0);
console.log('HEAD:', Object.keys(h).length, 'tester,', rode(h).length, 'røde,', sum(h), 'deltester');
console.log('NÅ:  ', Object.keys(e).length, 'tester,', rode(e).length, 'røde,', sum(e), 'deltester');
for (const n of Object.keys(e)) {
  if (!(n in h)) console.log('  NY', n, kort(e[n]));
  else if (kort(h[n]) !== kort(e[n])) console.log('  ULIK', n, 'HEAD', kort(h[n]).slice(0, 200), '→ nå', kort(e[n]).slice(0, 200));
}
console.log('mangler nå:', Object.keys(h).filter(n => !(n in e)).join(', ') || 'ingen');
console.log('røde nå:'); rode(e).forEach(n => console.log('  ', n, kort(e[n]).slice(0, 160)));
process.exit(0);
