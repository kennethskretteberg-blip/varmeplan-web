// 275: ende-til-ende med nettet av — «Alle aktive prosjekter» slås på med ekte klikk i panelet, hentingen
// går til den er ferdig, nettet slås av og tjeneren stoppes, siden lastes på nytt, og et prosjekt som
// IKKE var valgt ut, åpnes. Måler samtidig tid og plass for første henting.
//   node docs/275/probe/e2e.mjs [port]
//
// EKTE: nettleseren, service workeren, IndexedDB, panelet (ekte klikk), hentingen, oppstart uten nett —
//       og DATABASEN (dev-innloggingen). Bare LESING: skriptet ser på alle forespørsler og blir rødt hvis
//       én skriving går til prosjekttabellene. Ingen prosjekter endres, så synken har ingenting å sende.
// Egen port (egen opprinnelse = eget lager, egen service worker), så ingenting på localhost:4000 røres.
import { openPage, sov } from '../../198/probe/cdp.mjs';
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const PORT = Number(process.argv[2] || 4276);
const BASE = 'http://localhost:' + PORT;
const BILDER = 'docs/275';
const ut = { port: PORT, start: new Date().toISOString(), steg: {} };
const sjekker = [];
const sjekk = (navn, ok, fikk) => { sjekker.push({ navn, ok: !!ok, fikk: ok ? undefined : fikk }); console.log((ok ? '  ok  ' : '  RØD ') + navn + (ok ? '' : '  → ' + JSON.stringify(fikk).slice(0, 600))); };
const J = x => JSON.stringify(x);

let tjener = null;
async function startTjener() {
  tjener = spawn('node', ['docs/265/probe/server.cjs', String(PORT)], { stdio: 'ignore' });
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
// Alt som ikke er lesing mot prosjekttabellene, er en feil i denne prøven.
const ekteSkriv = []; let lest = 0;
const hostSkriv = () => { for (const e of p.events) if (e.method === 'Network.requestWillBeSent') { const q = e.params.request;
  if (/\/rest\/v1\/(romtegner_projects|project_versions|project_offline_marks)/.test(q.url)) { if (q.method === 'GET' || q.method === 'HEAD' || q.method === 'OPTIONS') lest++; else ekteSkriv.push(q.method + ' ' + q.url.split('/rest/v1/')[1].slice(0, 60)); } } p.events.length = 0; };
async function gaa(url, vent = 5000) {
  hostSkriv();
  await p.send('Page.navigate', { url });
  for (let i = 0; i < 150; i++) { await sov(200); if (p.events.some(e => e.method === 'Page.loadEventFired')) break; }
  await sov(vent);
}
const feilISiden = () => p.events.filter(e => e.method === 'Runtime.exceptionThrown').map(e => ((e.params.exceptionDetails.exception && e.params.exceptionDetails.exception.description) || e.params.exceptionDetails.text || '').slice(0, 300));
const rydd = `(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k);
  await new Promise(r => { const q = indexedDB.deleteDatabase('varmeplan_offline'); q.onsuccess = q.onerror = q.onblocked = r; });
  localStorage.removeItem('vp_offline_paa'); localStorage.removeItem('vp_offline_valg'); localStorage.removeItem('vp_offline_maskin'); })()`;
const ventPaa = async (uttrykk, ms, steg = 400) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await p.eval(uttrykk)) return Date.now() - t0; await sov(steg); } return -1; };
const tilstand = () => p.eval(`({ utenNett: typeof _offUtenNett !== 'undefined' && _offUtenNett, bruker: typeof _currentUser !== 'undefined' && !!_currentUser, id: _supabaseProjectId,
  tattMed: typeof _offTattMed !== 'undefined' ? _offTattMed.size : null, auto: typeof _offTattMed !== 'undefined' ? [..._offTattMed.values()].filter(m => m.auto).length : null,
  flagg: localStorage.getItem('vp_offline_paa'), valg: typeof _offValg === 'function' ? _offValg() : null, maskin: localStorage.getItem('vp_offline_maskin'),
  skjerm: ['auth-screen', 'project-list-screen', 'app'].filter(id => { const e = document.getElementById(id); return e && getComputedStyle(e).display !== 'none'; }),
  rader: document.querySelectorAll('#pl-tbody tr.pl-tr').length, merker: document.querySelectorAll('#pl-tbody .pl-off-badge').length,
  linjer: Array.from(document.querySelectorAll('#vp-linjer .vp-linje')).map(e => e.querySelector('span').textContent.trim()),
  ro: S.ui.readOnly, grunn: (typeof _roReason !== 'undefined' && _roReason) ? _roReason.kind : null, alle: typeof _offAlle !== 'undefined' ? Object.assign({}, _offAlle) : null })`);
