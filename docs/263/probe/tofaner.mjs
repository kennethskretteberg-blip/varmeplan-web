// 263: målingen fra 060 gjentatt med TO EKTE FANER. Fanene deler én liksom-database
// (localStorage), siden SQL-fila ikke er kjørt mot den ekte. Klientkoden er den ekte:
// _openCloudProject, _saveToSupabase, låsen (060) og meldingen.
//   node docs/263/probe/tofaner.mjs        → docs/263/probe/tofaner.json
import fs from 'node:fs';
import { openPage, sov } from '../../198/probe/cdp.mjs';

const oppsett = (uid, navn, valg) => `(async () => {
  const KEY = '__263_liksom_db';
  const store = { get: () => JSON.parse(localStorage.getItem(KEY) || '{"rows":{},"versions":[],"seq":0,"skrevet":0}'),
                  set: s => localStorage.setItem(KEY, JSON.stringify(s)) };
  const srv = _dataRevFakeServer263(store);
  srv.uid = ${JSON.stringify(uid)}; srv.navn = ${JSON.stringify(navn)};
  srv.hasLock = ${!!valg.hasLock}; srv.hasRev = ${valg.hasRev !== false};
  window.__srv = srv; _db = srv.db;
  _currentUser = { id: srv.uid, email: srv.uid + '@test.no' }; _currentProfile = { full_name: srv.navn };
  _userOrg = { id: 'org-1', name: 'Testbedrift' };
  _lockDisabled = false; _dataRevDisabled = false; _dataRevLogged = false;
  const lok = new Map(); window.__lok = lok;
  _idb.set = async (k, v) => { lok.set(k, v); }; _idb.get = async k => lok.get(k) || null;
  _idb.delete = async k => { lok.delete(k); }; _idb.keys = async () => [...lok.keys()];
  window.__toast = []; window._showToast = (m, t) => { window.__toast.push(m); };
  window.alert = m => { window.__toast.push('ALERT: ' + m); };
  window.__lagre = async () => { try { await _saveToSupabase(); return 'LAGRET'; } catch (e) { return 'KASTET: ' + e.message; } };
  window.__status = () => ({
    skrivebeskyttet: !!S.ui.readOnly, grunn: _roReason ? _roReason.kind : null, revisjon: _dataRevBase,
    banner: (document.getElementById('ro-banner') && document.getElementById('ro-banner').style.display !== 'none') ? document.getElementById('ro-banner').textContent : null,
    melding: document.getElementById('lock-overlay') ? document.getElementById('lock-overlay').textContent : null,
    navn: S.project.name, beskrivelse: S.project.description,
  });
  return true;
})()`;
const db = `(() => { const s = JSON.parse(localStorage.getItem('__263_liksom_db')); const r = s.rows['R-test'];
  return { navn: r.data.project.name, beskrivelse: r.data.project.description, data_rev: r.data_rev === undefined ? '(finnes ikke)' : r.data_rev,
           lagret_av: r.data_saved_by_name || null, laast_av: r.locked_by_name || null,
           historikk: s.versions.map(v => ({ type: v.version_type, etikett: v.label, navn: v.data.project.name, beskrivelse: v.data.project.description })) }; })()`;
const nullstill = `(() => { localStorage.removeItem('__263_liksom_db'); return true; })()`;
const saa = `(async () => { _resetProjectState(); S.project.name = 'R-test'; S.project.description = 'Uendret';
  __srv.put({ id: 'R-test', name: 'R-test', data: JSON.parse(JSON.stringify(_buildSaveData())) }); return true; })()`;
const aapne = `(async () => { await _openCloudProject('R-test'); return __status(); })()`;
// Åpner, og trykker «Ta over (her)» hvis «Prosjektet er opptatt» kommer opp.
const aapneTaOver = `(async () => {
  const pr = _openCloudProject('R-test');
  for (let i = 0; i < 80; i++) { await new Promise(r => setTimeout(r, 25));
    const b = document.querySelector('#lock-overlay .lock-btn[data-id="force"]'); if (b) { b.click(); break; } }
  await pr; return __status(); })()`;
const sovLaas = `(() => { const s = JSON.parse(localStorage.getItem('__263_liksom_db'));
  s.rows['R-test'].lock_seen_at = new Date(Date.now() - 4 * 60 * 1000).toISOString();
  localStorage.setItem('__263_liksom_db', JSON.stringify(s)); return true; })()`;

async function scenario(tittel, brukerA, brukerB, valg, steg) {
  const A = await openPage('http://localhost:4000/');
  const B = await openPage('http://localhost:4000/');
  const logg = [];
  try {
    await A.eval(nullstill);
    await A.eval(oppsett(brukerA[0], brukerA[1], valg)); await B.eval(oppsett(brukerB[0], brukerB[1], valg));
    await A.eval(saa);
    await steg({ A, B, logg, n: async (hva, verdi) => logg.push({ steg: hva, resultat: await verdi }) });
    logg.push({ steg: 'DATABASEN TIL SLUTT', resultat: await A.eval(db) });
  } catch (e) { logg.push({ steg: 'UNNTAK', resultat: String(e.message).slice(0, 600) }); }
  await A.eval(nullstill).catch(() => {});
  await A.close(); await B.close();
  return { tittel, logg };
}

