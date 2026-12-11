// 276: verktoylinja i et tomt prosjekt – hva ligger overst, og star indikatoren der?
import { openPage, sov } from '../../198/probe/cdp.mjs';
const BASE = process.argv[2];
const p = await openPage(null);
await p.goto(BASE + '/?dev');
await sov(9000);
const r = await p.eval(`(() => {
  window._offFlagg = () => true; window._offSynk = async () => null; window._offAlleRunde = async () => null;
  _offTattMed = new Map();
  _offMerk({ id: 'z2', userId: _currentUser.id, baseRev: 3, usynket: true, konflikt: { annen: 'Fredrik' }, rad: {}, data: { project: {} } });
  document.getElementById('project-list-screen').style.display = 'none'; document.getElementById('app').style.display = 'flex';
  _vpLinjerPaint(); _updateAuthUserBar(); _offIndPaint();
  const tb = document.getElementById('topbar'), b = tb && tb.getBoundingClientRect();
  const ind = document.querySelector('#topbar-avatar-wrap .off-ind'), ib = ind && ind.getBoundingClientRect();
  const el = document.elementFromPoint(1300, 20);
  const fix = Array.from(document.body.children).filter(e => { const s = getComputedStyle(e); return s.display !== 'none' && (s.position === 'fixed' || s.position === 'absolute') && e.getBoundingClientRect().height > 300; }).map(e => e.id + '.' + e.className + ' z' + getComputedStyle(e).zIndex);
  return { topbar: b && [b.left, b.top, b.width, b.height], tbDisp: tb && getComputedStyle(tb).display, ind: ib && [ib.left, ib.top, ib.width, ib.height], indSlag: ind && ind.dataset.offInd, vedPunkt: el && (el.id + '.' + el.className), fix, wrap: !!document.getElementById('topbar-avatar-wrap') };
})()`);
console.log(JSON.stringify(r, null, 1));
await sov(400);
await p.shot('docs/276/probe/topp.png', { x: 0, y: 0, width: 1400, height: 300 });
await p.close();
