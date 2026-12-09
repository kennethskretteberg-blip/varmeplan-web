// 264: småsjekker av den kjørende dev-tjeneren og av headless Chrome.   node docs/264/probe/sjekk.mjs
import { openPage, sov } from '../../198/probe/cdp.mjs';
const BASE = process.argv[3] || 'http://localhost:4000';   // node docs/264/probe/sjekk.mjs vendor http://localhost:4064
for (const sti of ['/__build.json', '/personvern', '/personvern/index.html', '/vendor/fonts-1/fonts.css', '/vendor/fonts-1/inter-latin.woff2', '/vendor/three-0.160.0/three.module.min.js', '/vendor/three-0.160.0/LICENSE', '/vendor/INNHOLD.json']) {
  const r = await fetch(BASE + sti); const b = Buffer.from(await r.arrayBuffer());
  console.log(sti, r.status, r.headers.get('content-type'), b.length, sti === '/__build.json' ? b.toString() : JSON.stringify(b.toString('latin1', 0, 40)));
}
const p = await openPage(BASE + '/');
console.log('WebGL:', await p.eval(`(() => { const c = document.createElement('canvas'); return { webgl2: !!c.getContext('webgl2'), webgl: !!document.createElement('canvas').getContext('webgl') }; })()`));
const adr = process.argv[2] === 'vendor'
  ? ['/vendor/three-0.160.0/three.module.min.js', '/vendor/three-0.160.0/OrbitControls.js']
  : ['https://cdn.jsdelivr.net/npm/three@0.160.0/+esm', 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js/+esm'];
console.log('three:', await p.eval(`(async () => { try { const T = await import(${JSON.stringify(adr[0])}); const O = await import(${JSON.stringify(adr[1])});
  let gl = null; try { new T.WebGLRenderer(); gl = 'ok'; } catch (e) { gl = String(e.message).slice(0, 120); }
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 10), el = document.createElement('div'); document.body.appendChild(el);
  const k = new O.OrbitControls(cam, el);
  return { REVISION: T.REVISION, eksporter: Object.keys(T).length, orbit: typeof O.OrbitControls, sammeThree: k.target instanceof T.Vector3, WebGLRenderer: gl }; } catch (e) { return { feil: String(e) }; } })()`));
await sov(200); await p.close(); process.exit(0);