const ut = [];
const endreA = `(async () => { S.project.name = 'A-ENDRET-AV-VINDU-A'; return await __lagre(); })()`;
const endreB = `(async () => { S.project.description = 'B-ENDRET-AV-VINDU-B'; return await __lagre(); })()`;

// 0. Slik det var (060 STEG 0.1): ingen lås, ingen revisjon. B skriver over A i stillhet.
ut.push(await scenario('0. FØR (kolonnen data_rev finnes ikke, ingen lås): siste skriver vinner', ['u-a', 'Anne A'], ['u-b', 'Berit B'], { hasLock: false, hasRev: false },
  async ({ A, B, n }) => {
    await n('A åpner', A.eval(aapne)); await n('B åpner', B.eval(aapne));
    await n('A endrer navnet og lagrer', A.eval(endreA));
    await n('B endrer beskrivelsen og lagrer (blob bygget før A lagret)', B.eval(endreB));
  }));

// 1. Samme måling med 263: B stoppes.
ut.push(await scenario('1. 263, ingen lås (som målingen i 060): B stoppes', ['u-a', 'Anne A'], ['u-b', 'Berit B'], { hasLock: false },
  async ({ A, B, n }) => {
    await n('A åpner', A.eval(aapne)); await n('B åpner', B.eval(aapne));
    await n('A endrer navnet og lagrer', A.eval(endreA));
    await n('B endrer beskrivelsen og lagrer', B.eval(endreB));
    await n('B etter stoppen', B.eval(`__status()`));
    await n('databasen nå', A.eval(db));
    await n('B trykker «Last inn den nyeste versjonen»', B.eval(`(async () => { document.querySelector('#lock-overlay .lock-btn[data-id="nyeste"]').click();
      for (let i = 0; i < 120 && S.ui.readOnly; i++) await new Promise(r => setTimeout(r, 25)); return __status(); })()`));
    await n('B endrer beskrivelsen på nytt og lagrer', B.eval(endreB));
    await n('A (som nå er den som er bak) lagrer', A.eval(`(async () => { S.project.name = 'A-IGJEN'; return await __lagre(); })()`));
    await n('A etter stoppen', A.eval(`__status()`));
  }));

// 2. Med lås, to brukere. Våken lås: 060 avgjør (PROJECT_LOCKED). Sovende lås: 263 avgjør.
ut.push(await scenario('2. 263 + lås, to brukere: våken lås → PROJECT_LOCKED, sovende lås → stoppet av revisjonen', ['u-a', 'Anne A'], ['u-b', 'Berit B'], { hasLock: true },
  async ({ A, B, n }) => {
    await n('A åpner (tar låsen)', A.eval(aapne));
    await n('A blir stående uten aktivitet: låsen sover (lock_seen_at 4 min gammel)', A.eval(sovLaas));
    await n('B åpner (låsen sover → B får den)', B.eval(aapneTaOver));
    await n('A våkner og lagrer mens B sin lås er VÅKEN (B har ikke lagret ennå)', A.eval(`(async () => { S.project.name = 'A-ENDRET-AV-VINDU-A'; try { await _saveToSupabase(); return 'LAGRET'; } catch (e) { return 'KASTET: ' + e.message + (_lockIsLockedError(e) ? '  [kjent igjen som PROJECT_LOCKED, som i 060]' : ''); } })()`));
    await n('A etter avvisningen (autosaven ville vist «… har tatt over prosjektet»)', A.eval(`__status()`));
    await n('databasen nå', A.eval(db));
    await n('B endrer beskrivelsen og lagrer', B.eval(endreB));
    await n('B blir også stående: B sin lås sover', B.eval(sovLaas));
    await n('A lagrer mens B sin lås SOVER (låsen glipper)', A.eval(endreA));
    await n('A etter stoppen', A.eval(`__status()`));
  }));

// 3. Samme bruker i to vinduer: låsetriggeren slipper samme bruker gjennom (060 regel 6).
ut.push(await scenario('3. 263 + lås, samme bruker i to vinduer («Ta over her»)', ['u-a', 'Anne A'], ['u-a', 'Anne A'], { hasLock: true },
  async ({ A, B, n }) => {
    await n('A åpner (tar låsen)', A.eval(aapne));
    await n('B åpner og trykker «Ta over her»', B.eval(aapneTaOver));
    await n('B endrer beskrivelsen og lagrer', B.eval(endreB));
    await n('A lagrer før hjerteslaget har oppdaget at låsen er tatt', A.eval(endreA));
    await n('A etter stoppen', A.eval(`__status()`));
  }));

fs.writeFileSync('docs/263/probe/tofaner.json', JSON.stringify(ut, null, 1));
for (const s of ut) { console.log('\n== ' + s.tittel); for (const l of s.logg) console.log('  ' + l.steg + '\n      ' + JSON.stringify(l.resultat)); }
await sov(100);
process.exit(0);
