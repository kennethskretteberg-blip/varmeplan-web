// 264 (fra 263): kjører ÉN regresjonstest i en ny fane og skriver ut de røde deltestene.
//   node docs/264/probe/en.mjs _vendorRegressionTest264
import { openPage } from '../../198/probe/cdp.mjs';
const n = process.argv[2] || '_vendorRegressionTest264';
const p = await openPage((process.argv[3] || 'http://localhost:4000') + '/');
try {
  const ut = await p.eval(`(async () => {
    try { await _loadProducts(); } catch (e) {}
    if (typeof ${n} !== 'function') return { raw: 'finnes ikke som global' };
    const t = await ${n}();
    const arr = Array.isArray(t) ? t : (t && Array.isArray(t.results) ? t.results : null);
    if (!arr) return { raw: String(JSON.stringify(t)).slice(0, 300) };
    const fail = arr.filter(x => !(x.ok === true || x.pass === true));
    return { pass: arr.length - fail.length, total: arr.length,
             fail: fail.map(x => ({ name: x.name || x.label, expected: x.expected, got: String(typeof x.got === 'string' ? x.got : JSON.stringify(x.got)).slice(0, 400) })) };
  })()`);
  console.log(JSON.stringify(ut, null, 1));
  const feil = p.events.filter(e => e.method === 'Runtime.exceptionThrown').map(e => JSON.stringify(e.params.exceptionDetails).slice(0, 400));
  if (feil.length) console.log('UNNTAK I SIDEN:', feil.slice(0, 5));
} catch (e) { console.log('KASTER:', String(e.message).slice(0, 1500)); }
await p.close();
process.exit(0);
