// 265: rydder en prøve-opprinnelse (localhost:<port>) i headless Chrome etter en avbrutt kjøring:
// lukker faner mot porten, avregistrerer service workeren, sletter cacher og offline-lageret, og
// logger ut lokalt (økta i localStorage). Starter prøvetjeneren selv hvis porten ikke svarer.
//   node docs/265/probe/rydd.mjs 4067
import { openPage, sov } from '../../198/probe/cdp.mjs';
import { spawn } from 'node:child_process';
const PORT = Number(process.argv[2]);
if (!PORT || PORT === 4000) { console.log('oppgi en prøveport (ikke 4000)'); process.exit(1); }
const BASE = 'http://localhost:' + PORT;
let lukket = 0;
for (const t of await (await fetch('http://127.0.0.1:9333/json/list')).json()) {
  if (t.type === 'page' && String(t.url).startsWith(BASE)) { try { await fetch('http://127.0.0.1:9333/json/close/' + t.id); lukket++; } catch (e) {} }
}
let tjener = null;
const svarer = async () => { try { const r = await fetch(BASE + '/__build.json'); await r.text(); return true; } catch (e) { return false; } };
if (!(await svarer())) { tjener = spawn('node', ['docs/265/probe/server.cjs', String(PORT)], { stdio: 'ignore' }); for (let i = 0; i < 50 && !(await svarer()); i++) await sov(100); }
const p = await openPage(null);
await p.send('Page.navigate', { url: BASE + '/' }); await sov(5000);
const r = await p.eval(`(async () => {
  const foer = { sw: (await navigator.serviceWorker.getRegistrations()).length, cacher: (await caches.keys()).length, flagg: localStorage.getItem('vp_offline_paa'), okt: Object.keys(localStorage).some(k => /^sb-.*-auth-token$/.test(k)) };
  try { if (typeof _db !== 'undefined' && _db) await _db.auth.signOut({ scope: 'local' }); } catch (e) {}
  for (const k of Object.keys(localStorage)) if (/^sb-.*-auth-token/.test(k) || k === 'vp_offline_paa') localStorage.removeItem(k);
  for (const x of await navigator.serviceWorker.getRegistrations()) await x.unregister();
  for (const k of await caches.keys()) await caches.delete(k);
  try { if (typeof _offDb !== 'undefined' && _offDb._db) { _offDb._db.close(); _offDb._db = null; } } catch (e) {}
  const slettet = await new Promise(r => { const q = indexedDB.deleteDatabase('varmeplan_offline'); q.onsuccess = () => r('slettet'); q.onerror = () => r('feil'); q.onblocked = () => r('opptatt'); });
  return { foer, etter: { sw: (await navigator.serviceWorker.getRegistrations()).length, cacher: (await caches.keys()).length, db: slettet, okt: Object.keys(localStorage).some(k => /^sb-.*-auth-token$/.test(k)) } };
})()`);
console.log(JSON.stringify({ port: PORT, fanerLukket: lukket, ...r }));
await p.close();
if (tjener) tjener.kill();
process.exit(0);
