// 267: finner hvor en test blir stående. Starter testen uten å vente, og leser tilstanden etterpå.
//   node docs/267/probe/heng.mjs <adresse> <test> [sekunder]
import { openPage, sov } from '../../198/probe/cdp.mjs';
const url = process.argv[2], t = process.argv[3], sek = Number(process.argv[4] || 15);
const p = await openPage(null);
await p.goto(url);
await sov(6000);
await p.eval(`(() => { window.__ferdig = null; window.__feil = null; ${t}().then(r => { window.__ferdig = r; }, e => { window.__feil = String(e && e.stack || e); }); return 1; })()`);
await sov(sek * 1000);
const ut = await p.eval(`(() => ({
  ferdig: window.__ferdig ? { ok: window.__ferdig.ok, n: window.__ferdig.results.length, rode: window.__ferdig.results.filter(x => !x.ok) } : null,
  feil: window.__feil,
  kfOv: document.getElementById('kf-ov') ? document.getElementById('kf-ov').getAttribute('data-kf') + ': ' + document.getElementById('kf-ov').textContent.slice(0, 200) : null,
  laasOv: document.getElementById('lock-overlay') ? document.getElementById('lock-overlay').textContent.slice(0, 200) : null,
  velger: _kfVelger, pid: _supabaseProjectId, ro: S.ui.readOnly, grunn: _roReason, utenNett: _offUtenNett, synkP: !!_offSynkP, autolagrer: _autoSaveInProgress,
  tatt: [..._offTattMed.entries()].map(([k, m]) => k + ':' + (m.usynket ? 'u' : '') + (m.konflikt ? 'k' : '')),
}))()`);
console.log(JSON.stringify(ut, null, 1).slice(0, 12000));
await p.close();
