// 269: ende-til-ende med nettet av og tjeneren stoppet — grå knapper, panelet «På denne maskinen»,
// tidsgrensen og utlogging. Tar også skjermbildene i docs/269/.
// Egen port (egen opprinnelse = eget lager, egen service worker), så ingenting på localhost:4000 røres.
//   node docs/269/probe/e2e.mjs [port]
//
// EKTE: nettleseren, service workeren, IndexedDB, oppstart uten nett, knappene i lista og i appen,
//       panelet (ekte klikk), autosave til maskinen, synkmotoren, advarselen ved utlogging.
// LIKSOM: prosjekttabellen (liksom-serveren fra 263, lagret i localStorage) — databasen har ikke
//       `data_rev` ennå, og da er endring uten nett slått av. `signOut` er også liksom: en ekte
//       utlogging ville logget ut alle økter for prøvebrukeren. INGENTING skrives til den ekte
//       databasen: skriptet ser på alle forespørsler og blir rødt hvis én skriving går dit.
// TILPASSET: «usendt siden» og «siste kontakt» settes tilbake i tid i lageret (ellers måtte prøven
//       vente 30 timer og 31 dager). 275: grensen er 30 dager (før 14), så dagene er 26 og 31 (før 11 og 15).
import { openPage, sov } from '../../198/probe/cdp.mjs';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const PORT = Number(process.argv[2] || 4086);
const BASE = 'http://localhost:' + PORT;
const HER = 'docs/269/probe';
const BILDER = 'docs/269';
const NED = path.resolve(HER, 'nedlastet');
const ut = { port: PORT, start: new Date().toISOString(), steg: {} };
const sjekker = [];
const sjekk = (navn, ok, fikk) => { sjekker.push({ navn, ok: !!ok, fikk }); console.log((ok ? '  ok  ' : '  RØD ') + navn + (ok ? '' : '  → ' + JSON.stringify(fikk))); };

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
await p.send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 900, deviceScaleFactor: 1, mobile: false });
fs.mkdirSync(NED, { recursive: true });
await p.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: NED });
const nett = av => p.send('Network.emulateNetworkConditions', { offline: !!av, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
const ekteSkriv = [];
const hostSkriv = () => { for (const e of p.events) if (e.method === 'Network.requestWillBeSent') { const q = e.params.request; if (/\/rest\/v1\/(romtegner_projects|project_versions|project_offline_marks)/.test(q.url) && q.method !== 'GET' && q.method !== 'HEAD' && q.method !== 'OPTIONS') ekteSkriv.push(q.method + ' ' + q.url.split('/rest/v1/')[1].slice(0, 60)); } };
async function gaa(url, vent = 5000) {
  hostSkriv();
  p.events.length = 0;
  await p.send('Page.navigate', { url });
  for (let i = 0; i < 150; i++) { await sov(200); if (p.events.some(e => e.method === 'Page.loadEventFired')) break; }
  await sov(vent);
}
const feilISiden = () => p.events.filter(e => e.method === 'Runtime.exceptionThrown').map(e => ((e.params.exceptionDetails.exception && e.params.exceptionDetails.exception.description) || e.params.exceptionDetails.text || '').slice(0, 300));
const KEY = '__269_liksom_db';
const J = x => JSON.stringify(x);
const liksom = `(() => { const KEY = ${J(KEY)};
  const store = { get: () => JSON.parse(localStorage.getItem(KEY) || '{"rows":{},"versions":[],"seq":500,"skrevet":0}'), set: s => localStorage.setItem(KEY, JSON.stringify(s)) };
  const srv = _dataRevFakeServer263(store); srv.hasRev = true; srv.hasLock = true; srv.uid = _currentUser.id; srv.navn = 'Meg'; srv.medlemAv = [_userOrg.id];
  srv.db.auth.getSession = async () => ({ data: { session: { access_token: 'liksom', user: { id: _currentUser.id } } } });
  srv.db.auth.signOut = async () => { window.__utlogget = (window.__utlogget || 0) + 1; return { error: null }; };
  window.__srv = srv; if (!window.__ekteDb) window.__ekteDb = _db; _db = srv.db; return true; })()`;
const ekte = `(() => { if (window.__ekteDb) _db = window.__ekteDb; return true; })()`;
const rad = id => p.eval(`(() => { const s = JSON.parse(localStorage.getItem(${J(KEY)}) || '{"rows":{}}'); const r = s.rows[${J(id)}];
  return r ? { rev: r.data_rev, rom: (r.data.rooms || []).length } : { finnes: false }; })()`);
const kopi = id => p.eval(`(async () => { const k = await _offDb.get('prosjekter', ${J(id)}); return k ? { usynket: k.usynket, baseRev: k.baseRev, rom: (k.data.rooms || []).length, siden: k.usynketSiden || null, eier: k.userId === (_currentUser && _currentUser.id) } : null; })()`);
const tilstand = () => p.eval(`({ utenNett: typeof _offUtenNett !== 'undefined' && _offUtenNett, bruker: typeof _currentUser !== 'undefined' && !!_currentUser, id: _supabaseProjectId,
  tattMed: typeof _offTattMed !== 'undefined' ? _offTattMed.size : null, flagg: localStorage.getItem('vp_offline_paa'),
  skjerm: ['auth-screen', 'project-list-screen', 'app'].filter(id => { const e = document.getElementById(id); return e && getComputedStyle(e).display !== 'none'; }),
  rader: Array.from(document.querySelectorAll('#pl-tbody tr.pl-tr')).map(tr => ({ navn: ((tr.querySelector('.pl-td-name') || tr.cells[1] || {}).textContent || '').trim().slice(0, 40), merker: Array.from(tr.querySelectorAll('.pl-off-badge')).map(e => e.textContent.trim().replace(/\\d\\d[:.]\\d\\d/, 'TT:MM')).join('|') })),
  linjer: Array.from(document.querySelectorAll('#vp-linjer .vp-linje')).map(e => ({ tekst: e.querySelector('span').textContent.trim(), knapper: Array.from(e.querySelectorAll('button')).map(b => b.textContent.trim()) })),
  ro: S.ui.readOnly, grunn: (typeof _roReason !== 'undefined' && _roReason) ? _roReason.kind + (_roReason.utlopt ? ':utlopt' : '') : null, kanNytt: typeof _offKanLageNytt === 'function' ? _offKanLageNytt() : null })`);
// Synlige knapper med onclick: hvor mange er grå, og er noen av dem som skal virke, grå?
const knapper = () => p.eval(`(() => { const alle = Array.from(document.querySelectorAll('[onclick]')).filter(e => e.offsetWidth > 0 && e.offsetHeight > 0);
  const fn = e => { const m = /([A-Za-z_][A-Za-z0-9_]*)\\(/.exec(e.getAttribute('onclick') || ''); return m ? m[1] : ''; };
  const graa = alle.filter(e => Number(getComputedStyle(e).opacity) < 0.6);
  const virker = new Set(_KREV_NETT_48.flatMap(r => r.virker));
  return { synlige: alle.length, graa: graa.length, graaFn: [...new Set(graa.map(fn))].sort(), virkerGraa: [...new Set(graa.map(fn).filter(n => virker.has(n)))] }; })()`);
const panel = () => p.eval(`(() => { const o = document.getElementById('off-panel-ov'); if (!o) return null;
  const en = op => { const e = o.querySelector('[data-op="' + op + '"]'); return e ? e.textContent.trim() : null; };
  const boks = o.firstElementChild.getBoundingClientRect();
  return { tittel: o.querySelector('h3').textContent, sum: en('sum'), gamle: en('gamle'), grense: en('grense'), innenfor: boks.top >= 0 && boks.bottom <= innerHeight,
    fot: Array.from(o.querySelectorAll('.vp-modal__foot button')).map(b => b.textContent.trim() + (b.disabled ? ' (av)' : '')),
    rader: Array.from(o.querySelectorAll('.off-panel-rad')).map(r => ({ id: r.getAttribute('data-id'), slag: r.getAttribute('data-slag'), status: (r.querySelector('[data-op="status"]') || {}).textContent || '',
      knapper: Array.from(r.querySelectorAll('button')).map(b => b.textContent.trim() + (b.disabled ? ' (av)' : '')) })) }; })()`);
const rydd = `(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k);
  await new Promise(r => { const q = indexedDB.deleteDatabase('varmeplan_offline'); q.onsuccess = q.onerror = q.onblocked = r; }); localStorage.removeItem('vp_offline_paa'); localStorage.removeItem(${J(KEY)}); })()`;
const ventPaa = async (uttrykk, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await p.eval(uttrykk)) return Date.now() - t0; await sov(400); } return -1; };
const toastFangst = `(() => { if (!window.__toast) { window.__toast = []; const e = window._showToast; window._showToast = (...a) => { window.__toast.push(String(a[0])); return e(...a); }; } window.__toast.length = 0; return true; })()`;
const siden = (id, timer) => p.eval(`(async () => { await _offDb.endre('prosjekter', ${J(id)}, k => { k.usynketSiden = Date.now() - ${timer} * 3600000; return k; }); await _offLesTattMed(); return true; })()`);
const kontakt = dager => p.eval(`(async () => { const uid = _currentUser.id; await _offDb.endre('identitet', uid, i => { i.sisteKontakt = Date.now() - ${dager} * 86400000; return i; }); return true; })()`);
const tegnRom = `(() => { try { if (!S.project.parts || !S.project.parts.length) addPart('indoor'); } catch (e) {}
  try { const m = document.getElementById('module-screen'); if (m) m.style.display = 'none'; } catch (e) {}
  const foer = S.rooms.length; let feil = null;
  try { createRoom([{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 300 }, { x: 0, y: 300 }], 'rect', 'Stue'); } catch (e) { feil = String(e && e.message); }
  try { render(); } catch (e) {}
  return { foer, etter: S.rooms.length, feil }; })()`;
