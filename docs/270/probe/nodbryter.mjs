// 270: nødbryteren for sw.js (fila /sw-av.txt med teksten VARMEPLAN-SW-AV), ende-til-ende.
// Egen port (egen opprinnelse = eget lager, egen service worker), så ingenting på localhost:4000 røres.
//   node docs/270/probe/nodbryter.mjs [port]
// Leser bare fra databasen («Ta med offline» henter raden). Ingen prosjekter åpnes med nett, ingen lås
// tas, ingenting lagres i skyen. Én kopi merkes som «ikke sendt» rett i lageret på maskinen, for å se
// at nødbryteren ikke rører usendt arbeid. Prosjektnavn skrives ikke til fil.
import { openPage, sov } from '../../198/probe/cdp.mjs';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const PORT = Number(process.argv[2] || 4091);
const BASE = 'http://localhost:' + PORT;
const HER = 'docs/270/probe';
const BRYTER = path.join(HER, '.sw-av');
const ut = { port: PORT, start: new Date().toISOString(), steg: {} };
const sjekker = [];
const sjekk = (navn, ok, fikk) => { sjekker.push({ navn, ok: !!ok, fikk }); console.log((ok ? '  ok  ' : '  RØD ') + navn + (ok ? '' : '  → ' + JSON.stringify(fikk))); };
const bryter = tekst => { if (tekst == null) { try { fs.unlinkSync(BRYTER); } catch (e) {} } else fs.writeFileSync(BRYTER, tekst); };
bryter(null);

