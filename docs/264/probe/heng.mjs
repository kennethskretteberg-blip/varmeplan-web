// 264: hvor henger _vendorRegressionTest264 mot den GAMLE tjeneren (4000, uten .woff2)? Hvert steg med tidsgrense.
//   node docs/264/probe/heng.mjs [base]
import { openPage } from '../../198/probe/cdp.mjs';
const p = await openPage((process.argv[2] || 'http://localhost:4000') + '/');
const steg = {
  skrift: `document.fonts.load('400 12px "Inter"', 'Åæø 123').then(a => a.map(f => f.status).join(','))`,
  woff2: `fetch('/vendor/fonts-1/inter-latin.woff2', { cache: 'no-store' }).then(r => r.status + ' ' + r.headers.get('content-type'))`,
  lisens: `fetch('/vendor/three-0.160.0/LICENSE', { cache: 'no-store' }).then(r => r.status + ' ' + r.headers.get('content-type'))`,
  three: `import('/vendor/three-0.160.0/three.module.min.js').then(T => T.REVISION)`,
  clipper: `_cblLoadClipper()`,
  fonter: `JSON.stringify([...document.fonts].map(f => f.status).reduce((o, s) => (o[s] = (o[s] || 0) + 1, o), {}))`,
};
for (const [n, uttrykk] of Object.entries(steg)) {
  const t0 = Date.now();
  let r; try { r = await p.eval(`Promise.race([${uttrykk}, new Promise(r => setTimeout(() => r('HENGER (8 s)'), 8000))])`); } catch (e) { r = 'KASTER ' + String(e.message).slice(0, 200); }
  console.log(n, '→', r, (Date.now() - t0) + ' ms');
}
await p.close(); process.exit(0);
