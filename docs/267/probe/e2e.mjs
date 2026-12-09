// 267: ende-til-ende — håndsjekken punkt 5 i docs/262/PLAN.md 4.10, med to vinduer i samme nettleser.
// Egen port (egen opprinnelse = eget lager, egen service worker), så ingenting på localhost:4000 røres.
//   node docs/267/probe/e2e.mjs [port]
//
// EKTE: nettleseren, service workeren, IndexedDB, autosaven, synken, dialogene (ekte klikk på knappene),
//       banneret, versjonshistorikken, og oppslaget mot den EKTE databasen ved oppstart (finnes tabellen?).
// LIKSOM: prosjekttabellen, versjonene, låsen og project_offline_marks (`_dataRevFakeServer263`, lagret i
//       localStorage så begge vinduene ser samme «server»). «Berit» er vindu 2: samme opprinnelse, men en
//       annen bruker-id og sin egen tilstand. Hun har altså samme lager på disken som meg (det har hun ikke
//       i virkeligheten) — derfor må det prøves med to nettleserprofiler for hånd også.
// INGENTING skrives til den ekte databasen. Prosjektnavn og brukernavn skrives ikke til fil.
import { openPage, sov } from '../../198/probe/cdp.mjs';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const PORT = Number(process.argv[2] || 4077);
const BASE = 'http://localhost:' + PORT;
const HER = 'docs/267/probe';
const ut = { port: PORT, start: new Date().toISOString(), steg: {} };
const sjekker = [];
const sjekk = (navn, ok, fikk) => { sjekker.push({ navn, ok: !!ok, fikk: ok ? undefined : fikk }); console.log((ok ? '  ok  ' : '  RØD ') + navn + (ok ? '' : '  → ' + JSON.stringify(fikk))); };

