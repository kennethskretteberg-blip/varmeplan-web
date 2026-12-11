// 276: skjermbilder før/etter av prosjektlista (lys og mørk, med og uten nett), og av indikatoren i de fire
// tilstandene. Ekte innlogging (dev) og ekte prosjektliste — bare LESING. Tilstandene (hva som ligger på
// maskinen, usendt, to versjoner, uten nett) er lagt inn i minnet for bildet; ingenting skrives noe sted.
//   node -e ' import("./docs/276/probe/bilder.mjs") ' x <adresse> <foer|etter>
import { openPage, sov } from '../../198/probe/cdp.mjs';
const BASE = process.argv[2], PRE = process.argv[3] || 'etter', UT = 'docs/276/';
const p = await openPage(null);
await p.send('Network.enable');
await p.goto(BASE + '/?dev');
await sov(9000);
const skriv = () => p.events.filter(e => e.method === 'Network.requestWillBeSent' && /\/rest\/v1\//.test(e.params.request.url) && !['GET', 'HEAD', 'OPTIONS'].includes(e.params.request.method)
  && !/\/rpc\//.test(e.params.request.url)).map(e => e.params.request.method + ' ' + e.params.request.url.split('/rest/v1/')[1].slice(0, 50));
const inn = await p.eval(`({ bruker: !!_currentUser, rader: document.querySelectorAll('#pl-tbody tr.pl-tr').length })`);
console.log('innlogget:', JSON.stringify(inn));
if (!inn.bruker || inn.rader < 8) { console.log('ikke innlogget eller for få rader — stopper'); await p.close(); process.exit(1); }
// Felles oppsett: ingen synk, ingen henting, og de seks første radene i lista får hver sin tilstand.
await p.eval(`(async () => {
  window._offSynk = async () => null; window._offSynkSnart = () => {}; window._offAlleRunde = async () => null; window._offKontaktNaa = async () => false;
  window._offFlagg = () => true;
  window.T = { ids: Array.from(document.querySelectorAll('#pl-tbody .pl-row-check')).slice(0, 8).map(e => e.dataset.pid) };
  const naa = Date.now();
  const kopi = (id, o) => _offMerk(Object.assign({ id, userId: _currentUser.id, baseRev: 3, tattMed: naa - 3 * 86400000, sistSynket: naa - 3600000, usynket: false, rad: { id }, data: { project: {} } }, o || {}));
  T.stille = () => { _offTattMed = new Map(); for (const id of T.ids) kopi(id, { auto: true }); };
  T.blandet = () => { _offTattMed = new Map();
    kopi(T.ids[0]); kopi(T.ids[1], { synketKl: naa - 20 * 60000 });
    kopi(T.ids[2], { usynket: true, lagreId: 'x', lokaltLagret: naa - 40 * 60000, usynketSiden: naa - 40 * 60000 });
    kopi(T.ids[3], { usynket: true, lagreId: 'y', lokaltLagret: naa - 90 * 60000, konflikt: { annen: 'Fredrik', tid: naa, histOk: true } });
    kopi(T.ids[5]); kopi(T.ids[6], { auto: true }); };
  // FØR: merket «Tatt med offline av …» fra en kollega på den femte raden.
  if (typeof _omIndekser === 'function') { window._omHent = async () => [{ project_id: T.ids[4], user_id: 'en-annen', user_name: 'Kenneth', taken_at: new Date(naa - 86400000).toISOString(), device_id: 'd', device_name: 'Chrome på Mac' }]; }
  T.tegn = async () => { if (typeof _omIndekser === 'function') _omIndekser(await _omHent()); await _renderProjectList(); _vpLinjerPaint(); _updateAuthUserBar(); };
})()`);
const tema = t => p.eval(`setTheme('${t}')`);
const bilde = async (navn, clip) => { await sov(500); await p.shot(UT + PRE + '-' + navn + '.png', clip || { x: 0, y: 0, width: 1400, height: 900 }); console.log('  ' + PRE + '-' + navn + '.png'); };

// ── Prosjektlista med nett ──
await p.eval(`(async () => { T.blandet(); await T.tegn(); })()`);
for (const t of ['light', 'dark']) { await tema(t); await bilde('liste-' + (t === 'light' ? 'lys' : 'mork') + '-med-nett'); }
if (PRE === 'etter') {
  // Menyen (⋯ / høyreklikk) med «Ta med offline», og indikatoren i de fire tilstandene.
  await tema('light');
  const meny = await p.eval(`(() => { const tr = document.querySelectorAll('#pl-tbody tr.pl-tr')[7]; const b = tr.getBoundingClientRect();
    tr.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: b.left + 420, clientY: b.top + 12 })); const m = document.getElementById('pl-status-menu'); return m ? m.textContent : null; })()`);
  console.log('meny ved høyreklikk:', meny);
  await bilde('meny-hoyreklikk');
  await p.eval(`document.getElementById('pl-status-menu')?.remove()`);
  const tilstander = {
    '1-alt-lagret': `T.stille(); _offAlle = _offAlleNy();`,
    '2-henter': `T.stille(); _offAlle = Object.assign(_offAlleNy(), { gaar: true, ferdig: 120, totalt: 247, hentes: 127 });`,
    '3-uten-nett': `T.blandet(); _offAlle = _offAlleNy(); _offTattMed.get(T.ids[3]).konflikt = null; _offMerk({ id: 'z1', userId: _currentUser.id, baseRev: 3, usynket: true, rad: {}, data: { project: {} } }); _isOffline = true;`,
    '4-trenger-valg': `T.blandet(); _offAlle = _offAlleNy(); _isOffline = false; _offMerk({ id: 'z2', userId: _currentUser.id, baseRev: 3, usynket: true, konflikt: { annen: 'Fredrik' }, rad: {}, data: { project: {} } });`,
  };
  for (const t of ['light', 'dark']) {
    await tema(t);
    for (const [navn, kode] of Object.entries(tilstander)) {
      await p.eval(`(() => { ${kode} _offIndPaint(); })()`);
      await bilde('indikator-' + navn + '-' + (t === 'light' ? 'lys' : 'mork'), { x: 860, y: 0, width: 540, height: 76 });
    }
    await p.eval(`(() => { _isOffline = false; })()`);
  }
  // Verktøylinja i et (tomt) prosjekt: bare ikonet.
  await tema('light');
  await p.eval(`(() => { T.blandet(); _offMerk({ id: 'z2', userId: _currentUser.id, baseRev: 3, usynket: true, konflikt: { annen: 'Fredrik' }, rad: {}, data: { project: {} } }); document.getElementById('project-list-screen').style.display = 'none'; document.getElementById('app').style.display = 'flex'; _vpLinjerPaint(); _updateAuthUserBar(); })()`);
  await bilde('indikator-verktoylinja', { x: 700, y: 0, width: 700, height: 70 });
  await p.eval(`(() => { document.getElementById('project-list-screen').style.display = 'flex'; document.getElementById('app').style.display = 'none'; })()`);
}
// ── Prosjektlista uten nett (startet uten nett: bare det som ligger på maskinen) ──
await p.eval(`(async () => {
  T.blandet(); _offAlle = typeof _offAlleNy === 'function' ? _offAlleNy() : _offAlle; _isOffline = false;
  const mine = (_cachedProjects || []).filter(x => _offTattMed.has(x.id));
  window._offListeRader = async () => mine;
  _offUtenNett = true; _offNettErTilbake = false; _offIdent = { userId: _currentUser.id, sisteKontakt: Date.now() - 3600000 };
  document.body.classList.add('uten-nett'); _krevNettSlaaPaa();
  _projectListDirty = true; await T.tegn();
})()`);
for (const t of ['light', 'dark']) { await tema(t); await bilde('liste-' + (t === 'light' ? 'lys' : 'mork') + '-uten-nett'); }
console.log('skrivinger mot databasen (skal være tom):', JSON.stringify(skriv()));
await p.close();
process.exit(0);
