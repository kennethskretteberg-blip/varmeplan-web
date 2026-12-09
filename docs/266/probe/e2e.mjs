// 266: ende-til-ende med nettet av og tjeneren stoppet — håndsjekken punkt 3 og 4 i docs/262/PLAN.md 4.10.
// Egen port (egen opprinnelse = eget lager, egen service worker), så ingenting på localhost:4000 røres.
//   node docs/266/probe/e2e.mjs [port]
//
// EKTE: nettleseren, service workeren, IndexedDB, oppstart uten nett, autosave, lista, linjene, synkmotoren.
// LIKSOM: prosjekttabellen. Databasen har ikke `data_rev` ennå (SQL fra 263 er ikke kjørt), og da er
// offline-redigering slått av. Prøveprosjektet ligger derfor på liksom-serveren fra 263
// (`_dataRevFakeServer263`, lagret i localStorage så det overlever at siden lastes på nytt). Innholdet er
// en kopi av et ekte prosjekt (bare lest). INGENTING skrives til den ekte databasen, og ingen lås tas.
// Prosjektnavn skrives ikke til fil — bare nummer og tall.
import { openPage, sov } from '../../198/probe/cdp.mjs';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const PORT = Number(process.argv[2] || 4072);
const BASE = 'http://localhost:' + PORT;
const HER = 'docs/266/probe';
const ut = { port: PORT, start: new Date().toISOString(), steg: {} };
const sjekker = [];
const TOPP = { x: 250, y: 0, width: 900, height: 34 };   // bare stripa øverst: hele bildet viser ekte navn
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
const nett = av => p.send('Network.emulateNetworkConditions', { offline: !!av, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
async function gaa(url, vent = 5000) {
  p.events.length = 0;
  await p.send('Page.navigate', { url });
  for (let i = 0; i < 150; i++) { await sov(200); if (p.events.some(e => e.method === 'Page.loadEventFired')) break; }
  await sov(vent);
}
const feilISiden = () => p.events.filter(e => e.method === 'Runtime.exceptionThrown').map(e => ((e.params.exceptionDetails.exception && e.params.exceptionDetails.exception.description) || e.params.exceptionDetails.text || '').slice(0, 300));
const KEY = '__266_liksom_db';
// Bytter `_db` med liksom-serveren (lageret ligger i localStorage). Må gjøres på nytt etter hver sidelasting.
const liksom = `(() => { const KEY = ${JSON.stringify(KEY)};
  const store = { get: () => JSON.parse(localStorage.getItem(KEY) || '{"rows":{},"versions":[],"seq":0,"skrevet":0}'), set: s => localStorage.setItem(KEY, JSON.stringify(s)) };
  const srv = _dataRevFakeServer263(store); srv.hasRev = true; srv.hasLock = true; srv.uid = _currentUser.id; srv.navn = 'Meg';
  srv.db.auth.getSession = async () => ({ data: { session: { access_token: 'liksom', user: { id: _currentUser.id } } } });
  window.__srv = srv; if (!window.__ekteDb) window.__ekteDb = _db; _db = srv.db; return true; })()`;
const ekte = `(() => { if (window.__ekteDb) _db = window.__ekteDb; return true; })()`;
const rad = id => p.eval(`(() => { const s = JSON.parse(localStorage.getItem(${JSON.stringify(KEY)}) || '{"rows":{}}'); const r = s.rows[${JSON.stringify(id)}];
  return r ? { rev: r.data_rev, rom0: r.data && r.data.rooms && r.data.rooms[0] && r.data.rooms[0].name, lagreId: !!r.data_save_id, laastAvMeg: !!r.locked_by, skrevet: s.skrevet,
    versjoner: (s.versions || []).filter(v => v.project_id === r.id).map(v => ({ type: v.version_type, rom0: v.data.rooms[0].name, etikett: /versjon fra offline, \\d\\d\\.\\d\\d\\.\\d{4} \\d\\d[:.]\\d\\d$/.test(v.label || '') })),
    eier: r.user_id === _currentUser.id, bedrift: !!r.org_id, status: r.status } : null; })()`);
const kopi = id => p.eval(`(async () => { const k = await _offDb.get('prosjekter', ${JSON.stringify(id)}); return k ? { usynket: k.usynket, baseRev: k.baseRev, lagreId: !!k.lagreId, rom0: k.data.rooms[0] && k.data.rooms[0].name, konflikt: k.konflikt ? { rev: k.konflikt.rev, histOk: k.konflikt.histOk, annen: k.konflikt.annen } : null,
  sendtIds: (k.sendtIds || []).length, synketKl: !!k.synketKl, bytes: k.bytes } : null; })()`);
const tilstand = () => p.eval(`({ utenNett: typeof _offUtenNett !== 'undefined' && _offUtenNett, bruker: typeof _currentUser !== 'undefined' && !!_currentUser,
  liste: (typeof _cachedProjects !== 'undefined' && _cachedProjects) ? _cachedProjects.length : null, tattMed: typeof _offTattMed !== 'undefined' ? _offTattMed.size : null,
  skjerm: ['auth-screen', 'project-list-screen', 'app'].filter(id => { const e = document.getElementById(id); return e && getComputedStyle(e).display !== 'none'; }),
  rader: document.querySelectorAll('#pl-tbody tr.pl-tr').length, merker: Array.from(document.querySelectorAll('.pl-off-badge')).map(e => e.getAttribute('data-off') + ':' + e.textContent.trim().replace(/\\d\\d[:.]\\d\\d/, 'TT:MM')),
  linjer: Array.from(document.querySelectorAll('#vp-linjer .vp-linje span')).map(e => e.textContent.trim()), knapper: Array.from(document.querySelectorAll('#vp-linjer button')).map(e => e.textContent.trim()),
  indikator: (() => { const e = document.getElementById('save-indicator'); return e ? { klasse: e.className, tittel: e.title.replace(/\\d\\d[:.]\\d\\d([:.]\\d\\d)?/, 'TT:MM') } : null; })(),
  ro: S.ui.readOnly, grunn: _roReason && _roReason.kind, banner: (() => { const b = document.getElementById('ro-banner'); return b && getComputedStyle(b).display !== 'none' ? b.textContent.trim() : null; })(),
  appTopp: getComputedStyle(document.getElementById('app')).paddingTop, linjeH: getComputedStyle(document.documentElement).getPropertyValue('--vp-linjer-h') })`);
const rydd = `(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k);
  await new Promise(r => { const q = indexedDB.deleteDatabase('varmeplan_offline'); q.onsuccess = q.onerror = q.onblocked = r; }); localStorage.removeItem('vp_offline_paa'); localStorage.removeItem(${JSON.stringify(KEY)}); })()`;
const ventPaa = async (uttrykk, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await p.eval(uttrykk)) return Date.now() - t0; await sov(500); } return -1; };

