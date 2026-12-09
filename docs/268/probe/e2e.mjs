// 268: ende-til-ende med nettet av og tjeneren stoppet — håndsjekken punkt 6 i docs/262/PLAN.md 4.10:
// «Lag et nytt prosjekt i flymodus, lag PDF, slå på nettet: prosjektet får nummer.»
// Egen port (egen opprinnelse = eget lager, egen service worker), så ingenting på localhost:4000 røres.
//   node docs/268/probe/e2e.mjs [port]
//
// EKTE: nettleseren, service workeren, IndexedDB, oppstart uten nett, skjemaet «Opprett prosjekt», autosave,
//       lista, eksportdialogen, PDF-en, synkmotoren, dialogen «Lagre som fil» (ekte klikk, ekte nedlasting).
// LIKSOM: prosjekttabellen. Databasen har ikke `data_rev` ennå (SQL fra 263 er ikke kjørt), og da er
//       offline-redigering — og dermed nye prosjekter uten nett — slått av. Prosjektene sendes derfor til
//       liksom-serveren fra 263 (lagret i localStorage). INGENTING skrives til den ekte databasen: skriptet
//       ser på alle forespørsler og blir rødt hvis én eneste POST/PATCH/DELETE går til prosjekttabellen der.
import { openPage, sov } from '../../198/probe/cdp.mjs';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const PORT = Number(process.argv[2] || 4085);
const BASE = 'http://localhost:' + PORT;
const HER = 'docs/268/probe';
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
fs.mkdirSync(NED, { recursive: true });
await p.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: NED });
const nett = av => p.send('Network.emulateNetworkConditions', { offline: !!av, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
// Alle skrivinger mot den EKTE prosjekttabellen, gjennom hele kjøringen (hendelseslista tømmes ved hver sidelasting).
const ekteSkriv = [];
const hostSkriv = () => { for (const e of p.events) if (e.method === 'Network.requestWillBeSent') { const q = e.params.request; if (/\/rest\/v1\/(romtegner_projects|project_versions|project_offline_marks)/.test(q.url) && q.method !== 'GET' && q.method !== 'HEAD' && q.method !== 'OPTIONS') ekteSkriv.push(q.method + ' ' + q.url.replace(/^https?:\/\/[^/]+/, '').slice(0, 80)); } };
async function gaa(url, vent = 5000) {
  hostSkriv();
  p.events.length = 0;
  await p.send('Page.navigate', { url });
  for (let i = 0; i < 150; i++) { await sov(200); if (p.events.some(e => e.method === 'Page.loadEventFired')) break; }
  await sov(vent);
}
const feilISiden = () => p.events.filter(e => e.method === 'Runtime.exceptionThrown').map(e => ((e.params.exceptionDetails.exception && e.params.exceptionDetails.exception.description) || e.params.exceptionDetails.text || '').slice(0, 300));
const KEY = '__268_liksom_db';
const J = x => JSON.stringify(x);
// Bytter `_db` med liksom-serveren (lageret ligger i localStorage). Må gjøres på nytt etter hver sidelasting.
const liksom = `(() => { const KEY = ${J(KEY)};
  const store = { get: () => JSON.parse(localStorage.getItem(KEY) || '{"rows":{},"versions":[],"seq":400,"skrevet":0}'), set: s => localStorage.setItem(KEY, JSON.stringify(s)) };
  const srv = _dataRevFakeServer263(store); srv.hasRev = true; srv.hasLock = true; srv.uid = _currentUser.id; srv.navn = 'Meg'; srv.medlemAv = [_userOrg.id];
  srv.db.auth.getSession = async () => ({ data: { session: { access_token: 'liksom', user: { id: _currentUser.id } } } });
  window.__srv = srv; if (!window.__ekteDb) window.__ekteDb = _db; _db = srv.db; return true; })()`;
const ekte = `(() => { if (window.__ekteDb) _db = window.__ekteDb; return true; })()`;
const rad = id => p.eval(`(() => { const s = JSON.parse(localStorage.getItem(${J(KEY)}) || '{"rows":{}}'); const r = s.rows[${J(id)}];
  return r ? { id: r.id, nr: r.project_no, rev: r.data_rev, rom: (r.data.rooms || []).length, lagreId: !!r.data_save_id, eier: r.user_id === _currentUser.id, bedrift: r.org_id === _userOrg.id, status: r.status,
    laastAvMeg: !!r.locked_by, satt: s.satt || 0, skrevet: s.skrevet || 0, antall: Object.keys(s.rows).length, medNavn: Object.values(s.rows).filter(x => x.name === r.name).length } : { finnes: false, satt: s.satt || 0, skrevet: s.skrevet || 0, antall: Object.keys(s.rows).length }; })()`);
const kopi = id => p.eval(`(async () => { const k = await _offDb.get('prosjekter', ${J(id)}); return k ? { ny: k.ny, usynket: k.usynket, baseRev: k.baseRev, nr: k.rad.project_no, rom: (k.data.rooms || []).length, eier: k.userId === _currentUser.id, bedrift: k.orgId === _userOrg.id,
  avvist: k.avvist ? k.avvist.tekst : null, synketKl: !!k.synketKl, dataNr: k.data.project.projectNo } : null; })()`);
const tilstand = () => p.eval(`({ utenNett: typeof _offUtenNett !== 'undefined' && _offUtenNett, bruker: typeof _currentUser !== 'undefined' && !!_currentUser, id: _supabaseProjectId, nr: S.project.projectNo,
  liste: (typeof _cachedProjects !== 'undefined' && _cachedProjects) ? _cachedProjects.length : null, tattMed: typeof _offTattMed !== 'undefined' ? _offTattMed.size : null,
  skjerm: ['auth-screen', 'project-list-screen', 'app'].filter(id => { const e = document.getElementById(id); return e && getComputedStyle(e).display !== 'none'; }),
  rader: Array.from(document.querySelectorAll('#pl-tbody tr.pl-tr')).map(tr => ({ under: (tr.querySelector('.pl-td-sub') || {}).textContent || '', merker: Array.from(tr.querySelectorAll('.pl-off-badge')).map(e => e.textContent.trim().replace(/\\d\\d[:.]\\d\\d/, 'TT:MM')).join('+') })),
  linjer: Array.from(document.querySelectorAll('#vp-linjer .vp-linje span')).map(e => e.textContent.trim()),
  indikator: (() => { const e = document.getElementById('save-indicator'); return e ? { klasse: e.className, tittel: e.title.replace(/\\d\\d[:.]\\d\\d([:.]\\d\\d)?/, 'TT:MM') } : null; })(),
  ro: S.ui.readOnly, utenNytt: document.body.classList.contains('uten-nytt'),
  opprett: (() => { const b = document.querySelector('[onclick*="_dashCreateProjectFromAnywhere("]'); return b ? { synlig: b.offsetHeight > 0, graa: Number(getComputedStyle(b).opacity) < 0.6 } : null; })() })`);
const rydd = `(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k);
  await new Promise(r => { const q = indexedDB.deleteDatabase('varmeplan_offline'); q.onsuccess = q.onerror = q.onblocked = r; }); localStorage.removeItem('vp_offline_paa'); localStorage.removeItem(${J(KEY)}); })()`;
const ventPaa = async (uttrykk, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await p.eval(uttrykk)) return Date.now() - t0; await sov(400); } return -1; };
// PDF-en lages på ordentlig; teksten på sidene fanges i stedet for at fila lagres.
const pdf = () => p.eval(`(async () => { const Ekte = window.jspdf.jsPDF; let out = { feil: 'ingen PDF' }; const tekster = [];
  const ekteTilbehor = window.showAccessoriesModal; window.showAccessoriesModal = () => Promise.resolve({ items: [] });
  window.jspdf.jsPDF = function (...a) { const d = new Ekte(...a); const t0 = d.text; d.text = function (t, ...r) { tekster.push(Array.isArray(t) ? t.join(' ') : String(t)); return t0.call(d, t, ...r); };
    d.save = function () { out = { feil: null, sider: d.internal.getNumberOfPages(), bytes: d.output().length }; return d; }; return d; };
  try { await exportPDF({ cover: true, summary: true, floorplan: false, rooms: S.rooms.map(r => r.id), stairs: [], roomTable: true, stairTable: false, materialList: false, resistance: false, cableTable: false, pricing: false, discount: 0, showDGDB: false, docs: false, signature: false, freeText: '' }); }
  catch (e) { out.feil = String((e && e.stack) || e).slice(0, 400); } finally { window.jspdf.jsPDF = Ekte; window.showAccessoriesModal = ekteTilbehor; }
  const i = tekster.indexOf('Prosjektnr');
  return Object.assign(out, { harProsjektnr: i >= 0, nr: i >= 0 ? tekster[i + 1] : null, harKunde: tekster.includes('Kunde'), harGenerert: tekster.includes('Generert') }); })()`);
