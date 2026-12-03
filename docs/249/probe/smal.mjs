// 249: skjermene på smal skjerm (360 × 640, som en liten telefon) og vanlig skjerm.
// Måler at kortet og knappene ligger innenfor vinduet, og tar skjermbilder til docs/249/.
import fs from 'node:fs';
import { openPage, sov } from '../../245/probe/cdpklient.mjs';
const ut = {};
const MAAL = `(() => { const k = document.querySelector('.auth-card').getBoundingClientRect();
  const synlig = Array.from(document.querySelectorAll('.auth-card button, .auth-card input, .auth-card a')).filter(e => e.offsetParent !== null);
  const ute = synlig.filter(e => { const b = e.getBoundingClientRect(); return b.left < 0 || b.right > innerWidth + 0.5 || b.top < 0 || b.bottom > innerHeight + 0.5; }).map(e => e.id || e.textContent.trim().slice(0, 30));
  return { vindu: innerWidth + 'x' + innerHeight, kort: [Math.round(k.left), Math.round(k.top), Math.round(k.right), Math.round(k.bottom)], sideRuller: document.documentElement.scrollWidth > innerWidth, elementer: synlig.length, utenfor: ute,
    feltSkrift: getComputedStyle(document.querySelector('.auth-card input')).fontSize }; })()`;
for (const [navn, w, h] of [['smal', 360, 640], ['bred', 1400, 900]]) {
  const p = await openPage('http://localhost:4000/', 9333, 2, w, h);
  await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: navn === 'smal' });
  await p.goto('http://localhost:4000/');
  await sov(600);
  ut[navn] = {};
  ut[navn].innlogging = await p.eval(MAAL);
  await p.shot(`docs/249/${navn}-1-innlogging.png`);
  await p.eval(`_glemtPassordShow(); 1`);
  ut[navn].glemt = await p.eval(MAAL);
  await p.shot(`docs/249/${navn}-2-glemt-passord.png`);
  await p.eval(`_velkommenShow('recovery'); document.getElementById('auth-setpw-pass').blur(); 1`);
  ut[navn].nytt = await p.eval(MAAL);
  await p.shot(`docs/249/${navn}-3-nytt-passord.png`);
  await p.eval(`document.getElementById('auth-setpw-pass').value = 'abc'; document.getElementById('auth-setpw-pass2').value = 'abd'; _velkommenSubmit()`);
  ut[navn].nyttFeil = await p.eval(MAAL);
  await p.shot(`docs/249/${navn}-4-nytt-passord-feil.png`);
  await p.eval(`_nyttPassordDone(); 1`);
  ut[navn].ferdig = await p.eval(MAAL);
  await p.shot(`docs/249/${navn}-5-passordet-er-endret.png`);
  await p.eval(`_authSwitchTab('register'); _authRegStep(2); 1`);
  ut[navn].registrerSteg2 = await p.eval(MAAL);
  await p.close();
}
fs.writeFileSync('docs/249/probe/smal.json', JSON.stringify(ut, null, 1));
console.log(JSON.stringify(ut, null, 1));
process.exit(0);
