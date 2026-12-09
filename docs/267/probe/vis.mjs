// 267: skjermbilder av de tre nye dialogene (oppdiktede navn fra _DIALOG_TEST_216) og merket i lista.
//   node docs/267/probe/vis.mjs <adresse>
import { openPage, sov } from '../../198/probe/cdp.mjs';
const url = process.argv[2];
const p = await openPage(null);
await p.goto(url);
await sov(6000);
const NAVN = [['To versjoner – velg', 'dialog-velg'], ['Tatt med offline av en annen', 'dialog-merke'], ['Din versjon ble erstattet', 'dialog-beskjed']];
for (const [navn, fil] of NAVN) {
  const boks = await p.eval(`(async () => { const d = _DIALOG_TEST_216.find(x => x.navn === ${JSON.stringify(navn)}); d.aapne(); await new Promise(r => setTimeout(r, 300));
    const e = document.querySelector('#kf-ov .vp-modal, #kf-beskjed .vp-modal'); const b = e.getBoundingClientRect();
    const k = [...e.querySelectorAll('button')].map(x => { const c = getComputedStyle(x); return x.textContent.trim().slice(0, 14) + ' ' + c.color + ' på ' + c.backgroundColor; });
    return { x: Math.round(b.left), y: Math.round(b.top), width: Math.round(b.width), height: Math.round(b.height), k, tema: getComputedStyle(document.body).backgroundColor }; })()`);
  console.log(navn, JSON.stringify(boks.k), boks.tema);
  await p.shot('docs/267/' + fil + '.png', { x: boks.x, y: boks.y, width: boks.width, height: boks.height });
  await p.eval(`(() => { _kfLukk(); const b = document.getElementById('kf-beskjed'); if (b) b.remove(); return 1; })()`);
}
await p.close();