const panel = () => p.eval(`(() => { const o = document.getElementById('off-panel-ov'); if (!o) return null;
  const en = op => { const e = o.querySelector('[data-op="' + op + '"]'); return e ? e.textContent.trim() : null; };
  const boks = o.firstElementChild.getBoundingClientRect();
  return { sum: en('sum'), status: en('alle-status'), spor: en('valg-spor'), autoSum: en('auto-sum'), nett: en('valg-nett'), fot: en('fot'), innenfor: boks.top >= 0 && boks.bottom <= innerHeight,
    valgt: (o.querySelector('input[name="off-valg"]:checked') || {}).value || null, av: Array.from(o.querySelectorAll('input[name="off-valg"]')).every(i => i.disabled), rader: o.querySelectorAll('.off-panel-rad').length }; })()`);
const skjerm = navn => p.shot(BILDER + '/' + navn, { x: 0, y: 0, width: 1400, height: 900 });
const plass = () => p.eval(`(async () => { const e = await navigator.storage.estimate(); return { bruk: e.usage, kvote: e.quota, varig: await navigator.storage.persisted() }; })()`);
const jsFeil = [];
const samle = () => { jsFeil.push(...feilISiden()); hostSkriv(); };

try {
  await startTjener();
  await gaa(BASE + '/?dev', 6000);
  await p.eval(rydd);
  await gaa(BASE + '/?dev', 7000);
  await gaa(BASE + '/', 6000);   // andre lasting: nå styrer workeren siden

  // ── A · før valget ──────────────────────────────────────────────────────────────────────────────
  console.log('A · før valget');
  const a0 = await p.eval(`(async () => { const dbs = indexedDB.databases ? (await indexedDB.databases()).map(d => d.name) : []; const cacher = await caches.keys();
    return { bruker: !!_currentUser, kan: _offBrukerKan(), flagg: localStorage.getItem('vp_offline_paa'), valg: _offValg(), lager: dbs.includes('varmeplan_offline'), cacher: cacher.length,
      meny: /På denne maskinen/.test(_avatarMenuHTML('dash')), timer: !!_offAlleTimer }; })()`);
  ut.steg.A = a0;
  sjekk('A1 før valget: «Bare valgte», ikke noe lager, ingen cache, ingen henting i gang — menyvalget finnes', a0.bruker && a0.kan && a0.flagg === null && a0.valg === 'valgte' && a0.lager === false && a0.cacher === 0 && a0.meny === true && a0.timer === false, a0);
  const p0 = await plass();
  await p.eval(`_offPanelAapne()`); await sov(800);
  const a1 = await panel();
  const a1db = await p.eval(`(async () => indexedDB.databases ? (await indexedDB.databases()).map(d => d.name).includes('varmeplan_offline') : null)()`);
  sjekk('A2 panelet åpnes med de tre valgene, «Bare valgte» er valgt, og lageret er fortsatt ikke opprettet', a1 && a1.valgt === 'valgte' && a1.av === false && a1.innenfor && a1db === false, { a1, a1db });
  await skjerm('panel-valget.png');

  // ── B · «Alle aktive prosjekter» slås på, med ekte klikk ────────────────────────────────────────
  console.log('B · «Alle aktive prosjekter» slås på');
  await p.clickSel('#off-panel-ov [data-valg-rad="aktive"] input');
  const bSpor = await ventPaa(`!!document.querySelector('#off-panel-ov [data-op="valg-spor"]')`, 30000);
  const b0 = await panel();
  const anslag = await p.eval(`_offValgSpurt ? Object.assign({}, _offValgSpurt) : null`);
  ut.steg.B_anslag = { ms: bSpor, tekst: b0 && b0.spor, anslag };
  sjekk('B1 anslaget vises før noe hentes', bSpor >= 0 && anslag && anslag.antall > 0 && /Alle aktive prosjekter i bedriften lagres på denne maskinen og holdes oppdatert når du har nett\. \d+ prosjekt(er)?, ca\. /.test((b0 && b0.spor) || ''), ut.steg.B_anslag);
  await skjerm('panel-anslag.png');
  const t0 = Date.now();
  await p.clickSel('#off-panel-ov [data-op="valg-ja"]');
  let bilde = false, maksVent = 0, sisteTekst = ''; const prover = [];
  for (;;) {
    const s0 = Date.now();
    const st = await p.eval(`({ a: Object.assign({}, _offAlle), valg: _offValg(), tekst: (document.querySelector('#off-panel-ov [data-op="alle-status"]') || {}).textContent || '' })`);
    maksVent = Math.max(maksVent, Date.now() - s0);
    if (st.tekst !== sisteTekst && prover.length < 6 && /^Henter/.test(st.tekst)) prover.push(st.tekst);
    sisteTekst = st.tekst;
    if (!bilde && st.a.gaar && st.a.ferdig >= Math.min(10, Math.floor(st.a.totalt / 3))) { await skjerm('panel-henter.png'); bilde = true; ut.steg.B_midt = { tekst: st.tekst, a: st.a, ms: Date.now() - t0 }; }
    if (st.a.sist || st.a.stoppet) { ut.steg.B_slutt = st; break; }
    if (Date.now() - t0 > 40 * 60000) { ut.steg.B_slutt = { tidsavbrudd: true, st }; break; }
    await sov(500);
  }
  const hentMs = Date.now() - t0;
  const b2 = await p.eval(`(async () => { const t0 = performance.now(); const alle = await _offDb.all('prosjekter'); const lesMs = Math.round(performance.now() - t0);
    const mine = alle.filter(k => k.userId === _currentUser.id); const st = mine.map(k => k.bytes || 0).sort((a, b) => a - b);
    return { n: mine.length, auto: mine.filter(k => k.auto === true).length, usynket: mine.filter(k => k.usynket).length, bytes: st.reduce((s, x) => s + x, 0), median: st[Math.floor(st.length / 2)] || 0, storst: st[st.length - 1] || 0, lesMs,
      medRev: mine.filter(k => typeof k.baseRev === 'number').length, arkivert: mine.filter(k => _offAlleStatus(Object.assign({}, k.rad, { data: k.data })) === 'archived').length,
      slettet: mine.filter(k => k.rad.deleted_at).length, andreOrg: mine.filter(k => k.orgId !== _userOrg.id).length,
      maskin: localStorage.getItem('vp_offline_maskin'), flagg: localStorage.getItem('vp_offline_paa'), valg: _offValg(), alle: Object.assign({}, _offAlle) }; })()`);
  const p1 = await plass(); samle();
  ut.steg.B_hentet = { ms: hentMs, ...b2, plassFoer: p0, plassEtter: p1, maksVentMs: maksVent, prover, lest };
  sjekk('B2 hentingen blir ferdig: alle prosjektene ligger på maskinen', !!(ut.steg.B_slutt.a && ut.steg.B_slutt.a.sist) && b2.n === b2.alle.totalt && b2.alle.ferdig === b2.alle.totalt && Math.abs(b2.n - anslag.antall) <= 2, { slutt: ut.steg.B_slutt, n: b2.n, anslag: anslag.antall });
  sjekk('B3 alle er hentet automatisk: ingen arkiverte, ingen fra papirkurven, ingen fra andre bedrifter', b2.n > 0 && b2.auto === b2.n && b2.arkivert === 0 && b2.slettet === 0 && b2.andreOrg === 0 && b2.usynket === 0, b2);
  sjekk('B4 ingen merker settes: ingen maskin-id, og ingen skriving til serveren', b2.maskin === null && ekteSkriv.length === 0, { maskin: b2.maskin, ekteSkriv });
  sjekk('B5 fremdriften vises i panelet («Henter N av M …»), og appen svarer underveis', prover.length >= 1 && maksVent < 3000, { prover, maksVent });
  const b6 = await panel(); await skjerm('panel-ferdig.png');
  sjekk('B6 panelet etterpå: prosjektene ligger på denne maskinen, og brukt plass vises', !!b6 && /ligger på denne maskinen\. Sist sjekket/.test(b6.status || '') && /Varmeplan bruker/.test(b6.fot || '') && b6.valgt === 'aktive' && b6.innenfor, b6);
  const lestFoer = lest;
  const b7 = await p.eval(`(async () => { const t0 = performance.now(); const r = await _offAlleRunde(); return { r, ms: Math.round(performance.now() - t0) }; })()`);
  samle();
  ut.steg.B_nyRunde = { ...b7, foresporsler: lest - lestFoer };
  sjekk('B7 en ny runde uten endringer henter ingen prosjekter (bare radlista)', !!b7.r && b7.r.hentet === 0 && b7.r.fjernet === 0 && lest - lestFoer <= 3, ut.steg.B_nyRunde);
  await p.eval(`_offPanelLukk()`);

  // ── C · ny oppstart med nett ────────────────────────────────────────────────────────────────────
  console.log('C · ny oppstart med nett');
  await gaa(BASE + '/', 4000);
  const cMs = await ventPaa(`typeof _offAlle !== 'undefined' && !!(_offAlle.sist || _offAlle.stoppet)`, 180000);
  const c0 = await tilstand(); const cLest = lest; samle();
  ut.steg.C = { ms: cMs, alle: c0.alle, tattMed: c0.tattMed, merker: c0.merker, rader: c0.rader, foresporsler: lest - cLest };
  sjekk('C1 ved ny oppstart med nett sjekkes det på nytt uten at prosjektene hentes om igjen', cMs >= 0 && !!c0.alle.sist && c0.alle.ferdig === c0.alle.totalt && c0.tattMed === b2.n && lest - cLest < 40 && ekteSkriv.length === 0, ut.steg.C);
  sjekk('C2 prosjektlista har ikke merket «På denne maskinen» på hver rad', c0.rader > 0 && c0.merker === 0, { rader: c0.rader, merker: c0.merker });

  // ── D · uten nett ───────────────────────────────────────────────────────────────────────────────
  console.log('D · uten nett');
  const ikkeValgt = await p.eval(`(() => { for (const [id, m] of _offTattMed) if (m.auto && m.bytes > 3000) return id; return [..._offTattMed.keys()][0]; })()`);
  samle(); await stoppTjener(); await nett(true);
  const dT0 = Date.now();
  await gaa(BASE + '/', 2000);
  const dMs = await ventPaa(`typeof _offUtenNett !== 'undefined' && _offUtenNett && document.querySelectorAll('#pl-tbody tr.pl-tr').length > 0`, 90000);
  const d0 = await tilstand();
  ut.steg.D_start = { ms: Date.now() - dT0, ventet: dMs, tilstand: d0, feil: feilISiden() };
  sjekk('D1 appen starter uten nett, og alle prosjektene som ble hentet, er der', d0.utenNett === true && d0.bruker && d0.skjerm.includes('project-list-screen') && d0.tattMed === b2.n && d0.rader > 0 && ut.steg.D_start.feil.length === 0, ut.steg.D_start);
  await skjerm('uten-nett-lista.png');
  await p.eval(`_openCloudProject(${J(ikkeValgt)})`); await sov(2500);
  const d1 = await p.eval(`(async () => { const k = await _offDb.get('prosjekter', ${J(ikkeValgt)});
    return { id: _supabaseProjectId, auto: k.auto === true, rom: S.rooms.length, romKopi: (k.data.rooms || []).length, navn: S.project.name === ((k.data.project || {}).name), ro: S.ui.readOnly, grunn: _roReason ? _roReason.kind : null,
      medRev: typeof k.baseRev === 'number', app: getComputedStyle(document.getElementById('project-list-screen')).display === 'none' }; })()`);
  ut.steg.D_aapnet = d1;
  sjekk('D2 et prosjekt som IKKE var valgt ut, åpnes uten nett med innholdet fra kopien', d1.id === ikkeValgt && d1.auto === true && d1.rom === d1.romKopi && d1.app && (d1.medRev ? d1.ro === false : d1.grunn === 'utenNett'), d1);
  await skjerm('uten-nett-prosjekt.png');
  await p.eval(`_quitToProjectList()`); await sov(1200);
  await p.eval(`_offPanelAapne()`); await sov(2500);
  const d3 = await panel(); await skjerm('uten-nett-panel.png'); await p.eval(`_offPanelLukk()`);
  sjekk('D3 uten nett viser panelet valget, men det kan ikke endres («Krever internett …»)', !!d3 && d3.valgt === 'aktive' && d3.av === true && /Krever internett for å endre valget\./.test(d3.nett || ''), d3);
  const dU = await p.eval(`(async () => (await _offDb.all('prosjekter')).filter(k => k.usynket === true).length)()`);
  sjekk('D4 ingenting er endret uten nett (prøven skal aldri ha noe å sende til den ekte databasen)', dU === 0, dU);

  // ── E · nettet tilbake: bytt til «Bare valgte prosjekter» ───────────────────────────────────────
  if (dU === 0) {
    console.log('E · nettet tilbake: bytt til «Bare valgte prosjekter»');
    samle(); await nett(false); await startTjener();
    await gaa(BASE + '/', 5000);
    await ventPaa(`typeof _offAlle !== 'undefined' && !!(_offAlle.sist || _offAlle.stoppet)`, 180000);
    await p.eval(`_offPanelAapne()`); await sov(2500);
    await p.clickSel('#off-panel-ov [data-valg-rad="valgte"] input');
    await ventPaa(`!!document.querySelector('#off-panel-ov [data-op="valg-spor"]')`, 20000);
    const e0 = await panel(); await skjerm('panel-bytt-tilbake.png');
    const eT0 = Date.now();
    await p.clickSel('#off-panel-ov [data-op="valg-ja"]');
    const eMs = await ventPaa(`_offValg() === 'valgte' && _offTattMed.size === 0 && !_offAlleP`, 240000);
    await sov(2000);
    const e1 = await p.eval(`(async () => { let n = null; try { n = (await _offDb.all('prosjekter')).length; } catch (e) {}
      return { valg: _offValg(), flagg: localStorage.getItem('vp_offline_paa'), n, cacher: (await caches.keys()).length, lsValg: localStorage.getItem('vp_offline_valg') }; })()`);
    samle();
    ut.steg.E = { spor: e0 && e0.spor, ms: Date.now() - eT0, ventet: eMs, e1 };
    sjekk('E1 bekreftelsen sier hvor mange som fjernes', !!e0 && new RegExp('^' + b2.n + ' prosjekt(er)? fjernes fra denne maskinen\\.').test(e0.spor || ''), e0);
    sjekk('E2 «Bytt»: kopiene fjernes, og uten noe valgt ut slås offline av igjen', eMs >= 0 && e1.valg === 'valgte' && e1.n === 0 && e1.flagg === null && e1.lsValg === null && e1.cacher === 0, e1);
  }
  samle();
  sjekk('F1 ingen skriving til prosjekttabellene i hele prøven', ekteSkriv.length === 0, ekteSkriv);
  sjekk('F2 ingen JS-feil', jsFeil.length === 0, jsFeil);
} catch (e) {
  sjekk('UVENTET FEIL', false, String((e && e.stack) || e).slice(0, 700));
} finally {
  try { await nett(false); } catch (e) {}
  try { if (!tjener) await startTjener(); await gaa(BASE + '/?dev', 3000); await p.eval(rydd); } catch (e) {}
  try { await stoppTjener(); } catch (e) {}
  ut.sjekker = sjekker; ut.ok = sjekker.every(s => s.ok); ut.slutt = new Date().toISOString();
  fs.writeFileSync('docs/275/probe/e2e.json', JSON.stringify(ut, null, 1));
  console.log((ut.ok ? 'BESTÅTT ' : 'FEILET ') + sjekker.filter(s => s.ok).length + '/' + sjekker.length);
  await p.close();
  process.exit(0);
}