// «Opprett prosjekt» slik brukeren gjør det: knappen, navnet, og knappen i skjemaet.
const opprett = navn => p.eval(`(async () => { _dashCreateProjectFromAnywhere(); const f = document.getElementById('dash-create-form'); const synlig = f && f.style.display !== 'none';
  document.getElementById('dash-proj-name').value = ${J(navn)}; await _createProjectInline();
  return { synlig, id: _supabaseProjectId, feil: (document.getElementById('dash-create-err') || {}).textContent || '' }; })()`);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

try {
  await startTjener();
  await gaa(BASE + '/?dev', 6000);
  await p.eval(rydd);
  await gaa(BASE + '/?dev', 7000);
  await gaa(BASE + '/', 6000);   // andre lasting: nå styrer workeren siden

  // ── A · med nett: ta med ett prøveprosjekt (liksom-server med revisjon) ─────────────────────────
  console.log('A · ta med');
  const a = await p.eval(`(async () => {
    const listeFoer = (_cachedProjects || []).length;
    const kanFoer = _offKanLageNytt();
    ${liksom};
    const id = crypto.randomUUID();
    __srv.put({ id, name: 'E2E 268 grunnlag', description: '', org_id: _userOrg.id, user_id: _currentUser.id, status: 'active', sales_status: 'under_arbeid',
      data: { _version: 2, _format: DATA_FORMAT, project: { name: 'E2E 268 grunnlag', savedAt: Date.now() }, rooms: [] } });
    __srv.edit(s => { s.rows[id].data_rev = 3; });
    const tok = await _offTaMed(id);
    ${ekte};
    const k = await _offDb.get('prosjekter', id);
    return { id, listeFoer, kanFoer, tok, baseRev: k && k.baseRev, flagg: localStorage.getItem('vp_offline_paa'), kanEtter: _offKanLageNytt(), nyVei: _offNyVei() }; })()`);
  const GRUNN = a.id;
  ut.steg.A = { ...a, id: undefined };
  sjekk('A1 før noe er tatt med kan ikke nye prosjekter lages uten nett; etterpå kan de', a.kanFoer === false && a.tok === true && a.baseRev === 3 && a.flagg === '1' && a.kanEtter === true, ut.steg.A);
  sjekk('A2 med nett er veien for nye prosjekter den vanlige (ikke til maskinen)', a.nyVei === false, a.nyVei);

  // ── B · uten nett: nytt prosjekt (håndsjekk punkt 6) ────────────────────────────────────────────
  console.log('B · nytt prosjekt uten nett');
  await stoppTjener(); await nett(true);
  await gaa(BASE + '/', 5000);
  const b0 = await tilstand();
  ut.steg.B_start = { ...b0, feil: feilISiden() };
  sjekk('B1 appen starter uten nett, og «Opprett prosjekt» er ikke grå', b0.utenNett === true && b0.bruker && b0.skjerm.includes('project-list-screen') && b0.utenNytt === false && b0.opprett && b0.opprett.synlig && b0.opprett.graa === false, b0);
  const b1 = await opprett('E2E 268 nytt');
  await sov(1500);
  const NY = b1.id;
  const b1k = await kopi(NY), b1t = await tilstand();
  ut.steg.B_opprettet = { skjema: b1.synlig, feil: b1.feil, uuid: UUID.test(String(NY)), kopi: b1k, tilstand: { ...b1t, id: undefined } };
  sjekk('B2 skjemaet åpnes, og prosjektet opprettes uten feilmelding', b1.synlig === true && b1.feil === '' && UUID.test(String(NY)), ut.steg.B_opprettet);
  sjekk('B3 kopien på maskinen: ny, usendt, uten nummer, min og bedriftens', b1k && b1k.ny === true && b1k.usynket === true && b1k.baseRev === 0 && b1k.nr === null && b1k.dataNr === null && b1k.eier && b1k.bedrift, b1k);
  sjekk('B4 prosjektet er åpent (lista er lagt bort) og kan endres', b1t.id === NY && b1t.ro === false && !b1t.skjerm.includes('project-list-screen'), b1t);
  // tegn et rom, og vent på autosaven
  const b2 = await p.eval(`(() => { try { if (!S.project.parts || !S.project.parts.length) addPart('indoor'); } catch (e) {}
    try { document.querySelectorAll('.modal-overlay, #module-screen').forEach(e => { if (e.id === 'module-screen') e.style.display = 'none'; }); } catch (e) {}
    const foer = S.rooms.length; let feil = null;
    try { createRoom([{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 300 }, { x: 0, y: 300 }], 'rect', 'Stue'); } catch (e) { feil = String(e && e.message); }
    try { render(); } catch (e) {}
    return { foer, etter: S.rooms.length, feil, dirty: _projectDirty }; })()`);
  const bMs = await ventPaa(`(async () => { const k = await _offDb.get('prosjekter', ${J(NY)}); return !!(k && (k.data.rooms || []).length === 1); })()`, 9000);
  const b2k = await kopi(NY), b2t = await tilstand();
  ut.steg.B_rom = { ...b2, ms: bMs, kopi: b2k, indikator: b2t.indikator };
  sjekk('B5 et rom tegnes, og autosaven skriver det til kopien av seg selv (' + bMs + ' ms)', b2.etter === b2.foer + 1 && !b2.feil && bMs >= 0 && b2k.rom === 1 && b2k.ny === true, ut.steg.B_rom);
  sjekk('B6 lagre-indikatoren: «Lagret på denne maskinen … – ikke synket»', b2t.indikator.klasse === 'tb-save lokalt' && /ikke synket$/.test(b2t.indikator.tittel), b2t.indikator);
  // eksportdialogen og PDF-en
  const b3 = await p.eval(`(() => { _showExportDialog(); const e = document.getElementById('exp-nytt-info'); const b = e ? e.getBoundingClientRect() : null;
    return { tekst: e ? e.textContent.trim() : null, synlig: !!b && b.height > 0 && b.top >= 0 && b.bottom <= innerHeight }; })()`);
  await p.shot('docs/268/eksportdialog-uten-nummer.png');
  await p.eval(`(() => { document.getElementById('export-dialog').style.display = 'none'; })()`);
  sjekk('B7 eksportdialogen: «Prosjektnummer kommer når prosjektet er synket.»', b3.tekst === 'Prosjektnummer kommer når prosjektet er synket.' && b3.synlig, b3);
  const b4 = await pdf();
  ut.steg.B_pdf = b4;
  sjekk('B8 PDF lages uten nett (' + b4.sider + ' sider), og forsiden er uten prosjektnummer', !b4.feil && b4.sider > 0 && b4.harProsjektnr === false && b4.harKunde && b4.harGenerert, b4);
  // tilbake til lista
  await p.eval(`_quitToProjectList()`); await sov(1200);
  const b5 = await tilstand();
  ut.steg.B_liste = b5.rader;
  sjekk('B9 lista: «Nytt – ikke synket» der nummeret skal stå, og merket «Ikke synket»', b5.rader.length === 2 && b5.rader.some(r => r.under === 'Nytt – ikke synket' && r.merker === 'Ikke synket') && b5.rader.some(r => /^#\d{4}$/.test(r.under)), b5.rader);
  await p.shot('docs/268/liste-nytt-ikke-synket.png', { x: 0, y: 0, width: 1400, height: 900 });
  // «Dupliser» uten nett
  const b6 = await p.eval(`(async () => { const id = await _duplicateProject(${J(NY)}); const k = id ? await _offDb.get('prosjekter', id) : null; return { id, navn: k && k.rad.name, ny: k && k.ny, rom: k && k.data.rooms.length, nr: k && k.rad.project_no }; })()`);
  const DUP = b6.id;
  sjekk('B10 «Dupliser» uten nett gir en ny kopi med egen id', UUID.test(String(DUP)) && DUP !== NY && b6.navn === 'E2E 268 nytt (kopi)' && b6.ny === true && b6.rom === 1 && b6.nr === null, { ...b6, id: undefined });
  // lukk appen og start igjen, fortsatt uten nett
  await gaa(BASE + '/', 5000);
  const b7 = await tilstand(), b7k = await kopi(NY);
  ut.steg.B_etterLukk = { rader: b7.rader, kopi: b7k, feil: feilISiden() };
  sjekk('B11 etter at appen er lukket og startet uten nett: begge de nye ligger der, usendt', b7.utenNett === true && b7.rader.filter(r => r.under === 'Nytt – ikke synket').length === 2 && b7k.ny === true && b7k.rom === 1 && ut.steg.B_etterLukk.feil.length === 0, ut.steg.B_etterLukk);
  await p.eval(`_openCloudProject(${J(NY)})`); await sov(1500);
  const b8 = await p.eval(`({ id: _supabaseProjectId === ${J(NY)}, rom: S.rooms.length, ro: S.ui.readOnly, nr: S.project.projectNo })`);
  sjekk('B12 prosjektet åpnes igjen med rommet, og kan endres', b8.id && b8.rom === 1 && b8.ro === false && b8.nr == null, b8);

  // ── C · nettet tilbake: sendes av seg selv, samme id, nummer fra databasen ──────────────────────
  console.log('C · nettet tilbake');
  await p.eval(liksom);
  const c0 = await rad(NY);
  await startTjener(); await nett(false);                      // nettleseren sender selv 'online'
  const cMs = await ventPaa(`(async () => { const a = await _offDb.get('prosjekter', ${J(NY)}), b = await _offDb.get('prosjekter', ${J(DUP)}); return !!(a && a.usynket === false && b && b.usynket === false); })()`, 60000);
  await sov(800);
  const c1 = await rad(NY), c1k = await kopi(NY), c1t = await tilstand(), c1d = await rad(DUP);
  ut.steg.C = { ms: cMs, foer: c0, rad: { ...c1, id: undefined }, kopi: c1k, dup: { ...c1d, id: undefined }, linjer: c1t.linjer, indikator: c1t.indikator };
  sjekk('C1 innen et minutt uten at noen trykker: begge er sendt (' + cMs + ' ms)', cMs >= 0 && cMs < 60000 && c0.finnes === false, { cMs, c0 });
  sjekk('C2 SAMME id i skyen som på maskinen og i vinduet', c1.id === NY && c1t.id === NY && c1d.id === DUP, { sky: c1.id === NY, vindu: c1t.id === NY });
  sjekk('C3 prosjektet har fått nummer fra databasen — i skyen, i kopien og i vinduet', typeof c1.nr === 'number' && c1k.nr === c1.nr && c1t.nr === c1.nr && typeof c1d.nr === 'number' && c1d.nr !== c1.nr, { sky: c1.nr, kopi: c1k.nr, vindu: c1t.nr, dup: c1d.nr });
  sjekk('C4 eier og bedrift er meg og bedriften som var aktiv; rommet er med', c1.eier && c1.bedrift && c1.rom === 1 && c1.rev === 0 && c1.lagreId, c1);
  sjekk('C5 sendt som to INSERT, ingen oppdatering', c1.satt - c0.satt === 2 && c1.skrevet === c0.skrevet && c1.antall === c0.antall + 2, { satt: c1.satt - c0.satt, skrevet: c1.skrevet - c0.skrevet });
  sjekk('C6 kopien er ikke lenger ny, og låsen er tatt (prosjektet er åpent)', c1k.ny === undefined && c1k.usynket === false && c1k.baseRev === 0 && c1k.synketKl && c1.laastAvMeg === true, { c1k, laas: c1.laastAvMeg });
  const c2 = await p.eval(`(() => { _showExportDialog(); const e = document.getElementById('exp-nytt-info'); document.getElementById('export-dialog').style.display = 'none'; return { linje: !!e }; })()`);
  const c3 = await pdf();
  sjekk('C7 etter synk: linja i eksportdialogen er borte, og PDF-forsiden har nummeret', c2.linje === false && !c3.feil && c3.harProsjektnr === true && c3.nr === String(c1.nr).padStart(4, '0'), { c2, c3 });
  await p.eval(`_quitToProjectList()`); await sov(1200);
  const c4 = await tilstand();
  sjekk('C8 lista viser nummeret der det sto «Nytt – ikke synket»', c4.rader.filter(r => r.under === 'Nytt – ikke synket').length === 0 && c4.rader.some(r => r.under === '#' + String(c1.nr).padStart(4, '0')) && c4.rader.some(r => r.under === '#' + String(c1d.nr).padStart(4, '0')), c4.rader);
  await p.shot('docs/268/liste-etter-synk.png', { x: 0, y: 0, width: 1400, height: 900 });

  // ── D · INSERT sendt to ganger gir ett prosjekt ─────────────────────────────────────────────────
  console.log('D · tapt svar');
  await nett(true); await sov(500);
  const d0 = await opprett('E2E 268 tapt svar');
  const TAPT = d0.id;
  await sov(800);
  await p.eval(`_quitToProjectList()`); await sov(600);
  await p.eval(`(() => { __srv.dropInsertReply = 1; })()`);
  const d1f = await rad(TAPT);
  await nett(false);
  const dMs = await ventPaa(`(() => { const s = JSON.parse(localStorage.getItem(${J(KEY)})); return !!s.rows[${J(TAPT)}]; })()`, 30000);
  await sov(600);
  const d1 = await rad(TAPT), d1k = await kopi(TAPT);
  sjekk('D1 INSERT kom fram, svaret gikk tapt: raden finnes, men kopien står som ny og usendt (' + dMs + ' ms)', dMs >= 0 && d1f.finnes === false && d1.id === TAPT && d1k.ny === true && d1k.usynket === true, { d1k });
  const d2 = await p.eval(`(async () => { const r = await _offSynk({ tving: true }); return { sendt: r && r.sendt }; })()`);
  const d3 = await rad(TAPT), d3k = await kopi(TAPT);
  ut.steg.D = { ms: dMs, andre: d2, rad: { ...d3, id: undefined }, kopi: d3k };
  sjekk('D2 neste forsøk får «finnes fra før» og er ferdig: ETT prosjekt, én INSERT skrevet', d3.medNavn === 1 && d3.satt - d1f.satt === 1 && d3.rev === 0 && d3k.ny === undefined && d3k.usynket === false && d3k.nr === d3.nr, ut.steg.D);

  // ── E · serveren avviser (ikke lenger medlem) → «Lagre som fil» ─────────────────────────────────
  console.log('E · avvist');
  await nett(true); await sov(500);
  const e0 = await opprett('E2E 268 avvist');
  const AVV = e0.id;
  await sov(800);
  await p.eval(`_quitToProjectList()`); await sov(600);
  await p.eval(`(() => { __srv.medlemAv = []; })()`);
  await nett(false);
  const eMs = await ventPaa(`!!(document.getElementById('kf-ov') && document.getElementById('kf-ov').getAttribute('data-kf') === 'avvist')`, 30000);
  const e1 = await p.eval(`(() => { const o = document.getElementById('kf-ov'); return o ? { tittel: o.querySelector('h3').textContent, tekst: o.querySelector('.vp-modal__body').textContent, knapper: Array.from(o.querySelectorAll('.vp-modal__foot button')).map(b => b.textContent) } : null; })()`);
  const e1k = await kopi(AVV), e1r = await rad(AVV);
  ut.steg.E = { ms: eMs, dialog: e1, kopi: e1k };
  sjekk('E1 serveren sier nei: tilbudet kommer av seg selv (' + eMs + ' ms), prosjektet står urørt på maskinen', eMs >= 0 && e1 && e1r.finnes === false && e1k.ny === true && e1k.usynket === true && /ikke lenger medlem/.test(e1k.avvist), { e1, e1k });
  sjekk('E2 dialogen: tittel, «Ingenting er slettet», og knappene', e1 && e1.tittel === 'Prosjektet er ikke lagret i skyen' && /Ingenting er slettet/.test(e1.tekst) && e1.knapper.join('|') === 'Lukk|Prøv igjen|Lagre som fil', e1);
  await p.shot('docs/268/dialog-lagre-som-fil.png');
  for (const f of fs.readdirSync(NED)) fs.rmSync(path.join(NED, f));
  await p.clickSel('#kf-ov [data-kf-valg="fil"]');
  let fil = null;
  for (let i = 0; i < 40 && !fil; i++) { await sov(250); fil = fs.readdirSync(NED).find(f => f.endsWith('.json')) || null; }
  let innhold = null; try { innhold = fil ? JSON.parse(fs.readFileSync(path.join(NED, fil), 'utf8')) : null; } catch (e) {}
  ut.steg.E_fil = { fil, navn: innhold && innhold.project && innhold.project.name, format: innhold && innhold._format };
  sjekk('E3 «Lagre som fil» (ekte klikk) gir en prosjektfil på disken med prosjektet i', fil === 'E2E 268 avvist.json' && innhold && innhold.project.name === 'E2E 268 avvist' && Array.isArray(innhold.rooms), ut.steg.E_fil);
  const e2k = await kopi(AVV), e2t = await tilstand();
  sjekk('E4 … og prosjektet ligger fortsatt på maskinen, merket «Ikke synket»', e2k && e2k.usynket === true && e2k.ny === true && e2t.rader.some(r => r.under === 'Nytt – ikke synket' && r.merker === 'Ikke synket'), { e2k, rader: e2t.rader });
  const e3 = await p.eval(`(async () => { const b = document.querySelector('.pl-off-badge[data-avvist="1"]'); if (!b) return { merke: false }; b.click(); await new Promise(r => setTimeout(r, 400)); const o = document.getElementById('kf-ov'); const ok = !!o && o.getAttribute('data-kf') === 'avvist'; _kfLukk(); return { merke: true, dialog: ok }; })()`);
  sjekk('E5 merket i lista åpner samme tilbud', e3.merke && e3.dialog, e3);
  // filen kan åpnes igjen uten nett som et nytt prosjekt? (bare at innholdet er en gyldig prosjektfil — selve filvelgeren kan ikke styres)
  sjekk('E6 fila har formatet appen selv lagrer', innhold && innhold._version != null && innhold._format === 1 && innhold.project.projectNo == null, ut.steg.E_fil);

  // ── F · vanlig oppstart med nett (ekte database): det avviste prosjektet er der fortsatt ────────
  console.log('F · oppstart med nett');
  // Sikring: prosjektet skal ALDRI sendes til den ekte databasen. «Avvist»-tidspunktet settes ett døgn fram,
  // så synken ikke prøver igjen (den venter ti minutter etter et nei).
  await p.eval(`(async () => { await _offDb.endre('prosjekter', ${J(AVV)}, k => { k.avvist.tid = Date.now() + 86400000; return k; }); })()`);
  await gaa(BASE + '/', 9000);
  const f0 = await tilstand(), f0k = await kopi(AVV);
  hostSkriv();
  ut.steg.F = { utenNett: f0.utenNett, liste: f0.liste, rader: f0.rader.filter(r => r.under === 'Nytt – ikke synket'), kopi: f0k, feil: feilISiden(), ekteSkriv };
  sjekk('F1 vanlig oppstart med nett: hele lista pluss det ene som bare ligger her, ingen JS-feil', f0.utenNett === false && f0.liste === a.listeFoer + 1 && ut.steg.F.feil.length === 0, ut.steg.F);
  sjekk('F2 det avviste prosjektet står i lista som «Nytt – ikke synket», og kopien er urørt', ut.steg.F.rader.length === 1 && ut.steg.F.rader[0].merker === 'Ikke synket' && f0k && f0k.ny === true && f0k.usynket === true, ut.steg.F);
  const f1 = await p.eval(`(async () => { const t = []; const e = window._showToast; window._showToast = m => t.push(String(m)); try { await _quickSetStatus(${J(AVV)}, 'tilbud_sendt'); } finally { window._showToast = e; } return t; })()`);
  sjekk('F3 status kan ikke endres på et prosjekt som ikke er sendt', f1.length === 1 && /ikke sendt ennå/.test(f1[0]), f1);
  hostSkriv();
  sjekk('F4 INGEN skriving gikk til den ekte prosjekttabellen under hele kjøringen', ekteSkriv.length === 0, ekteSkriv);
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