let tjener = null;
async function startTjener() {
  tjener = spawn('node', ['docs/265/probe/server.cjs', String(PORT)], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { await sov(100); try { const r = await fetch(BASE + '/__build.json'); if (r.ok) { await r.text(); return; } } catch (e) {} }
  throw new Error('tjeneren startet ikke');
}
async function stoppTjener() { if (!tjener) return; const t = tjener; tjener = null; await new Promise(r => { t.once('exit', r); t.kill(); }); }

const KEY = '__267_liksom_db';
const BERIT = 'berit-267';
async function gaa(p, url, vent = 5000) {
  p.events.length = 0;
  await p.send('Page.navigate', { url });
  for (let i = 0; i < 150; i++) { await sov(200); if (p.events.some(e => e.method === 'Page.loadEventFired')) break; }
  await sov(vent);
}
const feilISiden = p => p.events.filter(e => e.method === 'Runtime.exceptionThrown').map(e => ((e.params.exceptionDetails.exception && e.params.exceptionDetails.exception.description) || e.params.exceptionDetails.text || '').slice(0, 300));
const nett = (p, av) => p.send('Network.emulateNetworkConditions', { offline: !!av, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
const ventPaa = async (p, uttrykk, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await p.eval(uttrykk)) return Date.now() - t0; await sov(400); } return -1; };
// Bytter `_db` med liksom-serveren. `hvem` = 'meg' eller 'berit'.
const liksom = hvem => `(() => { const KEY = ${JSON.stringify(KEY)};
  const store = { get: () => JSON.parse(localStorage.getItem(KEY) || '{"rows":{},"versions":[],"marks":[],"seq":0,"skrevet":0}'), set: s => localStorage.setItem(KEY, JSON.stringify(s)) };
  const srv = _dataRevFakeServer263(store); srv.hasRev = true; srv.hasLock = true; srv.hasMarks = true;
  if (${JSON.stringify(hvem)} === 'berit') {
    window.__megId = _currentUser.id;
    _currentUser = { id: ${JSON.stringify(BERIT)}, email: 'berit@eksempel.no', app_metadata: {}, user_metadata: { full_name: 'Berit B' } };
    _currentProfile = Object.assign({}, _currentProfile, { id: ${JSON.stringify(BERIT)}, full_name: 'Berit B' });
    _offTattMed = new Map();
  }
  srv.uid = _currentUser.id; srv.navn = ${JSON.stringify(hvem)} === 'berit' ? 'Berit B' : 'Meg';
  srv.db.auth.getSession = async () => ({ data: { session: { access_token: 'liksom', user: { id: _currentUser.id } } } });
  window.__srv = srv; if (!window.__ekteDb) window.__ekteDb = _db; _db = srv.db; _omDisabled = false; _omLogget = false; return true; })()`;
const rad = (p, id) => p.eval(`(() => { const s = JSON.parse(localStorage.getItem(${JSON.stringify(KEY)}) || '{"rows":{}}'); const r = s.rows[${JSON.stringify(id)}];
  return r ? { rev: r.data_rev, rom0: r.data.rooms[0].name, lagretAvBerit: r.data_saved_by === ${JSON.stringify(BERIT)}, laast: r.locked_by ? (r.locked_by === ${JSON.stringify(BERIT)} ? 'berit' : 'meg') : null, skrevet: s.skrevet,
    versjoner: (s.versions || []).filter(v => v.project_id === r.id).map(v => ({ type: v.version_type, rom0: v.data.rooms[0].name, erstattetEierBerit: !!(v.data._erstattet && v.data._erstattet.eierId === ${JSON.stringify(BERIT)}), etikettOk: /erstattet av .+ \\d\\d\\.\\d\\d\\.\\d{4}$|versjon fra offline, /.test(v.label || '') })),
    merker: (s.marks || []).filter(m => m.project_id === r.id).map(m => ({ berit: m.user_id === ${JSON.stringify(BERIT)}, maskin: !!m.device_id, tatt: !!m.taken_at })) } : null; })()`);
const kopi = (p, id) => p.eval(`(async () => { const k = await _offDb.get('prosjekter', ${JSON.stringify(id)}); return k ? { usynket: k.usynket, baseRev: k.baseRev, rom0: k.data.rooms[0] && k.data.rooms[0].name, konflikt: k.konflikt ? { rev: k.konflikt.rev, histOk: k.konflikt.histOk, annen: k.konflikt.annen } : null } : null; })()`);
const dialog = p => p.eval(`(() => { const o = document.getElementById('kf-ov'); if (!o) return null; const b = o.querySelector('.vp-modal').getBoundingClientRect();
  return { slag: o.getAttribute('data-kf'), tittel: o.querySelector('h3').textContent, knapper: [...o.querySelectorAll('.vp-modal__foot button')].map(x => x.textContent), tekst: o.querySelector('.vp-modal__body').textContent,
    boks: { x: Math.round(b.left), y: Math.round(b.top), width: Math.round(b.width), height: Math.round(b.height) }, innenfor: b.top >= 0 && b.bottom <= innerHeight }; })()`);
const ventDialog = (p, slag, ms = 8000) => ventPaa(p, `(() => { const o = document.getElementById('kf-ov'); return !!o && o.getAttribute('data-kf') === ${JSON.stringify(slag)}; })()`, ms);
const klikk = (p, valg) => p.eval(`(() => { const b = document.querySelector('#kf-ov [data-kf-valg="${valg}"]'); if (!b) return false; b.click(); return true; })()`);
const bannerKlikk = (p, tekst) => p.eval(`(() => { const b = [...document.querySelectorAll('#ro-banner button')].find(x => x.textContent.trim() === ${JSON.stringify(tekst)}); if (!b) return false; b.click(); return true; })()`);
const vindu = p => p.eval(`({ pid: _supabaseProjectId, rom0: (S.rooms[0] || {}).name, ro: S.ui.readOnly, grunn: _roReason && _roReason.kind, viser: _roReason && _roReason.viser, rev: _dataRevBase,
  banner: (() => { const b = document.getElementById('ro-banner'); return b && getComputedStyle(b).display !== 'none' ? { knapper: [...b.querySelectorAll('button')].map(x => x.textContent.trim()), toVersjoner: /To versjoner/.test(b.textContent), offline: /har tatt prosjektet med offline/.test(b.textContent) } : null; })(),
  linjer: Array.from(document.querySelectorAll('#vp-linjer .vp-linje span')).map(e => e.textContent.trim().replace(/: .+ har også/, ': X har også')) })`);
const rydd = `(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k);
  await new Promise(r => { const q = indexedDB.deleteDatabase('varmeplan_offline'); q.onsuccess = q.onerror = q.onblocked = r; }); localStorage.removeItem('vp_offline_paa'); localStorage.removeItem('vp_offline_maskin'); localStorage.removeItem('vp_erstattet_sett'); localStorage.removeItem(${JSON.stringify(KEY)}); })()`;
const endre = (p, navn) => p.eval(`(() => { const u = pushUndo(); S.rooms[0].name = ${JSON.stringify(navn)}; try { render(); } catch (e) {} return u !== false; })()`);

const A = await openPage(null);      // meg
let B = null;                        // Berit
try {
  await startTjener();
  for (const p of [A]) { await p.send('Network.enable'); await p.send('Network.setCacheDisabled', { cacheDisabled: true }); }
  await gaa(A, BASE + '/?dev', 6000);
  await A.eval(rydd);
  await gaa(A, BASE + '/?dev', 7000);
  await gaa(A, BASE + '/', 6000);

  // ── 0 · den EKTE databasen: tabellen finnes ikke ennå (SQL ikke kjørt) → alt som før ──────────────
  console.log('0 · mot den ekte databasen');
  const s0 = await A.eval(`(async () => { const foer = _omDisabled; const r = await _omHent(); return { bruker: !!_currentUser, liste: (_cachedProjects || []).length, rader: document.querySelectorAll('#pl-tbody tr.pl-tr').length, avEtterOppstart: foer, av: _omDisabled, svar: r === null ? null : r.length, merkerILista: document.querySelectorAll('.pl-om-badge').length }; })()`);
  ut.steg.ekte = { ...s0, feil: feilISiden(A) };
  sjekk('0.1 appen starter som før, hele lista vises, ingen JS-feil', s0.bruker && s0.liste > 0 && s0.rader > 0 && ut.steg.ekte.feil.length === 0, ut.steg.ekte);
  sjekk('0.2 den ekte databasen har ' + (s0.av ? 'IKKE tabellen project_offline_marks: merket er slått av (fail-open), ingen merker i lista' : 'tabellen project_offline_marks'), s0.av ? (s0.svar === null && s0.merkerILista === 0) : Array.isArray(s0.svar) || s0.svar >= 0, s0);

  // Vindu 2 lastes NÅ (før noe er tatt med), og blir «Berit» mot liksom-serveren.
  B = await openPage(null);
  await gaa(B, BASE + '/', 7000);
  await B.eval(liksom('berit'));

  // ── A · jeg tar med to prøveprosjekter ──────────────────────────────────────────────────────────
  console.log('A · ta med');
  const a = await A.eval(`(async () => {
    const finn = nr => (_cachedProjects || []).find(x => String(x._projectNo) === String(nr) && !x._deletedAt && _offKanTaMed(x));
    const kilde = [406, 353, 6, 23, 286].map(finn).find(Boolean);
    if (!kilde) return { feil: 'fant ikke noe prosjekt å kopiere' };
    const ekteRad = await _loadFromSupabase(kilde.id);                 // bare lesing
    if (!ekteRad || !ekteRad.data || !(ekteRad.data.rooms || []).length) return { feil: 'kilden har ingen rom' };
    ${liksom('meg')};
    const ids = [crypto.randomUUID(), crypto.randomUUID()];
    const tok = [];
    for (let i = 0; i < 2; i++) {
      __srv.put({ id: ids[i], name: 'E2E 267-' + (i + 1), description: '', org_id: _userOrg.id, user_id: _currentUser.id, status: 'active', sales_status: 'under_arbeid', data: Object.assign({}, ekteRad.data, { project: Object.assign({}, ekteRad.data.project, { name: 'E2E 267-' + (i + 1) }) }) });
      __srv.edit(s => { s.rows[ids[i]].data_rev = 3; });
      tok.push(await _offTaMed(ids[i]));
    }
    await new Promise(r => setTimeout(r, 300));
    return { ids, tok, rom: ekteRad.data.rooms.length, maskin: !!localStorage.getItem('vp_offline_maskin') }; })()`);
  if (a.feil) throw new Error(a.feil);
  const [P1, P2] = a.ids;
  const a1 = await rad(A, P1), a2 = await rad(A, P2);
  ut.steg.A = { tok: a.tok, rom: a.rom, merker1: a1.merker, merker2: a2.merker };
  sjekk('A1 begge er tatt med, og merket er satt på «serveren» (meg, tidspunkt, maskin)', a.tok.join() === 'true,true' && a.maskin && a1.merker.length === 1 && !a1.merker[0].berit && a1.merker[0].maskin && a1.merker[0].tatt && a2.merker.length === 1, ut.steg.A);
  const a3 = await A.eval(`(async () => { _omIndekser(await _omHent()); return _omBadge({ id: ${JSON.stringify(P1)} }); })()`);
  sjekk('A2 jeg ser ikke mitt eget merke en gang til', a3 === '', a3);

  // ── B · Berit ser merket, og får varselet ───────────────────────────────────────────────────────
  console.log('B · Berit ser merket');
  const b0 = await B.eval(`(async () => { _omIndekser(await _omHent()); const t = _omBadge({ id: ${JSON.stringify(P1)} }); const m = t.match(/>(Tatt med offline av .+? \\d\\d\\.\\d\\d\\.)</);
    return { riktig: !!m && m[1] === 'Tatt med offline av ' + (__srv.marks()[0].user_name || 'En kollega') + ' ' + _kfDato(new Date()), form: t.replace(/av .+? (\\d\\d\\.\\d\\d\\.)</, 'av X $1<').replace(/title="[^"]*"/, '').replace(/style="[^"]*"/, '').slice(0, 120) }; })()`);
  ut.steg.B_merke = b0;
  sjekk('B1 Berit ser «Tatt med offline av <navn> dd.mm.» på prosjektet', b0.riktig, b0);

  // ── C · jeg går uten nett og endrer begge ───────────────────────────────────────────────────────
  console.log('C · uten nett: jeg endrer');
  await nett(A, true); await sov(400);
  await A.eval(`_openCloudProject(${JSON.stringify(P2)})`); await sov(1500);
  await endre(A, 'MIN-P2');
  const c2 = await ventPaa(A, `(async () => { const k = await _offDb.get('prosjekter', ${JSON.stringify(P2)}); return !!(k && k.usynket === true && k.data.rooms[0].name === 'MIN-P2'); })()`, 9000);
  await A.eval(`_quitToProjectList()`); await sov(900);
  await A.eval(`_openCloudProject(${JSON.stringify(P1)})`); await sov(1500);
  await endre(A, 'MIN-P1');
  const c1 = await ventPaa(A, `(async () => { const k = await _offDb.get('prosjekter', ${JSON.stringify(P1)}); return !!(k && k.usynket === true && k.data.rooms[0].name === 'MIN-P1'); })()`, 9000);
  // Liksom-serveren ligger i localStorage og merker ikke at «nettet» er av. Derfor: fra nå svarer den ikke i
  // dette vinduet (som et ekte nett som er borte), og låsen vinduet tok da prosjektet ble åpnet, har sovnet
  // (060: tre minutter uten hjerteslag) — slik det er når en maskin har vært uten nett en stund.
  await A.eval(`(() => { __srv.nede = true; __srv.edit(s => { for (const r of Object.values(s.rows)) if (r.lock_seen_at) r.lock_seen_at = new Date(Date.now() - 10 * 60000).toISOString(); }); return 1; })()`);
  const cr = await rad(A, P1);
  sjekk('C1 begge endringene ligger på maskinen (usynket), og ingenting er sendt', c1 >= 0 && c2 >= 0 && cr.rev === 3 && cr.skrevet === 0 && cr.versjoner.length === 0, { c1, c2, rev: cr.rev, skrevet: cr.skrevet });

  // ── D · Berit åpner og endrer begge (med nett) ──────────────────────────────────────────────────
  console.log('D · Berit endrer');
  await B.eval(`(() => { window.__op = _openCloudProject(${JSON.stringify(P1)}); return 1; })()`);
  await ventDialog(B, 'merke');
  const d0 = await dialog(B);
  ut.steg.D_varsel = d0 && { slag: d0.slag, knapper: d0.knapper, innenfor: d0.innenfor, form: /har tatt prosjektet med offline$/.test(d0.tittel) && /Endrer du det nå, får prosjektet to versjoner\. Da må det velges mellom dem når maskinen er tilbake på nett\./.test(d0.tekst) && /Ingenting er låst\./.test(d0.tekst) };
  sjekk('D1 Berit åpner prosjektet: varselet kommer, med «Åpne likevel» og «Åpne skrivebeskyttet»', !!d0 && d0.slag === 'merke' && d0.knapper.join('|') === 'Åpne likevel|Åpne skrivebeskyttet' && ut.steg.D_varsel.form && d0.innenfor, ut.steg.D_varsel);
  const d0v = await B.eval(`({ pid: _supabaseProjectId })`);
  sjekk('D2 … og ingenting er åpnet før hun har valgt', d0v.pid !== P1, d0v);
  await klikk(B, 'aapne'); await B.eval(`Promise.race([window.__op, new Promise(r => setTimeout(() => r('TIDSFRIST'), 9000))])`); await sov(600);
  const d1 = await vindu(B);
  sjekk('D3 «Åpne likevel»: prosjektet åpnes som vanlig og kan endres', d1.pid === P1 && d1.ro === false && d1.grunn == null && (await rad(B, P1)).laast === 'berit', d1);
  await endre(B, 'BERITS-P1');
  const d2 = await B.eval(`(async () => { try { await _saveToSupabase(); return 'ok'; } catch (e) { return e.message; } })()`);
  await B.eval(`_quitToProjectList()`); await sov(900);
  const d2r = await rad(B, P1);
  sjekk('D4 hun lagrer: revisjonen øker, og det er hennes versjon som ligger i skyen', d2 === 'ok' && d2r.rev === 4 && d2r.rom0 === 'BERITS-P1' && d2r.lagretAvBerit && d2r.laast === null, { d2, d2r });
  // prosjekt 2: «Åpne skrivebeskyttet», så «Åpne for redigering»
  await B.eval(`(() => { window.__op = _openCloudProject(${JSON.stringify(P2)}); return 1; })()`);
  await ventDialog(B, 'merke'); await klikk(B, 'les'); await B.eval(`Promise.race([window.__op, new Promise(r => setTimeout(() => r('TIDSFRIST'), 9000))])`); await sov(600);
  const d3 = await vindu(B), d3r = await rad(B, P2);
  ut.steg.D_les = { ...d3, laast: d3r.laast };
  sjekk('D5 «Åpne skrivebeskyttet»: åpnet uten lås, banneret sier hvorfor og har «Åpne for redigering»', d3.pid === P2 && d3.ro === true && d3.grunn === 'offlineMerke' && d3r.laast === null && d3.banner && d3.banner.offline && d3.banner.knapper.join() === 'Åpne for redigering', ut.steg.D_les);
  const d3s = await B.eval(`(async () => { try { await _saveToSupabase(); return 'LAGRET'; } catch (e) { return 'kastet'; } })()`);
  sjekk('D6 … og ingenting kan lagres derfra', d3s === 'kastet' && (await rad(B, P2)).rev === 3, d3s);
  await bannerKlikk(B, 'Åpne for redigering'); await sov(1200);
  const d4 = await vindu(B);
  sjekk('D7 «Åpne for redigering» tar låsen, og prosjektet kan endres', d4.ro === false && d4.grunn == null && (await rad(B, P2)).laast === 'berit', d4);
  await endre(B, 'BERITS-P2');
  await B.eval(`(async () => { try { await _saveToSupabase(); } catch (e) {} })()`);
  await B.eval(`_quitToProjectList()`); await sov(900);
  const d5r = await rad(B, P2);
  sjekk('D8 hun lagrer prosjekt 2 også', d5r.rev === 4 && d5r.rom0 === 'BERITS-P2' && d5r.laast === null, d5r);

  // ── E · nettet tilbake hos meg: dialogen kommer av seg selv ─────────────────────────────────────
  console.log('E · nettet tilbake: dialogen');
  const e0 = await rad(A, P1);
  await A.eval(`(() => { __srv.nede = false; return 1; })()`);
  await nett(A, false);
  const eMs = await ventDialog(A, 'velg', 70000);
  const e1 = await dialog(A), e1r = await rad(A, P1), e1k = await kopi(A, P1);
  ut.steg.E = { ms: eMs, dialog: e1 && { tittel: e1.tittel, knapper: e1.knapper, innenfor: e1.innenfor, tekst: e1.tekst.replace(/\d\d[:.]\d\d/g, 'TT:MM') }, rad: e1r, kopi: e1k };
  sjekk('E1 dialogen kommer av seg selv når nettet er tilbake (' + eMs + ' ms)', eMs >= 0 && !!e1 && e1.tittel === 'Berit B har også endret dette prosjektet', ut.steg.E.dialog);
  sjekk('E2 … med de fire valgene, innenfor vinduet', !!e1 && e1.knapper.join('|') === 'Bruk min versjon|Bruk Berit Bs versjon|Se på dem først|Avgjør senere' && e1.innenfor, e1 && e1.knapper);
  sjekk('E3 … og teksten sier når, og antall rom i hver versjon', !!e1 && /Du tok E2E 267-1 med offline i dag \d\d[:.]\d\d\. Berit B lagret sist i dag \d\d[:.]\d\d\./.test(e1.tekst) && new RegExp('Din versjon.*' + a.rom + ' rom').test(e1.tekst) && new RegExp('Berit Bs versjon.*' + a.rom + ' rom').test(e1.tekst), e1 && e1.tekst);
  sjekk('E4 ingenting er skrevet over: skyen har Berits, maskinen har min, og min ligger i historikken', e1r.rom0 === 'BERITS-P1' && e1r.rev === 4 && e1r.skrevet === e0.skrevet && e1k.usynket === true && e1k.rom0 === 'MIN-P1' && e1r.versjoner.length === 1 && e1r.versjoner[0].type === 'offline' && e1r.versjoner[0].rom0 === 'MIN-P1', { e1r, e1k });
  if (e1) await A.shot('docs/267/e-dialog-velg-versjon.png', e1.boks);

  // «Se på dem først»
  await klikk(A, 'se'); await sov(1200);
  const e2 = await vindu(A);
  sjekk('E5 «Se på dem først»: Berits versjon vises skrivebeskyttet, med «Vis min versjon» og «Velg versjon»', e2.rom0 === 'BERITS-P1' && e2.ro === true && e2.grunn === 'toVersjoner' && e2.viser === 'annen' && e2.banner && e2.banner.toVersjoner && e2.banner.knapper.join('|') === 'Vis min versjon|Velg versjon', e2);
  await bannerKlikk(A, 'Vis min versjon'); await sov(900);
  const e3 = await vindu(A);
  sjekk('E6 «Vis min versjon» bytter, fortsatt skrivebeskyttet', e3.rom0 === 'MIN-P1' && e3.ro === true && e3.viser === 'min' && e3.banner.knapper.join('|') === 'Vis Berit Bs versjon|Velg versjon', e3);
  const e3u = await A.eval(`(() => pushUndo() === false)()`);
  sjekk('E7 ingenting kan endres mens det ses på', e3u === true && (await kopi(A, P1)).rom0 === 'MIN-P1', e3u);

  // «Bruk min versjon»
  await bannerKlikk(A, 'Velg versjon'); await ventDialog(A, 'velg');
  await klikk(A, 'min');
  const e4ms = await ventPaa(A, `(async () => { const k = await _offDb.get('prosjekter', ${JSON.stringify(P1)}); return !!(k && k.usynket === false && !k.konflikt); })()`, 15000);
  await sov(1500);
  const e4r = await rad(A, P1), e4k = await kopi(A, P1), e4 = await vindu(A);
  ut.steg.E_min = { ms: e4ms, rad: e4r, kopi: e4k, vindu: e4 };
  sjekk('E8 «Bruk min versjon»: min versjon ligger i skyen, lagret én gang', e4ms >= 0 && e4r.rom0 === 'MIN-P1' && e4r.rev === 5 && !e4r.lagretAvBerit && e4r.skrevet === e0.skrevet + 1, e4r);
  const kv = e4r.versjoner.find(x => x.type === 'konflikt');
  sjekk('E9 Berits versjon ligger i versjonshistorikken (type konflikt), merket med hvem som valgte', e4r.versjoner.length === 2 && !!kv && kv.rom0 === 'BERITS-P1' && kv.erstattetEierBerit && kv.etikettOk, e4r.versjoner);
  sjekk('E10 kopien er synket mot den nye revisjonen, og prosjektet er åpent med min versjon og kan endres', e4k.usynket === false && e4k.konflikt === null && e4k.baseRev === 5 && e4.pid === P1 && e4.rom0 === 'MIN-P1' && e4.ro === false && e4.grunn == null && e4.rev === 5, { e4k, e4 });
  sjekk('E11 ingen JS-feil hos meg så langt', feilISiden(A).length === 0, feilISiden(A));

  // ── F · prosjekt 2: «Bruk Berits versjon» ───────────────────────────────────────────────────────
  console.log('F · prosjekt 2: den andres versjon');
  await A.eval(`_quitToProjectList()`); await sov(900);
  const f0 = await ventPaa(A, `(async () => { const k = await _offDb.get('prosjekter', ${JSON.stringify(P2)}); return !!(k && k.konflikt); })()`, 70000);
  const f0m = await A.eval(`(() => { const t = _offBadge({ id: ${JSON.stringify(P2)} }); return { tekst: />To versjoner – velg</.test(t), knapp: /role="button"/.test(t) && /_kfVelg\\(/.test(t) }; })()`);
  sjekk('F1 prosjekt 2 er merket «To versjoner – velg» i lista, og merket er en knapp', f0 >= 0 && f0m.tekst && f0m.knapp, { f0, f0m });
  const f0r = await rad(A, P2);
  await A.eval(`(() => { window.__valg = _kfVelg(${JSON.stringify(P2)}); return 1; })()`);
  await ventDialog(A, 'velg'); await klikk(A, 'annen');
  const f1 = await A.eval(`Promise.race([window.__valg, new Promise(r => setTimeout(() => r('TIDSFRIST'), 15000))])`); await sov(600);
  const f1r = await rad(A, P2), f1k = await kopi(A, P2);
  ut.steg.F = { valg: f1, rad: f1r, kopi: f1k };
  sjekk('F2 «Bruk Berit Bs versjon»: ingenting skrives til prosjektet i skyen', f1 === 'annen' && f1r.rom0 === 'BERITS-P2' && f1r.rev === 4 && f1r.skrevet === f0r.skrevet, { f1, f1r });
  sjekk('F3 min versjon ligger i versjonshistorikken (type offline)', f1r.versjoner.some(x => x.type === 'offline' && x.rom0 === 'MIN-P2') && !f1r.versjoner.some(x => x.type === 'konflikt'), f1r.versjoner);
  sjekk('F4 kopien på maskinen er Berits versjon, synket', f1k.usynket === false && f1k.konflikt === null && f1k.rom0 === 'BERITS-P2' && f1k.baseRev === 4, f1k);
  await A.eval(`_openCloudProject(${JSON.stringify(P2)})`); await sov(1500);
  const f2 = await vindu(A);
  sjekk('F5 prosjektet åpnes med Berits versjon og kan endres', f2.pid === P2 && f2.rom0 === 'BERITS-P2' && f2.ro === false && f2.rev === 4, f2);
  await A.eval(`_quitToProjectList()`); await sov(900);

  // ── G · Berit åpner prosjekt 1 igjen: beskjeden ─────────────────────────────────────────────────
  console.log('G · beskjeden til Berit');
  await B.eval(`(() => { window.__op = _openCloudProject(${JSON.stringify(P1)}); return 1; })()`);
  const gMs = await ventPaa(B, `!!document.getElementById('kf-beskjed')`, 8000);
  const g0 = await B.eval(`(() => { const o = document.getElementById('kf-beskjed'); if (!o) return null; const t = o.querySelector('p').textContent; const b = o.querySelector('.vp-modal').getBoundingClientRect();
    const e = __srv.versions().find(v => v.version_type === 'konflikt').data._erstattet;
    return { riktig: t === e.avNavn + ' valgte sin versjon ' + _kfDato(new Date()) + ' Din ligger i versjonshistorikken.', form: t.replace(/^.+ valgte/, 'X valgte'), knapper: [...o.querySelectorAll('button')].map(x => x.textContent), innenfor: b.top >= 0 && b.bottom <= innerHeight, rom0: (S.rooms[0] || {}).name, varsel: !!document.getElementById('kf-ov') }; })()`);
  ut.steg.G = { ms: gMs, ...g0 };
  sjekk('G1 Berit åpner prosjektet: «<navn> valgte sin versjon dd.mm. Din ligger i versjonshistorikken.»', gMs >= 0 && !!g0 && g0.riktig && g0.knapper.join('|') === 'Åpne versjonshistorikken|OK' && g0.innenfor, g0);
  sjekk('G2 … hun ser versjonen som ble valgt, og får ikke varselet om offline en gang til i samme økt', !!g0 && g0.rom0 === 'MIN-P1' && g0.varsel === false, g0);
  await B.eval(`(() => { [...document.querySelectorAll('#kf-beskjed button')].find(x => x.textContent === 'Åpne versjonshistorikken').click(); return 1; })()`);
  await ventPaa(B, `document.querySelectorAll('#vh-list .vh-item').length > 0`, 6000);
  const g1 = await B.eval(`[...document.querySelectorAll('#vh-list .vh-item')].map(e => ({ type: e.querySelector('.vh-item-type').textContent, hennes: /^Berit Bs versjon, erstattet av .+ \\d\\d\\.\\d\\d\\.\\d{4}$/.test((e.querySelector('.vh-item-label') || {}).textContent || ''), offline: /versjon fra offline, /.test((e.querySelector('.vh-item-label') || {}).textContent || ''), knapp: !!e.querySelector('.vh-item-btn') }))`);
  ut.steg.G_historikk = g1;
  sjekk('G3 versjonshistorikken viser «To versjoner» (hennes versjon, med hvem som valgte) og «Fra offline», begge med «Gjenopprett»', g1.some(x => x.type === 'To versjoner' && x.hennes && x.knapp) && g1.some(x => x.type === 'Fra offline' && x.offline && x.knapp), g1);
  await B.eval(`(() => { _closeVersionHistory(); return 1; })()`);
  await B.eval(`_quitToProjectList()`); await sov(900);
  const g2 = await B.eval(`(async () => { window.__op = _openCloudProject(${JSON.stringify(P1)}); await Promise.race([window.__op, new Promise(r => setTimeout(r, 9000))]); await new Promise(r => setTimeout(r, 800)); const v = !!document.getElementById('kf-beskjed'); _quitToProjectList(); return v; })()`);
  sjekk('G4 beskjeden vises én gang', g2 === false, g2);
  sjekk('G5 ingen JS-feil hos Berit', feilISiden(B).length === 0, feilISiden(B));

  // ── H · jeg fjerner prosjektene fra maskinen: merket forsvinner ─────────────────────────────────
  console.log('H · fjern');
  await sov(600);
  const h0 = await A.eval(`(async () => { const a = await _offFjern(${JSON.stringify(P1)}, true); const b = await _offFjern(${JSON.stringify(P2)}, true); await new Promise(r => setTimeout(r, 500)); return { a, b, merker: __srv.marks().length, flagg: localStorage.getItem('vp_offline_paa') }; })()`);
  ut.steg.H = h0;
  sjekk('H1 «Fjern fra denne maskinen» fjerner merkene', h0.a === true && h0.b === true && h0.merker === 0, h0);
  const h1 = await B.eval(`(async () => { _omIndekser(await _omHent()); return _omBadge({ id: ${JSON.stringify(P1)} }); })()`);
  sjekk('H2 … og Berit ser det ikke lenger', h1 === '', h1);
  sjekk('H3 ingen JS-feil hos meg', feilISiden(A).length === 0, feilISiden(A));
} catch (e) {
  ut.kastet = String((e && e.stack) || e).slice(0, 1200);
  console.error('KASTET:', ut.kastet);
} finally {
  try { await nett(A, false); } catch (e) {}
  try { if (B) await B.close(); } catch (e) {}
  try { await gaa(A, BASE + '/', 1500); await A.eval(rydd); } catch (e) {}
  try { await stoppTjener(); } catch (e) {}
  await A.close();
}
ut.sjekker = sjekker;
ut.ok = sjekker.filter(s => s.ok).length; ut.av = sjekker.length;
fs.writeFileSync(path.join(HER, 'e2e.json'), JSON.stringify(ut, null, 1));
console.log(`\n${ut.ok}/${ut.av} grønne` + (ut.kastet ? ' — AVBRUTT' : ''));
process.exit(ut.kastet || ut.ok !== ut.av ? 1 : 0);
