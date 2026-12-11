// Kjører én regresjonstest i en ny fane. Bruk: node docs/289/probe/en.mjs <testnavn> [adresse]
import { openPage } from '../../168/cdp/cdp.mjs';
const navn = process.argv[2];
const URL = process.argv[3] || 'http://localhost:4000/';
const p = await openPage(URL);
try {
  const r = await p.eval(`(async () => {
    try { await _loadProducts(); } catch(e) {}
    const t = await ${navn}();
    const arr = Array.isArray(t) ? t : (t && Array.isArray(t.results) ? t.results : []);
    const fail = arr.filter(x => !(x.ok === true || x.pass === true));
    return { pass: arr.length - fail.length, total: arr.length, fail };
  })()`);
  console.log(navn, r.pass + '/' + r.total);
  for (const f of r.fail) console.log('  RØD', JSON.stringify(f).slice(0, 1500));
} catch (e) { console.log('FEIL', String(e.message).slice(0, 2000)); }
await p.close();
