// 281: skjermbilder av prosjektlista før/etter (som docs/280/probe/bilder.mjs). Innlogget via ?dev, bare LESING.
// Bruk egne porter (ikke de hele suiten kjøres på — den skal være uten innlogging).
//   node -e ' import("./docs/281/probe/bilder.mjs") ' x <adresse> <foer|etter>
import { openPage, sov } from '../../198/probe/cdp.mjs';
const BASE = process.argv[2], PRE = process.argv[3] || 'etter', UT = 'docs/281/';
const BREDE = { firma: 300, proj: 340, resp: 110, type: 140, status: 260, date: 240 };
for (const [modus, w] of [['fane', 1920], ['app', 2560]]) {
  const p = await openPage(null);
  await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: 1000, deviceScaleFactor: 1, mobile: false });
  await p.goto(BASE + '/?dev');
  if (modus === 'app') await p.eval(`document.documentElement.classList.add('vp-ios-app')`);
  await sov(9000);
  const inn = await p.eval(`({ bruker: !!_currentUser, rader: document.querySelectorAll('#pl-tbody tr.pl-tr').length })`);
  if (!inn.bruker || inn.rader < 5) { console.log('ikke innlogget eller for få rader — stopper', JSON.stringify(inn)); await p.close(); process.exit(1); }
  await p.eval(`(() => { window._writeProfileRow = async () => null; window._plColLsSkriv = () => {}; })()`);
  for (const bredder of [null, BREDE]) {
    await p.eval(`_plColW = ${JSON.stringify(bredder)}; _plColApply()`);
    for (const tema of ['light', 'dark']) {
      await p.eval(`setTheme('${tema}')`);
      await p.eval(`(() => { const s = document.getElementById('project-list-screen'); s.scrollTop += document.getElementById('pl-table').getBoundingClientRect().top - 70; })()`);
      await sov(500);
      const navn = PRE + '-' + modus + '-' + w + '-' + (tema === 'light' ? 'lys' : 'mork') + (bredder ? '-bredder' : '');
      await p.shot(UT + navn + '.png', { x: 0, y: 0, width: w, height: 520 });
      console.log('  ' + navn);
    }
  }
  await p.eval(`setTheme('light')`);
  await p.close();
}
process.exit(0);
