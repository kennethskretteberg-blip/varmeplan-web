// 277: skjermbilder av prosjektlista før/etter. Ekte innlogging (dev) og ekte liste — bare LESING:
// lagringen av breddene er byttet ut i fanen (ingenting skrives til profilen).
//   node -e ' import("./docs/277/probe/bilder.mjs") ' x <adresse> <foer|etter>
import { openPage, sov } from '../../198/probe/cdp.mjs';
const BASE = process.argv[2], PRE = process.argv[3] || 'etter', UT = 'docs/277/';
const p = await openPage(null);
await p.goto(BASE + '/?dev');
await sov(9000);
const inn = await p.eval(`({ bruker: !!_currentUser, rader: document.querySelectorAll('#pl-tbody tr.pl-tr').length })`);
console.log('innlogget:', JSON.stringify(inn));
if (!inn.bruker || inn.rader < 5) { console.log('ikke innlogget eller for få rader — stopper'); await p.close(); process.exit(1); }
const bilde = async (navn, clip) => { await sov(400); await p.shot(UT + PRE + '-' + navn + '.png', clip || { x: 0, y: 0, width: 1400, height: 900 }); console.log('  ' + PRE + '-' + navn + '.png'); };
const tilListe = () => p.eval(`(() => { const t = document.querySelector('#pl-tbody').closest('table'); t.scrollIntoView({ block: 'start' }); document.getElementById('project-list-screen').scrollTop -= 60; })()`);
if (PRE === 'etter') await p.eval(`(() => { window._writeProfileRow = async () => null; window._plColLsSkriv = () => {}; _plColW = null; _plColApply(); })()`);
await p.eval(`setTheme('light')`); await tilListe();
await bilde('liste-standard-lys');
await p.eval(`setTheme('dark')`); await bilde('liste-standard-mork'); await p.eval(`setTheme('light')`);
if (PRE === 'etter') {
  // Dra skillet etter Firma 140 px mot venstre med ekte musehendelser.
  const g = await p.eval(`(() => { const b = document.querySelector('.pl-col-grip[data-col="firma"]').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`);
  await p.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: g.x, y: g.y });
  await bilde('haandtak-hover', { x: 0, y: Math.max(0, g.y - 40), width: 1400, height: 120 });
  await p.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: g.x, y: g.y, button: 'left', clickCount: 1 });
  for (let i = 1; i <= 7; i++) await p.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: g.x - i * 20, y: g.y, button: 'left', buttons: 1 });
  await bilde('under-dra');
  await p.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: g.x - 140, y: g.y, button: 'left', clickCount: 1 });
  await bilde('liste-smal-firma-lys');
  console.log('bredder etter dra:', JSON.stringify(await p.eval(`_plColW`)), 'sortering:', JSON.stringify(await p.eval(`_plSort`)));
  // Smale kolonner: lang tekst kortes med «…».
  await p.eval(`(() => { _plColW = Object.assign({}, _plColW, { firma: 110, proj: 150, status: 90 }); _plColApply(); })()`);
  await bilde('liste-korte-kolonner-lys');
  await p.eval(`setTheme('dark')`); await bilde('liste-korte-kolonner-mork'); await p.eval(`setTheme('light')`);
  // Dobbeltklikk: tilpass Prosjekt til innholdet.
  await p.eval(`_plColFit('proj')`); await p.eval(`_plColFit('firma')`); await p.eval(`_plColFit('status')`);
  await bilde('liste-tilpasset-lys');
  // Verktøy-menyen med «Tilbakestill kolonner».
  await p.eval(`(() => { const el = document.getElementById('dash-tools'); if (el.style.display === 'none') _toggleDashTools(); el.scrollIntoView({ block: 'center' }); })()`);
  await bilde('verktoy-tilbakestill');
  await p.eval(`_plColReset()`); await tilListe();
  await bilde('liste-tilbakestilt-lys');
}
// Smal skjerm (som i dag: ingen håndtak, ingen faste bredder).
await p.send('Emulation.setDeviceMetricsOverride', { width: 760, height: 900, deviceScaleFactor: 1, mobile: false });
await sov(600); await tilListe();
await bilde('liste-smal-skjerm', { x: 0, y: 0, width: 760, height: 900 });
await p.close();
process.exit(0);
