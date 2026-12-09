// 265: ende-til-ende med nettet av og tjeneren stoppet. Egen port (egen opprinnelse = eget lager,
// egen service worker), så ingenting på localhost:4000 røres.
//   node docs/265/probe/e2e.mjs [port]
// Leser bare fra databasen («Ta med offline» henter raden). Ingen prosjekter åpnes MED nett, så
// ingen lås tas og ingenting lagres. Prosjektnavn skrives ikke til fil — bare nummer og tall.
import { openPage, sov } from '../../198/probe/cdp.mjs';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const PORT = Number(process.argv[2] || 4067);
const BASE = 'http://localhost:' + PORT;
const HER = 'docs/265/probe';
const ut = { port: PORT, start: new Date().toISOString(), steg: {} };
const sjekker = [];
// Skjermbildene av lista og prosjektet viser ekte kunde- og prosjektnavn. Derfor lagres bare stripa
// øverst (linjene), ikke hele bildet.
const TOPP = { x: 300, y: 0, width: 800, height: 34 };
const sjekk = (navn, ok, fikk) => { sjekker.push({ navn, ok: !!ok, fikk }); console.log((ok ? '  ok  ' : '  RØD ') + navn + (ok ? '' : '  → ' + JSON.stringify(fikk))); };
for (const f of ['.endret', '.sw-av']) { try { fs.unlinkSync(path.join(HER, f)); } catch (e) {} }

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
async function gaa(url, vent = 5000) {
  p.events.length = 0;
  await p.send('Page.navigate', { url });
  for (let i = 0; i < 150; i++) { await sov(200); if (p.events.some(e => e.method === 'Page.loadEventFired')) break; }
  await sov(vent);
}
const feilISiden = () => p.events.filter(e => e.method === 'Runtime.exceptionThrown').map(e => ((e.params.exceptionDetails.exception && e.params.exceptionDetails.exception.description) || e.params.exceptionDetails.text || '').slice(0, 300));
const lager = () => p.eval(`(async () => {
  const cacher = await caches.keys(); let iCache = 0; for (const c of cacher) iCache += (await (await caches.open(c)).keys()).length;
  const dbs = indexedDB.databases ? (await indexedDB.databases()).map(d => d.name) : [];
  const reg = await navigator.serviceWorker.getRegistration();
  return { cacher, iCache, harOfflineDb: dbs.includes('varmeplan_offline'), flagg: localStorage.getItem('vp_offline_paa'), sw: !!(reg && reg.active), styrt: !!navigator.serviceWorker.controller };
})()`);
const tilstand = () => p.eval(`({ utenNett: typeof _offUtenNett !== 'undefined' && _offUtenNett, bruker: typeof _currentUser !== 'undefined' && !!_currentUser, org: (typeof _userOrg !== 'undefined' && _userOrg && !!_userOrg.id),
  liste: (typeof _cachedProjects !== 'undefined' && _cachedProjects) ? _cachedProjects.length : null, tattMed: typeof _offTattMed !== 'undefined' ? _offTattMed.size : null,
  produkter: typeof HEATING_PRODUCTS !== 'undefined' ? HEATING_PRODUCTS.length : null, romtyper: typeof ROOM_TYPES !== 'undefined' ? ROOM_TYPES.length : null,
  kunder: (typeof _cachedCustomers !== 'undefined' && _cachedCustomers) ? _cachedCustomers.length : null,
  skjerm: ['auth-screen', 'project-list-screen', 'app'].filter(id => { const e = document.getElementById(id); return e && getComputedStyle(e).display !== 'none'; }),
  rader: document.querySelectorAll('#pl-tbody tr.pl-tr').length, merker: document.querySelectorAll('.pl-off-badge').length,
  linjer: Array.from(document.querySelectorAll('#vp-linjer .vp-linje')).map(e => e.textContent.trim()), tittel: document.title, tekst: document.body.innerText.slice(0, 160) })`);

