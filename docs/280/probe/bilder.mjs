// 280: skjermbilder av prosjektlista før/etter. Innlogget via ?dev, ekte liste — bare LESING (lagringen av
// kolonnebredder er byttet ut i fanen). «app» = klassen vp-ios-app (samme regel som @media-blokken; headless
// Chrome kan ikke settes i display-mode standalone). Før 280 finnes ikke regelen, så «app» = fane der.
//   node -e ' import("./docs/280/probe/bilder.mjs") ' x <adresse> <foer|etter>
import { openPage, sov } from '../../198/probe/cdp.mjs';
const BASE = process.argv[2], PRE = process.argv[3] || 'etter', UT = 'docs/280/';
const SETT = [['fane', 1920], ['app', 2560], ['app', 1440]];
for (const [modus, w] of SETT) {
  const p = await openPage(null);
  await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: 1000, deviceScaleFactor: 1, mobile: false });
  await p.goto(BASE + '/?dev');
  if (modus === 'app') await p.eval(`document.documentElement.classList.add('vp-ios-app')`);
  await sov(9000);
  const inn = await p.eval(`({ bruker: !!_currentUser, rader: document.querySelectorAll('#pl-tbody tr.pl-tr').length })`);
  if (!inn.bruker || inn.rader < 5) { console.log('ikke innlogget eller for få rader — stopper', JSON.stringify(inn)); await p.close(); process.exit(1); }
  await p.eval(`(() => { try { window._writeProfileRow = async () => null; window._plColLsSkriv = () => {}; _plColW = null; _plColApply(); } catch (e) {} })()`);
  for (const tema of ['light', 'dark']) {
    await p.eval(`setTheme('${tema}')`);
    await p.eval(`document.getElementById('project-list-screen').scrollTop = 0`);
    await sov(500);
    const navn = PRE + '-' + modus + '-' + w + '-' + (tema === 'light' ? 'lys' : 'mork');
    await p.shot(UT + navn + '.png', { x: 0, y: 0, width: w, height: 1000 });
    // Utsnitt av tabellhodet og de første radene i full størrelse (hele bildet blir smått på 2560).
    const y = await p.eval(`(() => { const s = document.getElementById('project-list-screen'); const t = document.getElementById('pl-table'); s.scrollTop += t.getBoundingClientRect().top - 70; return 0; })()`);
    await sov(400);
    await p.shot(UT + navn + '-liste.png', { x: 0, y: 0, width: w, height: 420 });
    console.log('  ' + navn);
  }
  await p.eval(`setTheme('light')`);
  await p.close();
}
process.exit(0);