try {
  await startTjener();
  await gaa(BASE + '/?dev', 6000);
  await p.eval(rydd);
  await gaa(BASE + '/?dev', 7000);
  await gaa(BASE + '/', 6000);   // andre lasting: nå styrer workeren siden

  // ── A · ta med: ett ekte prosjekt (ekte database) og ett prøveprosjekt (liksom-server med revisjon) ──
  console.log('A · ta med');
  const a = await p.eval(`(async () => {
    const finn = nr => (_cachedProjects || []).find(x => String(x._projectNo) === String(nr) && !x._deletedAt && _offKanTaMed(x));
    const kilde = [406, 353, 6, 23, 286].map(finn).find(Boolean);
    if (!kilde) return { feil: 'fant ikke noe prosjekt å kopiere' };
    const ekteRad = await _loadFromSupabase(kilde.id);                 // bare lesing
    if (!ekteRad || !ekteRad.data || !(ekteRad.data.rooms || []).length) return { feil: 'kilden har ingen rom' };
    const tokEkte = await _offTaMed(kilde.id);                          // ekte database: har den data_rev?
    const ekteKopi = await _offDb.get('prosjekter', kilde.id);
    ${liksom};
    const id = crypto.randomUUID();
    __srv.put({ id, name: 'E2E 266', description: '', org_id: _userOrg.id, user_id: _currentUser.id, status: 'active', sales_status: 'under_arbeid', data: ekteRad.data });
    __srv.edit(s => { s.rows[id].data_rev = 3; });
    const tok = await _offTaMed(id);
    ${ekte};
    const k = await _offDb.get('prosjekter', id);
    return { id, kildeNr: kilde._projectNo, kildeId: kilde.id, bytes: JSON.stringify(ekteRad.data).length, rom: ekteRad.data.rooms.length, tokEkte, ekteBaseRev: ekteKopi && ekteKopi.baseRev, ekteHarDataRev: 'data_rev' in ekteRad,
      tok, baseRev: k && k.baseRev, usynket: k && k.usynket, flagg: localStorage.getItem('vp_offline_paa'), cacher: (await caches.keys()).length, liste: (_cachedProjects || []).length }; })()`);
  const ID = a.id, EKTE = a.kildeId;
  ut.steg.A = { ...a, id: undefined, kildeId: undefined };
  sjekk('A1 prøveprosjektet er tatt med, med revisjon (baseRev 3)', a.tok === true && a.baseRev === 3 && a.usynket === false && a.flagg === '1' && a.cacher === 1, ut.steg.A);
  sjekk('A2 det ekte prosjektet er tatt med; databasen har ' + (a.ekteHarDataRev ? '' : 'IKKE ') + 'data_rev', a.tokEkte === true && (a.ekteHarDataRev ? typeof a.ekteBaseRev === 'number' : a.ekteBaseRev === null), ut.steg.A);

  // ── B · uten nett: appen starter, prosjektet kan endres ─────────────────────────────────────────
  console.log('B · uten nett');
  await stoppTjener(); await nett(true);
  await gaa(BASE + '/', 5000);
  const b0 = await tilstand();
  ut.steg.B_start = { ...b0, feil: feilISiden() };
  sjekk('B1 appen starter uten nett og viser de to prosjektene', b0.utenNett === true && b0.bruker && b0.liste === 2 && b0.rader === 2 && b0.skjerm.includes('project-list-screen'), b0);
  sjekk('B2 begge radene sier «På denne maskinen»', b0.merker.join() === 'med:På denne maskinen,med:På denne maskinen', b0.merker);
  if (!a.ekteHarDataRev) {
    await p.eval(`_openCloudProject(${JSON.stringify(EKTE)})`); await sov(1500);
    const b1 = await tilstand();
    const lagre = await p.eval(`(async () => { try { await _saveToSupabase(); return 'LAGRET'; } catch (e) { return e.message; } })()`);
    ut.steg.B_utenRev = { ro: b1.ro, grunn: b1.grunn, banner: b1.banner, lagre };
    sjekk('B3 uten data_rev på serveren (som i dag): prosjektet åpnes skrivebeskyttet, som i 265', b1.ro === true && b1.grunn === 'utenNett' && b1.banner === 'Uten nett. Prosjektet kan ses, men ikke endres ennå.' && /Uten nett/.test(lagre), ut.steg.B_utenRev);
    const b1k = await kopi(EKTE);
    sjekk('B4 … og kopien er ikke merket som usynket', b1k && b1k.usynket === false, b1k);
    await p.eval(`_quitToProjectList()`); await sov(800);
  }
  await p.eval(`_openCloudProject(${JSON.stringify(ID)})`); await sov(1500);
  await p.eval(`(() => { try { fitAll(); } catch (e) {} render(); })()`); await sov(400);
  const b2 = await tilstand();
  ut.steg.B_aapnet = b2;
  sjekk('B5 prøveprosjektet åpnes og KAN endres (ikke skrivebeskyttet)', b2.ro === false && b2.grunn == null && b2.banner === null && b2.skjerm.includes('app'), b2);
  sjekk('B6 linja øverst', b2.linjer.join('|') === 'Uten nett. Endringene lagres på denne maskinen og sendes når nettet er tilbake.', b2.linjer);
  sjekk('B7 appen er skjøvet ned under linja', parseInt(b2.appTopp) > 20 && b2.appTopp === b2.linjeH.trim(), { appTopp: b2.appTopp, linjeH: b2.linjeH });
  await p.shot('docs/266/b-linja-uten-nett.png', TOPP);

  // ── C · endre uten nett, og lukk appen (håndsjekk punkt 3) ──────────────────────────────────────
  console.log('C · endre, lukk, åpne');
  const c0 = await p.eval(`(() => { const u = pushUndo(); S.rooms[0].name = 'ENDRET-266'; render(); return { undo: u, dirty: _projectDirty, indikator: document.getElementById('save-indicator').className }; })()`);
  sjekk('C1 endringen tas imot (pushUndo svarer ikke nei), og indikatoren viser ulagret', c0.undo !== false && c0.dirty === true && /dirty/.test(c0.indikator), c0);
  const cMs = await ventPaa(`(async () => { const k = await _offDb.get('prosjekter', ${JSON.stringify(ID)}); return !!(k && k.usynket === true); })()`, 8000);
  const c1 = await kopi(ID), c1t = await tilstand();
  ut.steg.C_lagret = { ms: cMs, kopi: c1, indikator: c1t.indikator };
  sjekk('C2 autosaven skriver til kopien på maskinen av seg selv (' + cMs + ' ms)', cMs >= 0 && cMs < 5000 && c1.usynket === true && c1.rom0 === 'ENDRET-266' && c1.baseRev === 3 && c1.lagreId, c1);
  sjekk('C3 lagre-indikatoren: gul, «Lagret på denne maskinen … – ikke synket»', c1t.indikator.klasse === 'tb-save lokalt' && /^Lagret på denne maskinen TT:MM – ikke synket$/.test(c1t.indikator.tittel), c1t.indikator);
  // en endring til, og så lukkes appen MIDT I (før autosave-timeren): fanen legges i bakgrunnen først, slik en lukking gjør
  await p.eval(`(() => { pushUndo(); S.rooms[0].name = 'ENDRET-266-B'; })()`);
  await p.send('Emulation.setFocusEmulationEnabled', { enabled: false }).catch(() => {});
  await p.eval(`(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); })()`);
  await sov(600);
  await gaa(BASE + '/', 5000);                                 // «start igjen», fortsatt uten nett
  const c2 = await tilstand(), c2k = await kopi(ID);
  ut.steg.C_etterLukk = { tilstand: c2, kopi: c2k, feil: feilISiden() };
  sjekk('C4 lukket midt i: også den siste endringen ligger på maskinen', c2k.usynket === true && c2k.rom0 === 'ENDRET-266-B', c2k);
  sjekk('C5 etter ny start uten nett: raden sier «Ikke synket»', c2.utenNett === true && c2.merker.includes('usynket:Ikke synket') && c2.merker.includes('med:På denne maskinen'), c2.merker);
  await p.eval(`_openCloudProject(${JSON.stringify(ID)})`); await sov(1500);
  const c3 = await p.eval(`({ rom0: S.rooms[0].name, ro: S.ui.readOnly, rev: _dataRevBase, indikator: document.getElementById('save-indicator').className })`);
  sjekk('C6 prosjektet åpnes med endringen', c3.rom0 === 'ENDRET-266-B' && c3.ro === false && c3.rev === 3 && c3.indikator === 'tb-save lokalt', c3);
  sjekk('C7 ingen JS-feil', ut.steg.C_etterLukk.feil.length === 0, ut.steg.C_etterLukk.feil);
  const c4 = await p.eval(`(async () => ({ fjern: await _offFjern(${JSON.stringify(ID)}, true), finnes: !!(await _offDb.get('prosjekter', ${JSON.stringify(ID)})) }))()`);
  sjekk('C8 «Fjern fra denne maskinen» nektes så lenge endringene ikke er sendt', c4.fjern === false && c4.finnes === true, c4);

  // ── D · nettet tilbake: sendes av seg selv, én gang (håndsjekk punkt 4) ─────────────────────────
  console.log('D · nettet tilbake');
  await p.eval(liksom);                                        // «serveren» finnes igjen når nettet er der
  const d0 = await rad(ID);
  await startTjener(); await nett(false);                      // nettleseren sender selv 'online'
  const dMs = await ventPaa(`(async () => { const k = await _offDb.get('prosjekter', ${JSON.stringify(ID)}); return !!(k && k.usynket === false); })()`, 60000);
  await sov(800);
  const d1 = await rad(ID), d1k = await kopi(ID), d1t = await tilstand();
  ut.steg.D = { ms: dMs, foer: d0, rad: d1, kopi: d1k, tilstand: d1t };
  sjekk('D1 innen et minutt uten at noen trykker: sendt (' + dMs + ' ms)', dMs >= 0 && dMs < 60000 && d1k.usynket === false, { dMs, d1k });
  sjekk('D2 «serveren» har endringen, og revisjonen økte med én', d1.rom0 === 'ENDRET-266-B' && d0.rev === 3 && d1.rev === 4 && d1.lagreId, { d0, d1 });
  sjekk('D3 sendt nøyaktig én gang', d1.skrevet - d0.skrevet === 1 && d1.versjoner.length === 0, { foer: d0.skrevet, etter: d1.skrevet });
  sjekk('D4 eier, bedrift og status er urørt på raden', d1.eier && d1.bedrift && d1.status === 'active', d1);
  sjekk('D5 prosjektet er åpent: låsen ble tatt før synk', d1.laastAvMeg === true, d1);
  sjekk('D6 kopien: synket, mot den nye revisjonen', d1k.baseRev === 4 && d1k.synketKl === true && d1k.sendtIds === 0, d1k);
  sjekk('D7 linja øverst: «Nettet er tilbake. Endringene er sendt. Last inn på nytt …»', d1t.linjer.join('|') === 'Nettet er tilbake. Endringene er sendt. Last inn på nytt for å arbeide som vanlig.' && d1t.knapper.join() === 'Last inn på nytt', d1t);
  sjekk('D8 lagre-indikatoren: grønn «Synket …»', d1t.indikator.klasse === 'tb-save saved' && /^Synket TT:MM/.test(d1t.indikator.tittel), d1t.indikator);
  await p.shot('docs/266/d-nettet-tilbake-sendt.png', TOPP);
  await p.eval(`_quitToProjectList()`); await sov(900);
  const d2 = await tilstand();
  sjekk('D9 raden i lista sier «Synket kl. …»', d2.merker.includes('synket:Synket kl. TT:MM'), d2.merker);
  const d3 = await p.eval(`(async () => { const f = JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})).skrevet; await _offSynk(); await _offSynkNaa(); return JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})).skrevet - f; })()`);
  sjekk('D10 en synk til (og «Synk nå») sender ingenting', d3 === 0, d3);

  // ── E · konflikt: en annen lagrer mens jeg er uten nett ─────────────────────────────────────────
  console.log('E · to versjoner');
  await nett(true); await sov(300);
  await p.eval(`_openCloudProject(${JSON.stringify(ID)})`); await sov(1200);
  await p.eval(`(() => { pushUndo(); S.rooms[0].name = 'MIN-266'; })()`);
  await ventPaa(`(async () => { const k = await _offDb.get('prosjekter', ${JSON.stringify(ID)}); return !!(k && k.usynket === true && k.data.rooms[0].name === 'MIN-266'); })()`, 8000);
  const e0 = await rad(ID);
  // «Berit» lagrer på serveren i mellomtiden
  await p.eval(`(async () => { const r = __srv.row(${JSON.stringify(ID)}); r.data.rooms[0].name = 'BERITS-266'; __srv.uid = 'berit-266'; __srv.navn = 'Berit B';
    await __srv.db.from('romtegner_projects').update({ data: r.data }).eq('id', ${JSON.stringify(ID)}); __srv.uid = _currentUser.id; __srv.navn = 'Meg'; })()`);
  await nett(false);
  const eMs = await ventPaa(`(async () => { const k = await _offDb.get('prosjekter', ${JSON.stringify(ID)}); return !!(k && k.konflikt); })()`, 60000);
  await sov(800);
  const e1 = await rad(ID), e1k = await kopi(ID), e1t = await tilstand();
  ut.steg.E = { ms: eMs, rad: e1, kopi: e1k, indikator: e1t.indikator };
  sjekk('E1 konflikten oppdages av seg selv (' + eMs + ' ms), og INGENTING er skrevet over', eMs >= 0 && e1.rom0 === 'BERITS-266' && e1.rev === e0.rev + 1 && e1.skrevet - e0.skrevet === 1, { e0, e1 });
  sjekk('E2 min versjon ligger i historikken (type offline) med etiketten', e1.versjoner.length === 1 && e1.versjoner[0].type === 'offline' && e1.versjoner[0].rom0 === 'MIN-266' && e1.versjoner[0].etikett === true, e1.versjoner);
  sjekk('E3 kopien står urørt, usynket og merket', e1k.usynket === true && e1k.rom0 === 'MIN-266' && e1k.konflikt && e1k.konflikt.histOk === true && e1k.konflikt.annen === 'Berit B' && e1k.baseRev === 4, e1k);
  sjekk('E4 lagre-indikatoren nevner de to versjonene', e1t.indikator.klasse === 'tb-save lokalt' && /To versjoner – velg\.$/.test(e1t.indikator.tittel), e1t.indikator);
  await p.eval(`_quitToProjectList()`); await sov(900);
  const e2 = await tilstand();
  sjekk('E5 raden i lista sier «To versjoner – velg»', e2.merker.includes('konflikt:To versjoner – velg'), e2.merker);
  // start appen på nytt MED nett (ekte database): kopien med de to versjonene skal overleve oppstart og oppfrisking
  await gaa(BASE + '/', 9000);
  const e3 = await tilstand(), e3k = await kopi(ID), e3ekte = await kopi(EKTE);
  ut.steg.E_medNett = { utenNett: e3.utenNett, liste: e3.liste, tattMed: e3.tattMed, kopi: e3k, feil: feilISiden() };
  sjekk('E6 vanlig oppstart med nett: hele lista, ingen JS-feil', e3.utenNett === false && e3.liste === a.liste && ut.steg.E_medNett.feil.length === 0, ut.steg.E_medNett);
  sjekk('E7 kopien med usendte endringer er urørt etter oppstart med nett (finnes ikke i den ekte databasen → ville ellers blitt ryddet)', e3k && e3k.usynket === true && e3k.rom0 === 'MIN-266' && !!e3k.konflikt, e3k);
  sjekk('E8 det ekte prosjektet ligger fortsatt på maskinen, uendret', e3ekte && e3ekte.usynket === false, e3ekte);
} catch (e) {
  ut.kastet = String((e && e.stack) || e).slice(0, 1200);
  console.error('KASTET:', ut.kastet);
} finally {
  try { await nett(false); } catch (e) {}
  try { if (!tjener) await startTjener(); await gaa(BASE + '/', 1500); await p.eval(rydd); } catch (e) {}
  try { await stoppTjener(); } catch (e) {}
  await p.close();
}
ut.sjekker = sjekker;
ut.ok = sjekker.filter(s => s.ok).length; ut.av = sjekker.length;
fs.writeFileSync(path.join(HER, 'e2e.json'), JSON.stringify(ut, null, 1));
console.log(`\n${ut.ok}/${ut.av} grønne` + (ut.kastet ? ' — AVBRUTT' : ''));
process.exit(ut.kastet || ut.ok !== ut.av ? 1 : 0);