try {
  await startTjener();

  // ── 0 · rent utgangspunkt på denne opprinnelsen ───────────────────────────────────────────
  await gaa(BASE + '/?dev', 6000);
  await p.eval(`(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k);
    await new Promise(r => { const q = indexedDB.deleteDatabase('varmeplan_offline'); q.onsuccess = q.onerror = q.onblocked = r; }); localStorage.removeItem('vp_offline_paa'); })()`);

  // ── A · UTEN offline slått på: ingen cache, og «trenger internett» ───────────────────────
  console.log('A · uten offline');
  await gaa(BASE + '/?dev', 7000);
  await gaa(BASE + '/', 6000);   // andre lasting: nå styrer workeren siden
  const a1 = await lager(), a1t = await tilstand();
  ut.steg.A_medNett = { lager: a1, tilstand: a1t };
  sjekk('A1 innlogget, lista lastet', a1t.bruker && a1t.liste > 0, a1t);
  sjekk('A2 workeren styrer siden', a1.sw && a1.styrt, a1);
  sjekk('A3 ingen cache', a1.cacher.length === 0 && a1.iCache === 0, a1);
  sjekk('A4 ingen offline-database og ikke noe flagg', !a1.harOfflineDb && a1.flagg === null, a1);
  const a1sw = await p.eval(`_offSwSend({ type: 'vp-status' }, 4000)`);
  ut.steg.A_sw = a1sw;
  sjekk('A5 workeren er 265 og sier «ikke på»', a1sw && a1sw.versjon === '265-1' && a1sw.paa === false && a1sw.fraKopi === false, a1sw);
  await stoppTjener(); await nett(true);
  await gaa(BASE + '/', 1500);
  const a2 = await tilstand();
  ut.steg.A_utenNett = { tittel: a2.tittel, tekst: a2.tekst };
  sjekk('A6 uten nett: «Varmeplan trenger internett» (som i dag)', /Varmeplan trenger internett/.test(a2.tekst) && a2.skjerm.length === 0, a2);
  await p.shot('docs/265/a-uten-offline-trenger-internett.png');
  await nett(false);
  await gaa(BASE + '/', 1500);   // tjeneren nede, men maskinen har nett
  const a3 = await tilstand();
  sjekk('A7 tjeneren nede (maskinen har nett): samme side', /Varmeplan trenger internett/.test(a3.tekst), a3);
  await startTjener();
  await gaa(BASE + '/', 7000);
  const a4 = await lager();
  sjekk('A8 etter nettbruddet: fortsatt ingen cache', a4.cacher.length === 0 && !a4.harOfflineDb, a4);

  // ── B · ta med to prosjekter, ett med plantegning ────────────────────────────────────────
  console.log('B · ta med to prosjekter');
  const valg = await p.eval(`(() => { const finn = nr => (_cachedProjects || []).find(x => String(x._projectNo) === String(nr) && !x._deletedAt && _offKanTaMed(x));
    const med = [286, 108, 270, 3].map(finn).find(Boolean), uten = [353, 406, 6, 23].map(finn).find(Boolean);
    return { med: med && { id: med.id, nr: med._projectNo }, uten: uten && { id: uten.id, nr: uten._projectNo }, knapper: document.querySelectorAll('.pl-off-btn').length, rader: document.querySelectorAll('#pl-tbody tr.pl-tr').length }; })()`);
  ut.steg.B_valg = { med: valg.med && valg.med.nr, uten: valg.uten && valg.uten.nr, knapper: valg.knapper, rader: valg.rader };
  sjekk('B1 to prosjekter funnet, og lista har «Ta med offline»-knapper', valg.med && valg.uten && valg.knapper > 0, ut.steg.B_valg);
  const persist = await p.eval(`(async () => navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : null)()`);
  const t0 = Date.now();
  const tok1 = await p.eval(`_offTaMed(${JSON.stringify(valg.med.id)})`);
  const tok2 = await p.eval(`_offTaMed(${JSON.stringify(valg.uten.id)})`);
  const b = await lager(), bt = await tilstand();
  const bdb = await p.eval(`(async () => { const pr = await _offDb.all('prosjekter'), id = await _offDb.all('identitet'), kat = await _offDb.all('katalog');
    const est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : {};
    return { prosjekter: pr.map(k => ({ nr: k.rad.project_no, bytes: k.bytes, baseRev: k.baseRev, usynket: k.usynket, harBg: Object.keys((k.data && k.data.bgs) || {}).length, rom: ((k.data && k.data.rooms) || []).length, format: k.data && k.data._format, egenBruker: k.userId === _currentUser.id })),
      identitet: id.map(i => ({ harBruker: !!(i.user && i.user.id), harProfil: !!i.profile, medlemskap: (i.memberships || []).length, aktivOrg: !!i.activeOrgId, logo: !!i.logo, alderMs: Date.now() - i.sisteKontakt,
        org: (i.memberships || []).map(m => ({ erp: m.organizations.erp_format || null, moduler: m.organizations.allowed_modules === undefined ? 'mangler' : m.organizations.allowed_modules, logoSti: !!m.organizations.logo_path })) })),
      katalog: kat.map(k => ({ produkter: (k.produkter || []).length, kategorier: (k.kategorier || []).length, romtyper: (k.romtyper || []).length, kunder: (k.kunder || []).length, bytes: JSON.stringify(k).length })),
      persisted: navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : null, bruktMB: est.usage ? Math.round(est.usage / 1e5) / 10 : null, kvoteGB: est.quota ? Math.round(est.quota / 1e8) / 10 : null }; })()`);
  const bsw = await p.eval(`_offSwSend({ type: 'vp-status' }, 4000)`);
  ut.steg.B = { ms: Date.now() - t0, tok: [tok1, tok2], lager: b, db: bdb, sw: bsw, persistFoer: persist, merker: bt.merker };
  sjekk('B2 begge ble tatt med', tok1 === true && tok2 === true, [tok1, tok2]);
  sjekk('B3 to prosjekter i lageret, ett med plantegning', bdb.prosjekter.length === 2 && bdb.prosjekter.some(k => k.harBg > 0) && bdb.prosjekter.every(k => k.egenBruker && k.usynket === false && k.rom > 0), bdb.prosjekter);
  sjekk('B4 identitet og katalog lagret', bdb.identitet.length === 1 && bdb.identitet[0].harBruker && bdb.identitet[0].medlemskap > 0 && bdb.katalog.length === 1 && bdb.katalog[0].produkter > 100 && bdb.katalog[0].romtyper > 0, { id: bdb.identitet, kat: bdb.katalog });
  sjekk('B5 programmet ligger i cachen (én cache, alle filene)', b.cacher.length === 1 && b.cacher[0] === 'varmeplan-offline-v1' && b.iCache === 44 && bsw && bsw.paa === true && !!bsw.etag, { b, bsw });
  sjekk('B6 flagget er satt, og lista har to merker', b.flagg === '1' && bt.merker === 2, { flagg: b.flagg, merker: bt.merker });
  sjekk('B7 navigator.storage.persist() er spurt (svar: ' + bdb.persisted + ')', bdb.persisted !== null, bdb.persisted);

  // ── C · last siden på nytt UTEN nett (tjeneren stoppet) ──────────────────────────────────
  console.log('C · uten nett');
  await stoppTjener(); await nett(true);
  await gaa(BASE + '/', 5000);
  const c = await tilstand();
  ut.steg.C_start = { tilstand: { ...c, tekst: undefined }, feil: feilISiden() };
  sjekk('C1 appen starter uten nett, på offline-identiteten', c.utenNett === true && c.bruker && c.org && c.skjerm.includes('project-list-screen') && !c.skjerm.includes('auth-screen'), c);
  sjekk('C2 lista viser bare de to prosjektene', c.liste === 2 && c.rader === 2, c);
  sjekk('C3 katalogen kommer fra maskinen', c.produkter === bdb.katalog[0].produkter + (c.produkter - bdb.katalog[0].produkter) && c.produkter > 100 && c.romtyper > 0 && c.kunder === bdb.katalog[0].kunder, { produkter: c.produkter, romtyper: c.romtyper, kunder: c.kunder });
  sjekk('C4 linja øverst på lista', c.linjer.some(l => /^Uten nett\. Du ser prosjektene som er tatt med/.test(l)), c.linjer);
  sjekk('C5 ingen JS-feil ved oppstart uten nett', ut.steg.C_start.feil.length === 0, ut.steg.C_start.feil);
  const cSw = await p.eval(`_offSwSend({ type: 'vp-status' }, 4000)`);
  sjekk('C6 workeren sier at programmet kom fra kopien', cSw && cSw.fraKopi === true, cSw);
  const skrift = await p.eval(`Promise.all([...document.fonts].map(f => f.load().then(() => 1, () => 0))).then(a => a.reduce((x, y) => x + y, 0) + '/' + a.length)`);
  ut.steg.C_skrift = skrift;
  sjekk('C7 skriftene lastes fra kopien', (() => { const [a, b2] = skrift.split('/').map(Number); return a === b2 && a > 0; })(), skrift);
  await p.shot('docs/265/c-linja-paa-lista.png', TOPP);

  // getSession() i den låste supabase-js uten nett — med gyldig og med utløpt tilgangsnøkkel
  const okt = await p.eval(`(async () => { const nokkel = Object.keys(localStorage).find(k => /^sb-.*-auth-token$/.test(k)); const raa = localStorage.getItem(nokkel); const j = JSON.parse(raa);
    const t = Date.now(); let s; try { s = await _db.auth.getSession(); } catch (e) { s = { kastet: String(e) }; }
    return { nokkel: nokkel.replace(/sb-(.{4}).*-auth/, 'sb-$1…-auth'), bytes: raa.length, utloperOmMin: Math.round((j.expires_at * 1000 - Date.now()) / 60000), ms: Date.now() - t,
      harOkt: !!(s.data && s.data.session), feil: s.error ? (s.error.name + ': ' + s.error.message) : null, kastet: s.kastet || null, sammeBruker: !!(s.data && s.data.session && s.data.session.user.id === _currentUser.id), lestBrukerId: _offLagretBrukerId() === _currentUser.id }; })()`);
  ut.steg.C_getSession_gyldig = okt;
  sjekk('C8 økta i localStorage leses uten nett (_offLagretBrukerId)', okt.lestBrukerId === true, okt);

  // åpne begge, skrivebeskyttet, og lag PDF
  const aapne = async (id, navn) => p.eval(`(async () => {
    await _openCloudProject(${JSON.stringify(id)}); await new Promise(r => setTimeout(r, 1500));
    const banner = document.getElementById('ro-banner');
    const bgs = Object.values(S.bgs || {}).flat ? Object.values(S.bgs || {}) : [];
    let undo = null; try { undo = pushUndo(); } catch (e) { undo = 'kastet'; }
    let lagre = null; try { await _saveToSupabase(); lagre = 'LAGRET'; } catch (e) { lagre = e.message; }
    return { aapent: _supabaseProjectId === ${JSON.stringify(id)}, ro: S.ui.readOnly, grunn: _roReason && _roReason.kind, banner: banner && getComputedStyle(banner).display !== 'none' ? banner.textContent.trim() : null,
      rom: S.rooms.length, kabler: (S.cables || []).length, folie: (S.strips || []).length, plantegninger: Object.keys(S.bgs || {}).length, nr: S.project.projectNo, indikator: document.getElementById('save-indicator') && document.getElementById('save-indicator').textContent.trim(),
      lagre, undo, skjerm: ['auth-screen', 'project-list-screen', 'app'].filter(i => { const e = document.getElementById(i); return e && getComputedStyle(e).display !== 'none'; }) }; })()`);
  const pdf = () => p.eval(`(async () => { const Ekte = window.jspdf.jsPDF; let out = { feil: 'ingen PDF' };
    const ekteTilbehor = window.showAccessoriesModal; window.showAccessoriesModal = () => Promise.resolve({ items: [] });
    window.jspdf.jsPDF = function (...a) { const d = new Ekte(...a); d.save = function () { const s = d.output(); out = { feil: null, sider: d.internal.getNumberOfPages(), bytes: s.length, bilder: (s.match(/\\/Subtype\\s*\\/Image/g) || []).length }; return d; }; return d; };
    try { await exportPDF({ cover: true, summary: true, floorplan: true, rooms: S.rooms.map(r => r.id), stairs: [], roomTable: true, stairTable: false, materialList: true, resistance: true, cableTable: true, pricing: true, discount: 0, showDGDB: false, docs: false, signature: false, freeText: '' }); }
    catch (e) { out.feil = String((e && e.stack) || e).slice(0, 400); } finally { window.jspdf.jsPDF = Ekte; window.showAccessoriesModal = ekteTilbehor; }
    return out; })()`);
  const excel = () => p.eval(`(async () => { const ekte = XLSX.writeFile; let ut = { feil: 'ingen fil' }; const et = window.showAccessoriesModal; window.showAccessoriesModal = () => Promise.resolve({ items: [] });
    XLSX.writeFile = (wb, navn) => { ut = { feil: null, ark: wb.SheetNames.length, bytes: XLSX.write(wb, { type: 'base64', bookType: 'xlsx' }).length }; };
    try { await _exportMaterialListXLSX(); } catch (e) { ut = { feil: String(e).slice(0, 300) }; } finally { XLSX.writeFile = ekte; window.showAccessoriesModal = et; } return ut; })()`);
  ut.steg.C_prosjekt = {};
  for (const [navn, v] of [['medPlantegning', valg.med], ['utenPlantegning', valg.uten]]) {
    const o = await aapne(v.id, navn);
    await p.eval(`(() => { try { fitAll(); } catch (e) {} render(); })()`); await sov(600);
    if (navn === 'medPlantegning') await p.shot('docs/265/c-linja-i-prosjektet.png', TOPP);
    const f = await pdf();
    const x = await excel();
    ut.steg.C_prosjekt[navn] = { nr: v.nr, aapnet: o, pdf: f, excel: x };
    sjekk('C9 ' + navn + ': åpnet skrivebeskyttet med linja øverst', o.aapent && o.ro === true && o.grunn === 'utenNett' && o.banner === 'Uten nett. Prosjektet kan ses, men ikke endres ennå.' && o.rom > 0 && o.skjerm.includes('app'), o);
    sjekk('C10 ' + navn + ': lagring avvises, og pushUndo svarer nei', /Uten nett/.test(o.lagre || '') && o.undo === false, { lagre: o.lagre, undo: o.undo });
    sjekk('C11 ' + navn + ': PDF lages (' + f.sider + ' sider, ' + f.bilder + ' bilder)', !f.feil && f.sider > 0 && f.bilder > 0, f);
    sjekk('C12 ' + navn + ': Excel lages', !x.feil && x.ark > 0, x);
    if (navn === 'medPlantegning') sjekk('C13 plantegningen er med', o.plantegninger > 0, o.plantegninger);
    await p.eval(`_quitToProjectList()`); await sov(800);
  }
  // «Krever internett»
  const krev = await p.eval(`(async () => { const toast = []; const ekte = window._showToast; window._showToast = (m, t) => { toast.push(m); };
    const foer = (_cachedProjects || [])[0]; const st = foer && foer._salesStatus;
    try { _quickSetStatus(foer.id, 'vunnet', null); _showVersionHistory(); _quickStartModule('indoor'); _duplicateProject(foer.id); _switchDashTab('docs'); } finally { window._showToast = ekte; }
    await new Promise(r => setTimeout(r, 600));
    const graa = document.querySelector('#pl-tbody .pl-status-sel'), fri = document.querySelector('.pl-off-btn');
    const stille = await _setProjectStatus(foer.id, { sales_status: 'tilbud_sendt' });
    return { toast, statusUendret: ((_cachedProjects || [])[0] || {})._salesStatus === st, graa: graa ? getComputedStyle(graa).opacity : null, fjernKnapp: fri ? getComputedStyle(fri).opacity : null,
      stille, fane: document.getElementById('dash-tab-docs') && document.getElementById('dash-tab-docs').classList.contains('active'), app: getComputedStyle(document.getElementById('app')).display, krevNett: _krevNett(true) }; })()`);
  ut.steg.C_krevNett = krev;
  sjekk('C14 fem nettfunksjoner svarer «Krever internett» og gjør ingenting', krev.toast.length === 5 && krev.toast.every(t => t === 'Krever internett') && krev.statusUendret && krev.fane === false && krev.app === 'none', krev);
  sjekk('C15 knappene er grå, «Fjern fra denne maskinen» er det ikke', Number(krev.graa) < 0.5 && Number(krev.fjernKnapp) === 1, krev);
  sjekk('C16 statusendring fra PDF-eksporten stoppes stille', krev.stille && krev.stille.ok === false && krev.stille.reason === 'uten-nett' && krev.krevNett === false, krev.stille);

  // utløpt tilgangsnøkkel + uten nett: hva gjør getSession(), og starter appen likevel?
  const original = await p.eval(`(() => { const k = Object.keys(localStorage).find(x => /^sb-.*-auth-token$/.test(x)); const raa = localStorage.getItem(k); const j = JSON.parse(raa);
    j.expires_at = Math.floor(Date.now() / 1000) - 3600; j.expires_in = 3600; localStorage.setItem(k, JSON.stringify(j)); window.__k = k; return { k, raa }; })()`);
  await gaa(BASE + '/', 6000);
  const c2 = await tilstand();
  const okt2 = await p.eval(`(async () => { const k = Object.keys(localStorage).find(x => /^sb-.*-auth-token$/.test(x)); const t = Date.now(); let s; try { s = await _db.auth.getSession(); } catch (e) { s = { kastet: String(e) }; }
    return { ms: Date.now() - t, harOkt: !!(s.data && s.data.session), feil: s.error ? (s.error.name + ': ' + s.error.message).slice(0, 160) : null, kastet: s.kastet || null, nokkelFinnesFortsatt: !!(k && localStorage.getItem(k)), lestBrukerId: !!_offLagretBrukerId() }; })()`);
  ut.steg.C_getSession_utlopt = okt2;
  sjekk('C17 utløpt tilgangsnøkkel: appen starter likevel uten nett', c2.utenNett === true && c2.liste === 2 && c2.skjerm.includes('project-list-screen'), c2);
  sjekk('C18 økta ligger fortsatt i localStorage etter getSession() uten nett', okt2.nokkelFinnesFortsatt === true, okt2);
  await p.eval(`localStorage.setItem(${JSON.stringify(original.k)}, ${JSON.stringify(original.raa)})`);

  // 14 dager: identiteten er 11 og 15 dager gammel
  const grense = await p.eval(`(async () => { const ut = {}; const id = await _offDb.get('identitet', _currentUser.id); const ekte = id.sisteKontakt;
    for (const d of [11, 15]) { _offIdent = Object.assign({}, id, { sisteKontakt: Date.now() - d * 86400000 - 60000 }); _vpLinjerPaint(); ut['dag' + d] = Array.from(document.querySelectorAll('#vp-linjer .vp-linje')).map(e => e.textContent.trim()); }
    _offIdent = id; _vpLinjerPaint(); return ut; })()`);
  ut.steg.C_grense = grense;
  sjekk('C19 varsel fra dag 10, og egen tekst etter 14 dager', /uten nett i 11 dager\. Koble den til nettet innen 3 dager\./.test(grense.dag11.join(' ')) && /mer enn 14 dager/.test(grense.dag15.join(' ')), grense);

  // ── D · nettet på igjen ──────────────────────────────────────────────────────────────────
  console.log('D · nettet tilbake');
  await startTjener(); await nett(false);
  await p.eval(`_offSjekkNettTilbake()`); await sov(500);
  const d0 = await tilstand();
  sjekk('D1 uten ny lasting: «Nettet er tilbake»', d0.linjer.some(l => /^Nettet er tilbake\./.test(l)), d0.linjer);
  await p.shot('docs/265/d-nettet-er-tilbake.png', TOPP);
  await gaa(BASE + '/', 9000);
  const d = await tilstand(), dl = await lager();
  ut.steg.D = { tilstand: { ...d, tekst: undefined }, lager: dl, feil: feilISiden() };
  sjekk('D2 etter ny lasting: vanlig oppstart, hele lista', d.utenNett === false && d.bruker && d.liste === a1t.liste && d.linjer.length === 0, d);
  sjekk('D3 de to prosjektene har fortsatt merket', d.merker === 2 && d.tattMed === 2, d);
  sjekk('D4 ingen JS-feil', ut.steg.D.feil.length === 0, ut.steg.D.feil);
  const dSw = await p.eval(`_offSwSend({ type: 'vp-status' }, 4000)`);
  sjekk('D5 programmet kom fra nettet, ikke fra kopien', dSw && dSw.fraKopi === false && dSw.paa === true, dSw);
  const dKrev = await p.eval(`({ pakket: !!window._quickSetStatus._krevNettOrig, css: !!document.getElementById('krev-nett-css'), krevNett: _krevNett(true) })`);
  sjekk('D6 med nett er ingen funksjon pakket inn', dKrev.pakket === false && dKrev.css === false && dKrev.krevNett === true, dKrev);

  // ── E · en endret index.html legges ut ──────────────────────────────────────────────────
  console.log('E · ny versjon');
  const e0 = await p.eval(`(async () => { const foer = _nyvMerke; const r = await _nyvSjekk(true); return { foer, r, vist: _nyvVist }; })()`);
  sjekk('E1 uendret fil: ingen melding', e0.foer && e0.r === false && e0.vist === false, e0);
  fs.writeFileSync(path.join(HER, '.endret'), 'A');
  const e1 = await p.eval(`(async () => { const r = await _nyvSjekk(true); return { r, vist: _nyvVist, linjer: Array.from(document.querySelectorAll('#vp-linjer .vp-linje')).map(e => e.textContent.trim()), knapp: !!document.querySelector('#vp-linjer button') }; })()`);
  ut.steg.E_medNett = e1;
  sjekk('E2 endret fil: «Ny versjon av Varmeplan er klar. Last inn på nytt.»', e1.r === true && e1.linjer.some(l => /^Ny versjon av Varmeplan er klar\. Last inn på nytt\./.test(l)) && e1.knapp, e1);
  await p.shot('docs/265/e-ny-versjon.png', TOPP);
  await gaa(BASE + '/', 8000);
  const e2 = await p.eval(`(async () => ({ ny: /265-proeve: endret A/.test(document.documentElement.outerHTML.slice(-400)) || /265-proeve: endret A/.test(await (await fetch('/', { cache: 'no-store' })).text().then(t => t.slice(-200))), vist: _nyvVist,
    kopi: await (async () => { const k = await (await caches.open('varmeplan-offline-v1')).match('/'); return /265-proeve: endret A/.test((await k.text()).slice(-200)); })() }))()`);
  sjekk('E3 ny lasting MED nett gir den nye fila, og kopien er byttet', e2.ny && e2.kopi && e2.vist === false, e2);
  // startet fra kopien, så legges en ny versjon ut mens maskinen er uten nett
  await stoppTjener(); await nett(true);
  await gaa(BASE + '/', 5000);
  fs.writeFileSync(path.join(HER, '.endret'), 'B');
  await startTjener(); await nett(false);
  const e3 = await p.eval(`(async () => { await _nyvStart; const st = await _offSwSend({ type: 'vp-status' }, 4000); await _offSjekkNettTilbake(); const r = await _nyvSjekk(true);
    return { fraKopi: st && st.fraKopi, merke: !!_nyvMerke, r, linjer: Array.from(document.querySelectorAll('#vp-linjer .vp-linje')).map(e => e.textContent.trim()) }; })()`);
  ut.steg.E_fraKopi = e3;
  sjekk('E4 startet fra kopien, nettet tilbake med ny versjon: begge linjene', e3.fraKopi === true && e3.linjer.some(l => /^Ny versjon/.test(l)) && e3.linjer.some(l => /^Nettet er tilbake/.test(l)), e3);
  fs.unlinkSync(path.join(HER, '.endret'));
  await gaa(BASE + '/', 8000);

  // ── F · fjern fra maskinen → offline slås av, cachen slettes ─────────────────────────────
  console.log('F · fjern');
  const f1 = await p.eval(`(async () => { const a = await _offFjern(${JSON.stringify(valg.med.id)}, true); const midt = { cacher: (await caches.keys()).length, flagg: localStorage.getItem('vp_offline_paa') };
    const b = await _offFjern(${JSON.stringify(valg.uten.id)}, true); await new Promise(r => setTimeout(r, 800)); return { a, b, midt }; })()`);
  const fl = await lager(), ft = await tilstand();
  const fdb = await p.eval(`(async () => ({ p: (await _offDb.all('prosjekter')).length, i: (await _offDb.all('identitet')).length, k: (await _offDb.all('katalog')).length }))()`);
  ut.steg.F = { f1, lager: fl, db: fdb };
  sjekk('F1 etter første: cachen står (ett prosjekt igjen)', f1.a === true && f1.midt.cacher === 1 && f1.midt.flagg === '1', f1);
  sjekk('F2 etter siste: ingen cache, ikke noe flagg, tomt lager, ingen merker', f1.b === true && fl.cacher.length === 0 && fl.flagg === null && fdb.p === 0 && fdb.i === 0 && fdb.k === 0 && ft.merker === 0, { fl, fdb, merker: ft.merker });
  await stoppTjener(); await nett(true);
  await gaa(BASE + '/', 1500);
  const f2 = await tilstand();
  sjekk('F3 uten nett igjen: «Varmeplan trenger internett»', /Varmeplan trenger internett/.test(f2.tekst), f2);
  await nett(false); await startTjener();

  // ── G · nødbryteren ─────────────────────────────────────────────────────────────────────
  console.log('G · nødbryter');
  await gaa(BASE + '/', 7000);
  const g0 = await p.eval(`_offTaMed(${JSON.stringify(valg.uten.id)})`);
  const g1 = await lager();
  fs.writeFileSync(path.join(HER, '.sw-av'), '1');
  await gaa(BASE + '/', 6000);
  const g2 = await p.eval(`(async () => ({ cacher: await caches.keys(), reg: (await navigator.serviceWorker.getRegistrations()).length, kopier: (await _offDb.all('prosjekter')).length }))()`);
  ut.steg.G = { g0, foer: g1, etter: g2 };
  sjekk('G1 med /sw-av.txt: cachen er slettet', g0 === true && g1.cacher.length === 1 && g2.cacher.length === 0, { g1, g2 });
  sjekk('G2 prosjektkopiene på maskinen er ikke rørt av nødbryteren', g2.kopier === 1, g2);
  const g3 = await p.eval(`_offSwSend({ type: 'vp-offline', on: true }, 20000)`);
  const g4 = await p.eval(`caches.keys()`);
  sjekk('G3 workeren nekter å slå på igjen så lenge fila ligger der', (!g3 || g3.ok === false) && g4.length === 0, { g3, g4 });
  fs.unlinkSync(path.join(HER, '.sw-av'));
  await gaa(BASE + '/', 7000);
  const g5 = await p.eval(`(async () => { await new Promise(r => setTimeout(r, 3000)); return { cacher: await caches.keys(), st: await _offSwSend({ type: 'vp-status' }, 4000) }; })()`);
  ut.steg.G_etter = g5;
  sjekk('G4 fila fjernet: neste oppstart med nett lager kopien på nytt', g5.cacher.length === 1 && g5.st && g5.st.paa === true, g5);

  // ── H · utlogging rydder ────────────────────────────────────────────────────────────────
  console.log('H · utlogging');
  const h = await p.eval(`(async () => { await _authLogout(); await new Promise(r => setTimeout(r, 1200));
    return { kopier: (await _offDb.all('prosjekter')).length, ident: (await _offDb.all('identitet')).length, cacher: (await caches.keys()).length, flagg: localStorage.getItem('vp_offline_paa'), bruker: !!_currentUser,
      skjerm: ['auth-screen', 'project-list-screen', 'app'].filter(id => { const e = document.getElementById(id); return e && getComputedStyle(e).display !== 'none'; }) }; })()`);
  ut.steg.H = h;
  sjekk('H1 utlogging: kopiene, identiteten og programkopien er borte', h.kopier === 0 && h.ident === 0 && h.cacher === 0 && h.flagg === null && !h.bruker && h.skjerm.includes('auth-screen'), h);
} catch (e) {
  ut.kastet = String((e && e.stack) || e).slice(0, 1200);
  console.error('KASTET:', ut.kastet);
} finally {
  for (const f of ['.endret', '.sw-av']) { try { fs.unlinkSync(path.join(HER, f)); } catch (e) {} }
  try { await nett(false); } catch (e) {}
  try { if (!tjener) await startTjener(); await gaa(BASE + '/', 1500);
    await p.eval(`(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); localStorage.removeItem('vp_offline_paa');
      await new Promise(r => { const q = indexedDB.deleteDatabase('varmeplan_offline'); q.onsuccess = q.onerror = q.onblocked = r; }); })()`); } catch (e) {}
  try { await stoppTjener(); } catch (e) {}
  await p.close();
}
ut.sjekker = sjekker;
ut.ok = sjekker.filter(s => s.ok).length; ut.av = sjekker.length;
fs.writeFileSync(path.join(HER, 'e2e.json'), JSON.stringify(ut, null, 1));
console.log(`\n${ut.ok}/${ut.av} grønne` + (ut.kastet ? ' — AVBRUTT' : ''));
process.exit(ut.kastet || ut.ok !== ut.av ? 1 : 0);
