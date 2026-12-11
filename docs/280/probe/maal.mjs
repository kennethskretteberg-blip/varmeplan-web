// 280: måler prosjektlista (innlogget via ?dev, bare lesing). Lagringen av kolonnebredder er byttet ut i fanen.
//   node -e ' import("./docs/280/probe/maal.mjs") ' x <adresse> <bredde> <fane|app> [ekstra spørring]
import { openPage, sov } from '../../198/probe/cdp.mjs';
const BASE = process.argv[2], W = +process.argv[3] || 1920, MODUS = process.argv[4] || 'fane', Q = process.argv[5] || '';
const p = await openPage(null);
await p.send('Emulation.setDeviceMetricsOverride', { width: W, height: 1100, deviceScaleFactor: 1, mobile: false });
await p.goto(BASE + '/?dev' + Q);
// Headless Chrome kan ikke settes i display-mode standalone over CDP (målt: setEmulatedMedia tar imot, men
// matchMedia svarer false). «app» = klassen vp-ios-app, som har NØYAKTIG samme regel som @media-blokken.
if (MODUS === 'app') await p.eval(`document.documentElement.classList.add('vp-ios-app')`);
await sov(9000);
const ut = await p.eval(`(() => {
  const b = e => e ? Math.round(e.getBoundingClientRect().width * 10) / 10 : null;
  const q = s => document.querySelector(s);
  try { window._writeProfileRow = async () => null; window._plColLsSkriv = () => {}; _plColW = null; _plColApply(); } catch (e) {}
  const t = q('#pl-table'), wrap = t && t.closest('.pl-table-wrap'), scr = q('#project-list-screen');
  const th = {};
  if (t) for (const h of t.querySelectorAll('thead th')) th[h.getAttribute('data-col') || h.className.replace('pl-th ', '')] = b(h);
  return {
    bruker: typeof _currentUser !== 'undefined' && !!_currentUser, rader: document.querySelectorAll('#pl-tbody tr.pl-tr').length,
    standalone: typeof _pwaStandalone === 'function' && _pwaStandalone(), vindu: innerWidth,
    dashMaxW: scr ? getComputedStyle(scr).getPropertyValue('--dash-max-w').trim() : null,
    dash: b(q('.dash')), tabell: b(t), wrap: wrap ? [wrap.clientWidth, wrap.scrollWidth] : null,
    sideRull: scr ? [scr.clientWidth, scr.scrollWidth] : null,
    th, respTekst: (q('#pl-table th[data-col="resp"]') || {}).textContent, respTitle: (q('#pl-table th[data-col="resp"]') || {}).title,
    topp: { stats: b(q('.dash-stats-wrap')), intent: b(q('.dash-intent')), tools: b(q('.dash-tools')), tabs: b(q('.dash-tabs')), filters: b(q('.dash-filters')), create: b(q('.dash-create-row')), modules: b(q('.dash-modules')) },
  };
})()`);
console.log(JSON.stringify(ut, null, 1));
await p.close();
process.exit(0);