const skjerm = navn => p.shot(path.join(BILDER, navn), { x: 0, y: 0, width: 1400, height: 900 });

try {
  await startTjener();
  await gaa(BASE + '/?dev', 6000);
  await p.eval(rydd);
  await gaa(BASE + '/?dev', 7000);
  await gaa(BASE + '/', 6000);   // andre lasting: nå styrer workeren siden

  // ── A · med nett, før noe er tatt med: ingenting nytt ───────────────────────────────────────────
  console.log('A · før «Ta med offline»');
  const a0 = await p.eval(`(async () => { const dbs = indexedDB.databases ? (await indexedDB.databases()).map(d => d.name) : [];
    return { flagg: localStorage.getItem('vp_offline_paa'), lager: dbs.includes('varmeplan_offline'), meny: /På denne maskinen/.test(_avatarMenuHTML('dash')), pakket: _KREV_NETT.filter(e => window[e.fn] && window[e.fn]._krevNettOrig).length,
      css: !!document.getElementById('krev-nett-css'), maskin: localStorage.getItem('vp_offline_maskin') }; })()`);
  const a0k = await knapper();
  ut.steg.A_foer = { ...a0, graa: a0k.graa };
  // 275 (endret med vilje): menyvalget «På denne maskinen» vises nå for alle som kan bruke offline (veien til valget «alle aktive»).
  sjekk('A1 uten «Ta med offline»: ikke noe lager, ingen funksjon pakket inn, ingen grå knapper (menyvalget finnes fra 275)', a0.flagg === null && a0.lager === false && a0.meny === true && a0.pakket === 0 && a0.css === false && a0k.graa === 0, ut.steg.A_foer);
  const a = await p.eval(`(async () => { ${liksom};
    const ids = [];
    for (const navn of ['E2E 269 Fjellveien 12', 'E2E 269 Storgata 4', 'E2E 269 Hytta']) { const id = crypto.randomUUID(); ids.push(id);
      __srv.put({ id, name: navn, description: '', org_id: _userOrg.id, user_id: _currentUser.id, status: 'active', sales_status: 'under_arbeid', data: { _version: 2, _format: DATA_FORMAT, project: { name: navn, savedAt: Date.now() }, rooms: [] } });
      __srv.edit(s => { s.rows[id].data_rev = 3; }); }
    const tok = []; for (const id of ids) tok.push(await _offTaMed(id));
    ${ekte};
    return { ids, tok, flagg: localStorage.getItem('vp_offline_paa'), meny: /På denne maskinen/.test(_avatarMenuHTML('dash')) }; })()`);
  const [P1, P2, P3] = a.ids;
  sjekk('A2 tre prosjekter tas med, og menyvalget «På denne maskinen» kommer', a.tok.join() === 'true,true,true' && a.flagg === '1' && a.meny === true, { tok: a.tok, flagg: a.flagg, meny: a.meny });

  // ── B · uten nett: lista, grå knapper, endring, panelet ─────────────────────────────────────────
  console.log('B · uten nett');
  await stoppTjener(); await nett(true);
  await gaa(BASE + '/', 5000);
  const b0 = await tilstand(), b0k = await knapper();
  ut.steg.B_start = { tilstand: b0, knapper: b0k, feil: feilISiden() };
  sjekk('B1 appen starter uten nett med de tre prosjektene, uten JS-feil', b0.utenNett === true && b0.bruker && b0.skjerm.includes('project-list-screen') && b0.rader.length === 3 && ut.steg.B_start.feil.length === 0, ut.steg.B_start);
  sjekk('B2 i lista er knappene som krever nett, grå — og ingen av dem som skal virke', b0k.graa > 0 && b0k.virkerGraa.length === 0, b0k);
  sjekk('B3 linja øverst har knappen «På denne maskinen»', b0.linjer.some(l => /^Uten nett\./.test(l.tekst) && l.knapper.includes('På denne maskinen')), b0.linjer);
  // ekte klikk på en grå knapp → «Krever internett»
  await p.eval(toastFangst);
  const b1 = await p.eval(`(async () => { const b = Array.from(document.querySelectorAll('[onclick]')).find(e => e.offsetWidth > 0 && Number(getComputedStyle(e).opacity) < 0.6 && getComputedStyle(e).pointerEvents !== 'none');
    if (!b) return { fant: false }; const r = b.getBoundingClientRect(); return { fant: true, x: r.left + r.width / 2, y: r.top + r.height / 2, onclick: b.getAttribute('onclick').slice(0, 50) }; })()`);
  if (b1.fant) { await p.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: b1.x, y: b1.y, button: 'left', clickCount: 1 }); await p.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: b1.x, y: b1.y, button: 'left', clickCount: 1 }); }
  await sov(500);
  const b1t = await p.eval(`window.__toast.slice()`);
  sjekk('B4 et ekte klikk på en grå knapp svarer «Krever internett»', b1.fant && b1t.includes('Krever internett'), { b1, b1t });
  await p.eval(`(() => { document.querySelectorAll('.vp-toast, #toast').forEach(e => { e.style.display = 'none'; }); })()`);
  // åpne et prosjekt, tegn et rom, vent på autosaven
  await p.eval(`_openCloudProject(${J(P1)})`); await sov(1800);
  const b2 = await p.eval(tegnRom);
  const bMs = await ventPaa(`(async () => { const k = await _offDb.get('prosjekter', ${J(P1)}); return !!(k && k.usynket === true && (k.data.rooms || []).length === 1); })()`, 12000);
  const b2k = await kopi(P1), b2kn = await knapper(), b2t = await tilstand();
  ut.steg.B_endret = { rom: b2, ms: bMs, kopi: b2k, knapper: b2kn, ro: b2t.ro };
  sjekk('B5 prosjektet åpnes og kan endres uten nett; autosaven skriver til maskinen (' + bMs + ' ms) med «usendt siden»', b2.etter === b2.foer + 1 && !b2.feil && bMs >= 0 && b2k.usynket === true && typeof b2k.siden === 'number' && b2t.ro === false, ut.steg.B_endret);
  sjekk('B6 inne i prosjektet er det som krever nett, grått — tegning, eksport og lagring er det ikke', b2kn.graa > 0 && b2kn.virkerGraa.length === 0, b2kn);
  await skjerm('uten-nett-prosjekt.png');
  // det samme i et annet prosjekt, og så «for 30 timer siden»
  await p.eval(`_quitToProjectList()`); await sov(800);
  await p.eval(`_openCloudProject(${J(P2)})`); await sov(1800);
  await p.eval(tegnRom);
  await ventPaa(`(async () => { const k = await _offDb.get('prosjekter', ${J(P2)}); return !!(k && k.usynket === true); })()`, 12000);
  await p.eval(`_quitToProjectList()`); await sov(800);
  await siden(P2, 30);
  await p.eval(`(() => { _renderProjectList(); _vpLinjerPaint(); })()`); await sov(600);
  const b3 = await tilstand();
  ut.steg.B_liste = { rader: b3.rader, linjer: b3.linjer };
  sjekk('B7 lista: to er «Ikke synket», og linja varsler om det ene som har ligget i mer enn ett døgn', b3.rader.filter(r => /Ikke synket/.test(r.merker)).length === 2 && b3.linjer.some(l => /Ett prosjekt har ligget usendt i 1 dag\./.test(l.tekst)), ut.steg.B_liste);
  await skjerm('uten-nett-lista.png');
  // panelet, åpnet med et ekte klikk på knappen i linja
  await p.eval(`(() => { const b = Array.from(document.querySelectorAll('#vp-linjer button')).find(x => x.textContent.trim() === 'På denne maskinen'); b.setAttribute('data-e2e', 'panel'); })()`);
  await p.clickSel('[data-e2e="panel"]'); await sov(900);
  const b4 = await panel();
  ut.steg.B_panel = b4;
  sjekk('B8 panelet åpnes fra linja: tre prosjekter, plass, to ikke synket', b4 && b4.tittel === 'På denne maskinen' && b4.rader.length === 3 && /^3 prosjekter · .*(kB|MB) · 2 ikke synket$/.test(b4.sum) && b4.innenfor, b4);
  sjekk('B9 … det eldste usendte øverst med varighet, og varselet om ett døgn', b4 && b4.rader[0].id === P2 && /har ligget i 1 dag/.test(b4.rader[0].status) && b4.rader[1].id === P1 && /under en time/.test(b4.rader[1].status) && /Ett prosjekt har ligget usendt i 1 dag/.test(b4.gamle || ''), b4);
  sjekk('B10 … «Fjern» er sperret for de usendte, og «Synk nå» er grå uten nett', b4 && b4.rader[0].knapper.join('|') === 'Lagre som fil|Fjern fra denne maskinen (av)' && b4.rader[2].knapper.join('|') === 'Lagre som fil|Fjern fra denne maskinen' && b4.fot.some(f => /^Synk nå/.test(f)), b4);
  await skjerm('panel-paa-denne-maskinen.png');
  // «Lagre som fil» (ekte klikk, ekte nedlasting)
  for (const f of fs.readdirSync(NED)) fs.rmSync(path.join(NED, f));
  await p.clickSel(`.off-panel-rad[data-id="${P2}"] [data-op="fil"]`);
  let fil = null;
  for (let i = 0; i < 40 && !fil; i++) { await sov(250); fil = fs.readdirSync(NED).find(f => f.endsWith('.json')) || null; }
  let innhold = null; try { innhold = fil ? JSON.parse(fs.readFileSync(path.join(NED, fil), 'utf8')) : null; } catch (e) {}
  const b5k = await kopi(P2);
  sjekk('B11 «Lagre som fil» i panelet gir prosjektfila med rommet, og kopien står usendt', fil === 'E2E 269 Storgata 4.json' && innhold && innhold.rooms.length === 1 && b5k.usynket === true, { fil, b5k });
  // «Synk nå» uten nett
  await p.eval(toastFangst);
  await p.clickSel('#off-panel-ov [data-op="synk"]'); await sov(700);
  const b6t = await p.eval(`window.__toast.slice()`), b6k = await kopi(P1);
  sjekk('B12 «Synk nå» uten nett: «Krever internett», ingenting endres', b6t.some(t => /Krever internett/.test(t)) && b6k.usynket === true, b6t);
  // «Fjern» et synket prosjekt (ekte klikk; bekreftelsen svares ja)
  await p.eval(`(() => { window.__ekteConfirm = window.confirm; window.confirm = () => true; })()`);
  await p.clickSel(`.off-panel-rad[data-id="${P3}"] [data-op="fjern"]`);
  const b7ms = await ventPaa(`document.querySelectorAll("#off-panel-ov .off-panel-rad").length === 2`, 8000);
  const b7 = await panel(), b7k = await kopi(P3);
  ut.steg.B_fjern = { ms: b7ms, feil: feilISiden(), data: await p.eval(`(async () => { const d = await _offPanelData(); return { rader: d && d.rader.length, alle: (await _offDb.all('prosjekter')).length, toast: (window.__toast || []).slice(), aapen: _offPanelAapen() }; })()`) };
  console.log(JSON.stringify(ut.steg.B_fjern));
  await p.eval(`(() => { window.confirm = window.__ekteConfirm; })()`);
  sjekk('B13 «Fjern fra denne maskinen» fjerner det synkede prosjektet; de to usendte står', b7k === null && b7 && b7.rader.length === 2 && b7.rader.every(r => r.slag !== 'synket'), { b7k, rader: b7 && b7.rader.map(r => r.slag) });
  // advarselen ved utlogging (× = avbryt)
  await p.eval(`(() => { _offPanelLukk(); window.__ut = _authLogout(); })()`);
  const cMs = await ventPaa(`!!(document.getElementById('kf-ov') && document.getElementById('kf-ov').getAttribute('data-kf') === 'utlogging')`, 6000);
  const c0 = await p.eval(`(() => { const o = document.getElementById('kf-ov'); return o ? { tittel: o.querySelector('h3').textContent, tekst: o.querySelector('.vp-modal__body').textContent.replace(/\\s+/g, ' ').trim(), knapper: Array.from(o.querySelectorAll('.vp-modal__foot button')).map(b => b.textContent.trim()) } : null; })()`);
  ut.steg.B_utlogging = c0;
  sjekk('B14 «Logg ut» med usendte endringer: advarselen med de tre valgene', cMs >= 0 && c0 && c0.tittel === '2 prosjekter har endringer som ikke er sendt' && c0.knapper.join('|') === 'Logg ut likevel – endringene ligger igjen til du logger inn på nytt|Lagre som fil|Synk først' && /E2E 269 Storgata 4/.test(c0.tekst), c0);
  await skjerm('utlogging-med-usendte.png');
  await p.clickSel('#kf-ov .vp-modal__head button'); await sov(500);
  const c1 = await tilstand();
  sjekk('B15 × avbryter: fortsatt inne, og begge kopiene ligger der', c1.bruker === true && c1.tattMed === 2, { bruker: c1.bruker, tattMed: c1.tattMed });

  // ── C · tidsgrensen: dag 26 og dag 31 (275: 30 dager) ───────────────────────────────────────────────────────────
  console.log('C · tidsgrensen');
  await kontakt(26);
  await gaa(BASE + '/', 5000);
  const d11 = await tilstand();
  await p.eval(`_openCloudProject(${J(P1)})`); await sov(1500);
  const d11p = await tilstand();
  ut.steg.C_dag11 = { linjer: d11.linjer, ro: d11p.ro, kanNytt: d11p.kanNytt };
  sjekk('C1 dag 26 uten nett: varselet i linja («innen 4 dager»), og prosjektet kan fortsatt endres', d11.linjer.some(l => /uten nett i 26 dager\. Koble den til nettet innen 4 dager\./.test(l.tekst)) && d11p.ro === false && d11p.kanNytt === true, ut.steg.C_dag11);
  await kontakt(31);
  await gaa(BASE + '/', 5000);
  const d15 = await tilstand();
  await skjerm('uten-nett-dag-15-lista.png');
  await p.eval(`_openCloudProject(${J(P1)})`); await sov(1500);
  const d15p = await tilstand(), d15k = await kopi(P1), d15k2 = await kopi(P2);
  const d15b = await p.eval(`(() => { const b = document.getElementById('lock-banner'); return b && b.offsetHeight > 0 ? b.textContent.replace(/\\s+/g, ' ').trim() : _roReasonText(); })()`);
  ut.steg.C_dag15 = { linjer: d15.linjer, ro: d15p.ro, grunn: d15p.grunn, kanNytt: d15p.kanNytt, banner: d15b, p1: d15k, p2: d15k2 };
  sjekk('C2 dag 31 uten nett: prosjektet åpnes skrivebeskyttet, og nye prosjekter kan ikke lages', d15p.ro === true && d15p.grunn === 'utenNett:utlopt' && d15p.kanNytt === false && d15.linjer.some(l => /mer enn 30 dager/.test(l.tekst)) && /mer enn 30 dager/.test(d15b), ut.steg.C_dag15);
  sjekk('C3 … og det usendte arbeidet ligger urørt (begge kopiene, med rommene)', d15k && d15k.usynket === true && d15k.rom === 1 && d15k2 && d15k2.usynket === true && d15k2.rom === 1, { d15k, d15k2 });
  await skjerm('uten-nett-dag-15-prosjekt.png');
  await p.eval(`_quitToProjectList()`); await sov(600);

  // ── D · nettet tilbake: grensen flyttes, endringene sendes ──────────────────────────────────────
  console.log('D · nettet tilbake');
  await p.eval(liksom);
  const e0 = await rad(P1);
  await startTjener(); await nett(false);
  const dMs = await ventPaa(`(async () => { const a = await _offDb.get('prosjekter', ${J(P1)}), b = await _offDb.get('prosjekter', ${J(P2)}); return !!(a && a.usynket === false && b && b.usynket === false); })()`, 70000);
  await sov(800);
  const e1 = await rad(P1), e2 = await rad(P2);
  const e3 = await p.eval(`(async () => { const i = await _offDb.get('identitet', _currentUser.id); return { dager: Math.round((Date.now() - i.sisteKontakt) / 86400000), grense: _offGrense(i.sisteKontakt) }; })()`);
  ut.steg.D = { ms: dMs, foer: e0, p1: e1, p2: e2, kontakt: e3 };
  sjekk('D1 nettet tilbake: begge endringene sendes av seg selv (' + dMs + ' ms), også etter 31 dager', dMs >= 0 && e0.rom === 0 && e1.rom === 1 && e1.rev === 4 && e2.rom === 1 && e2.rev === 4, ut.steg.D);
  sjekk('D2 … og maskinen har «vært på nett»: grensen regnes fra nå', e3.dager === 0 && e3.grense.utlopt === false && e3.grense.varsel === false, e3);
  // vanlig oppstart med nett
  await gaa(BASE + '/', 8000);
  const f0 = await tilstand(), f0k = await knapper();
  // Prøveprosjektene finnes bare på liksom-serveren. Oppfriskingen ved oppstart spør den EKTE databasen, finner dem
  // ikke, og fjerner derfor de synkede kopiene (slik 265 skal). De tas med på nytt herfra.
  const f0b = await p.eval(`(async () => { const foer = (await _offDb.all('prosjekter')).length; ${liksom}; const tok = [await _offTaMed(${J(P1)}), await _offTaMed(${J(P2)})]; return { foer, tok }; })()`);
  sjekk('D3b (prøvens egen sak) kopiene av prosjekter som ikke finnes i den ekte databasen, er ryddet av oppfriskingen; tas med på nytt', f0b.foer === 0 && f0b.tok.join() === 'true,true', f0b);
  ut.steg.D_medNett = { utenNett: f0.utenNett, graa: f0k.graa, feil: feilISiden() };
  sjekk('D3 vanlig oppstart med nett: ingen grå knapper, ingen funksjon pakket inn, ingen JS-feil', f0.utenNett === false && f0k.graa === 0 && ut.steg.D_medNett.feil.length === 0, ut.steg.D_medNett);
  // panelet med nett (fra brukermenyen)
  await p.eval(`_offPanelAapne()`); await sov(900);
  const f1 = await panel();
  sjekk('D4 panelet med nett: begge er «synket», «Fjern» er åpen, «Synk nå» virker', f1 && f1.rader.length === 2 && f1.rader.every(r => r.slag === 'synket' && r.knapper.join('|') === 'Lagre som fil|Fjern fra denne maskinen') && f1.gamle === null, f1);
  await skjerm('panel-med-nett-alt-synket.png');
  await p.eval(`_offPanelLukk()`);

  // ── E · utlogging ───────────────────────────────────────────────────────────────────────────────
  console.log('E · utlogging');
  // én usendt endring til (uten nett), så tilbake på nett og logg ut likevel
  await p.eval(`(async () => { _offUtenNett = true; _isOffline = true; _offIdent = await _offDb.get('identitet', _currentUser.id); await _openCloudProject(${J(P1)}); })()`); await sov(1200);
  const g0 = await p.eval(`(async () => { createRoom([{ x: 500, y: 0 }, { x: 800, y: 0 }, { x: 800, y: 300 }, { x: 500, y: 300 }], 'rect', 'Bad'); const ekteNett = window._offHarNett; window._offHarNett = async () => false;
    try { await _saveToSupabase(_buildSaveData()); } finally { window._offHarNett = ekteNett; } _quitToProjectList(); _offUtenNett = false; _isOffline = false; const k = await _offDb.get('prosjekter', ${J(P1)}); return { usynket: k.usynket, rom: k.data.rooms.length }; })()`);
  sjekk('E1 forberedelse: ett prosjekt har en usendt endring, ett er synket', g0.usynket === true && g0.rom === 2, g0);
  const p1Foer = await p.eval(`(async () => JSON.stringify(await _offDb.get('prosjekter', ${J(P1)})))()`);
  await p.eval(`(() => { window.__utlogget = 0; window.__ut = _authLogout(); })()`);
  const gMs = await ventPaa(`!!(document.getElementById('kf-ov') && document.getElementById('kf-ov').getAttribute('data-kf') === 'utlogging')`, 6000);
  await p.clickSel('#kf-ov [data-kf-valg="ut"]');
  await ventPaa(`window.__utlogget === 1`, 8000); await sov(800);
  const g1 = await p.eval(`(async () => { const alle = await _offDb.all('prosjekter'); const p1 = await _offDb.get('prosjekter', ${J(P1)});
    return { utlogget: window.__utlogget, bruker: !!_currentUser, kopier: alle.length, p1Lik: JSON.stringify(p1) === ${J(p1Foer)}, p2: !!(await _offDb.get('prosjekter', ${J(P2)})), ident: (await _offDb.all('identitet')).length, flagg: localStorage.getItem('vp_offline_paa'),
      auth: (() => { const e = document.getElementById('auth-screen'); return !!e && getComputedStyle(e).display !== 'none'; })() }; })()`);
  ut.steg.E = { ms: gMs, ...g1 };
  sjekk('E2 «Logg ut likevel»: logget ut, den synkede kopien er slettet, den usendte ligger byte for byte urørt', gMs >= 0 && g1.utlogget === 1 && g1.bruker === false && g1.kopier === 1 && g1.p1Lik === true && g1.p2 === false && g1.flagg === '1', ut.steg.E);
  // logg inn på nytt (samme bruker): endringen er der, og sendes
  // Sikring: synken ved oppstart går mot den EKTE databasen (liksom-serveren settes inn først etter at siden er lastet).
  // Kopien merkes derfor «avvist nå nettopp» — da venter synken ti minutter — og merket tas bort igjen når liksom-serveren står.
  await p.eval(`(async () => { await _offDb.endre('prosjekter', ${J(P1)}, k => { k.avvist = { tekst: 'e2e', tid: Date.now() + 86400000 }; return k; }); })()`);
  await gaa(BASE + '/?dev', 8000);
  await p.eval(liksom);
  const h0 = await tilstand();
  const h0k = await kopi(P1);
  const h1 = await p.eval(`(async () => { try { _kfLukk(); } catch (e) {} await _offDb.endre('prosjekter', ${J(P1)}, k => { delete k.avvist; return k; }); await _offLesTattMed(); const r = await _offSynk({ tving: true }); return { sendt: r && r.sendt }; })()`);
  sjekk('E3a etter ny innlogging ligger den usendte endringen der fortsatt', h0k && h0k.usynket === true && h0k.rom === 2 && h0k.eier === true, h0k);
  const h2 = await rad(P1), h2k = await kopi(P1);
  ut.steg.E_innIgjen = { tattMed: h0.tattMed, synk: h1, rad: h2, kopi: h2k };
  sjekk('E3 samme bruker logger inn igjen: endringen ligger der og sendes (rommet «Bad» er i skyen)', h0.bruker === true && h0.tattMed === 1 && h2.rom === 2 && h2k.usynket === false && h2k.eier === true, ut.steg.E_innIgjen);
  // uten usendte: utlogging uten spørsmål, og alt på maskinen ryddes
  await p.eval(`(() => { window.__utlogget = 0; window.__ut = _authLogout(); })()`);
  await ventPaa(`window.__utlogget === 1`, 8000); await sov(800);
  const i1 = await p.eval(`(async () => ({ utlogget: window.__utlogget, dialog: !!document.getElementById('kf-ov'), kopier: (await _offDb.all('prosjekter')).length, ident: (await _offDb.all('identitet')).length, flagg: localStorage.getItem('vp_offline_paa'), cache: (await caches.keys()).filter(k => /varmeplan-offline/.test(k)).length }))()`);
  ut.steg.E_uten = i1;
  sjekk('E4 utlogging uten usendte endringer: ingen advarsel, ingen kopier igjen, og offline er slått av', i1.utlogget === 1 && i1.dialog === false && i1.kopier === 0 && i1.ident === 0 && i1.flagg === null && i1.cache === 0, i1);
  hostSkriv();
  sjekk('E5 INGEN skriving gikk til den ekte prosjekttabellen under hele kjøringen', ekteSkriv.length === 0, ekteSkriv);
} catch (e) {
  ut.kastet = String((e && e.stack) || e).slice(0, 1200);
  console.error('KASTET:', ut.kastet);
} finally {
  try { await nett(false); } catch (e) {}
  try { if (!tjener) await startTjener(); await gaa(BASE + '/', 1500); await p.eval(rydd); } catch (e) {}
  try { await stoppTjener(); } catch (e) {}
  try { for (const f of fs.readdirSync(NED)) fs.rmSync(path.join(NED, f)); fs.rmdirSync(NED); } catch (e) {}
  await p.close();
}
ut.sjekker = sjekker;
ut.ok = sjekker.filter(s => s.ok).length; ut.av = sjekker.length;
fs.writeFileSync(path.join(HER, 'e2e.json'), JSON.stringify(ut, null, 1));
console.log(`\n${ut.ok}/${ut.av} grønne` + (ut.kastet ? ' — AVBRUTT' : ''));
process.exit(ut.kastet || ut.ok !== ut.av ? 1 : 0);