let tjener = null;
async function startTjener() {
  tjener = spawn('node', [path.join(HER, 'server.cjs'), String(PORT)], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { await sov(100); try { const r = await fetch(BASE + '/__build.json'); if (r.ok) { await r.text(); return; } } catch (e) {} }
  throw new Error('tjeneren startet ikke');
}
async function stoppTjener() {
  if (!tjener) return;
  const t = tjener; tjener = null;
  await new Promise(r => { t.once('exit', r); t.kill(); });
  for (let i = 0; i < 30; i++) { try { await fetch(BASE + '/__build.json'); await sov(100); } catch (e) { return; } }
  throw new Error('tjeneren stoppet ikke');
}

const p = await openPage(null);
await p.send('Network.enable');
await p.send('Network.setCacheDisabled', { cacheDisabled: true });
const nett = av => p.send('Network.emulateNetworkConditions', { offline: !!av, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
const skriv = [];
const hostSkriv = () => { for (const e of p.events) if (e.method === 'Network.requestWillBeSent') { const q = e.params.request; if (/\/rest\/v1\/(romtegner_projects|project_versions)/.test(q.url) && !['GET', 'HEAD', 'OPTIONS'].includes(q.method)) skriv.push(q.method + ' ' + q.url.split('/rest/v1/')[1].slice(0, 50)); } };
async function gaa(url, vent = 5000) {
  hostSkriv();
  p.events.length = 0;
  await p.send('Page.navigate', { url });
  for (let i = 0; i < 150; i++) { await sov(200); if (p.events.some(e => e.method === 'Page.loadEventFired')) break; }
  await sov(vent);
}
const feilISiden = () => p.events.filter(e => e.method === 'Runtime.exceptionThrown').map(e => ((e.params.exceptionDetails.exception && e.params.exceptionDetails.exception.description) || e.params.exceptionDetails.text || '').slice(0, 300));
const lager = () => p.eval(`(async () => {
  const cacher = await caches.keys(); let iCache = 0; for (const c of cacher) iCache += (await (await caches.open(c)).keys()).length;
  const reg = await navigator.serviceWorker.getRegistrations();
  let kopier = null; try { kopier = (await _offDb.all('prosjekter')).map(k => ({ usynket: k.usynket === true, lagreId: k.lagreId || null, bytes: JSON.stringify(k.data).length })); } catch (e) {}
  return { cacher, iCache, reg: reg.length, flagg: localStorage.getItem('vp_offline_paa'), styrt: !!navigator.serviceWorker.controller, kopier }; })()`);
const tilstand = () => p.eval(`({ utenNett: typeof _offUtenNett !== 'undefined' && _offUtenNett, bruker: typeof _currentUser !== 'undefined' && !!_currentUser,
  liste: (typeof _cachedProjects !== 'undefined' && _cachedProjects) ? _cachedProjects.length : null,
  skjerm: ['auth-screen', 'project-list-screen', 'app'].filter(id => { const e = document.getElementById(id); return e && getComputedStyle(e).display !== 'none'; }),
  linjer: Array.from(document.querySelectorAll('#vp-linjer .vp-linje')).map(e => e.textContent.trim().slice(0, 90)), tekst: document.body.innerText.slice(0, 120) })`);
const fingeravtrykk = () => p.eval(`(async () => { const alle = await _offDb.all('prosjekter'); const tekst = JSON.stringify(alle.filter(k => k.usynket === true));
  const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(tekst))); return { antall: alle.filter(k => k.usynket === true).length, sha: Array.from(b).map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 16) }; })()`);

try {
  await startTjener();
  // ── 0 · rent utgangspunkt på denne opprinnelsen ───────────────────────────────────────────
  await gaa(BASE + '/?dev', 6000);
  await p.eval(`(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k);
    await new Promise(r => { const q = indexedDB.deleteDatabase('varmeplan_offline'); q.onsuccess = q.onerror = q.onblocked = r; }); localStorage.removeItem('vp_offline_paa'); })()`);
  await gaa(BASE + '/?dev', 7000);
  await gaa(BASE + '/', 6000);

  // ── A · før: nødbryteren er AV (fila finnes ikke) ────────────────────────────────────────
  console.log('A · utgangspunkt');
  const svarUten = await p.eval(`fetch('/sw-av.txt', { cache: 'no-store' }).then(async r => ({ status: r.status, merke: (await r.text()).includes('VARMEPLAN-SW-AV') }))`);
  ut.steg.A_fil = svarUten;
  sjekk('A1 uten fila svarer tjeneren ikke med merket', svarUten.merke === false, svarUten);
  const valg = await p.eval(`(() => { const ok = (_cachedProjects || []).filter(x => !x._deletedAt && _offKanTaMed(x)); const finn = nr => ok.find(x => String(x._projectNo) === String(nr));
    const a = [353, 406, 6, 23].map(finn).find(Boolean) || ok[0], b = [286, 108, 270, 3].map(finn).find(Boolean) || ok[1]; return { a: a && a.id, b: b && b.id, nrA: a && a._projectNo, nrB: b && b._projectNo }; })()`);
  ut.steg.A_valg = { nrA: valg.nrA, nrB: valg.nrB };
  const tok = await p.eval(`_offTaMed(${JSON.stringify(valg.a)})`);
  const a = await lager();
  sjekk('A2 ett prosjekt tatt med: programkopien finnes (44 filer), flagget står', tok === true && a.cacher.length === 1 && a.iCache === 44 && a.flagg === '1' && a.kopier.length === 1, a);
  // Én kopi merkes «ikke sendt» rett i lageret (ingen lagring i skyen): nødbryteren skal aldri røre den.
  await p.eval(`_offDb.endre('prosjekter', ${JSON.stringify(valg.a)}, c => Object.assign(c, { usynket: true, lagreId: 'l-270-proeve', lokaltLagret: Date.now(), usynketSiden: Date.now() }))`);
  const fa = await fingeravtrykk();
  sjekk('A3 kopien står som «ikke sendt» (laget for prøven)', fa.antall === 1, fa);

  // ── B · fila finnes, men med FEIL innhold: skal ikke slå av noe ──────────────────────────
  console.log('B · feil innhold i fila');
  bryter('<!DOCTYPE html><html><body>en feilside, ikke merket</body></html>');
  await gaa(BASE + '/', 6000);
  const b1 = await lager();
  sjekk('B1 en feilside på /sw-av.txt slår IKKE av: kopien står', b1.cacher.length === 1 && b1.iCache === 44 && b1.reg === 1, b1);
  bryter('');
  await gaa(BASE + '/', 6000);
  const b2 = await lager();
  sjekk('B2 en tom fil slår IKKE av: kopien står', b2.cacher.length === 1 && b2.iCache === 44 && b2.reg === 1, b2);

  // ── C · nødbryteren PÅ ───────────────────────────────────────────────────────────────────
  console.log('C · nødbryteren på');
  bryter('VARMEPLAN-SW-AV\n');
  await gaa(BASE + '/', 7000);
  const c1 = await lager(), c1t = await tilstand(), c1f = feilISiden();
  ut.steg.C = { lager: c1, tilstand: { ...c1t, tekst: undefined }, feil: c1f };
  sjekk('C1 første lasting med nett: programkopien er slettet', c1.cacher.length === 0 && c1.iCache === 0, c1);
  sjekk('C2 appen virker som vanlig med nett (innlogget, lista lastet, ingen JS-feil)', c1t.bruker && c1t.liste > 0 && c1t.skjerm.includes('project-list-screen') && c1f.length === 0, { c1t, c1f });
  const fc = await fingeravtrykk();
  sjekk('C3 prosjektkopiene er ikke rørt — den usendte er byte for byte den samme', c1.kopier.length === 1 && fc.antall === 1 && fc.sha === fa.sha, { fa, fc });
  sjekk('C4 flagget står (offline kommer tilbake av seg selv når fila fjernes)', c1.flagg === '1', c1.flagg);
  const c5 = await p.eval(`_offSwSend({ type: 'vp-offline', on: true }, 20000)`);
  const c5l = await lager();
  sjekk('C5 workeren nekter å lage kopien på nytt så lenge fila ligger der', (!c5 || c5.ok === false) && c5l.cacher.length === 0, { c5, cacher: c5l.cacher });
  // «Ta med offline» på et prosjekt til mens bryteren står på
  let toast = null;
  if (valg.b) {
    toast = await p.eval(`(async () => { const t = []; const ekte = window._showToast; window._showToast = (m, s) => { t.push(String(m)); return ekte(m, s); };
      const r = await _offTaMed(${JSON.stringify(valg.b)}); window._showToast = ekte; return { r, t }; })()`);
    const c6 = await lager();
    sjekk('C6 «Ta med offline» sier nei med en tydelig melding, og legger ikke igjen en halv kopi', toast.r === false && toast.t.some(x => /Kunne ikke lagre Varmeplan på denne maskinen/.test(x)) && c6.kopier.length === 1 && c6.cacher.length === 0, { toast, c6 });
    const fc6 = await fingeravtrykk();
    sjekk('C7 den usendte kopien er fortsatt urørt', fc6.sha === fa.sha, { fa, fc6 });
  }
  // andre lasting med bryteren på: fortsatt ingen kopi, fortsatt vanlig app
  await gaa(BASE + '/', 7000);
  const c8 = await lager(), c8t = await tilstand();
  sjekk('C8 neste lasting: fortsatt ingen kopi, appen virker', c8.cacher.length === 0 && c8t.bruker && c8t.liste > 0, { c8, c8t: { ...c8t, tekst: undefined } });
  // uten nett mens bryteren står på: appen starter ikke fra en kopi (offline er AV)
  await stoppTjener(); await nett(true);
  await gaa(BASE + '/', 2500);
  let c9 = null; try { c9 = await p.eval(`({ tekst: document.body ? document.body.innerText.slice(0, 120) : '', app: typeof _offDb !== 'undefined' })`); } catch (e) { c9 = { kastet: String(e.message).slice(0, 80) }; }
  ut.steg.C_utenNett = c9;
  sjekk('C9 uten nett mens bryteren står på: Varmeplan starter IKKE fra en kopi', c9 && c9.app !== true, c9);
  await nett(false); await startTjener();

  // ── D · nødbryteren AV igjen ─────────────────────────────────────────────────────────────
  console.log('D · fila fjernet');
  bryter(null);
  await gaa(BASE + '/', 9000);
  const d1 = await p.eval(`(async () => { await new Promise(r => setTimeout(r, 3000)); return { cacher: await caches.keys(), st: await _offSwSend({ type: 'vp-status' }, 4000) }; })()`);
  const d1l = await lager();
  ut.steg.D = { d1, lager: d1l };
  sjekk('D1 neste oppstart med nett lager programkopien på nytt (44 filer)', d1.cacher.length === 1 && d1.st && d1.st.paa === true && d1l.iCache === 44, { d1, iCache: d1l.iCache });
  const fd = await fingeravtrykk();
  sjekk('D2 den usendte kopien ble ikke sendt, slettet eller endret underveis', fd.antall === 1 && fd.sha === fa.sha, { fa, fd });
  await stoppTjener(); await nett(true);
  await gaa(BASE + '/', 5000);
  const d3 = await tilstand(), d3f = feilISiden();
  sjekk('D3 uten nett: appen starter fra kopien igjen og viser prosjektet', d3.utenNett === true && d3.bruker && d3.liste === 1 && d3.skjerm.includes('project-list-screen') && d3f.length === 0, { ...d3, feil: d3f });
  await nett(false); await startTjener();
  hostSkriv();
  sjekk('E1 ingen skriving gikk til prosjekttabellen eller versjonshistorikken i databasen', skriv.length === 0, skriv);
} catch (e) {
  ut.kastet = String((e && e.stack) || e).slice(0, 1200);
  console.error('KASTET:', ut.kastet);
} finally {
  bryter(null);
  try { await nett(false); } catch (e) {}
  try { if (!tjener) await startTjener(); await gaa(BASE + '/', 1500);
    await p.eval(`(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); localStorage.removeItem('vp_offline_paa');
      await new Promise(r => { const q = indexedDB.deleteDatabase('varmeplan_offline'); q.onsuccess = q.onerror = q.onblocked = r; }); })()`); } catch (e) {}
  try { await stoppTjener(); } catch (e) {}
  await p.close();
}
ut.sjekker = sjekker;
ut.gode = sjekker.filter(s => s.ok).length; ut.av = sjekker.length;
fs.writeFileSync(path.join(HER, 'nodbryter.json'), JSON.stringify(ut, null, 1));
console.log(`\n${ut.gode}/${ut.av}` + (ut.kastet ? '  (KASTET)' : ''));
process.exit(ut.gode === ut.av && !ut.kastet ? 0 : 1);
