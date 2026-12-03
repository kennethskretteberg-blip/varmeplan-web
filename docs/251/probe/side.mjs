// 251: måler personvernsiden og de to lenkene i headless Chrome (9333) mot forhåndsvisningen (4000).
//   node docs/251/probe/side.mjs [adresse til siden]
// Serveren som alt kjører på 4000 ble startet før 251 og har ikke ruten /personvern; fila selv
// (/personvern/index.html) svarer den på. Ruten /personvern måles i server.cjs.
import fs from 'node:fs';
import { openPage, sov } from '../../245/probe/cdpklient.mjs';
const SIDE = process.argv[2] || 'http://localhost:4000/personvern/index.html';
const ut = { side: SIDE };
const MAAL = `(() => { const de = document.documentElement;
  const ark = document.querySelector('.ark').getBoundingClientRect();
  const boks = document.getElementById('utkast-boks');
  const bb = boks ? boks.getBoundingClientRect() : null;
  const cs = e => getComputedStyle(e);
  const brede = Array.from(document.querySelectorAll('main *')).filter(e => !e.closest('table') && e.getBoundingClientRect().right > innerWidth + 0.5).map(e => e.tagName + '.' + e.className);
  const tab = document.querySelector('.tabell');
  return { vindu: innerWidth + 'x' + innerHeight, tittel: document.title, h1: document.querySelector('h1').textContent,
    sideRullerSidelengs: de.scrollWidth > innerWidth, sideHoyde: de.scrollHeight,
    ark: [Math.round(ark.left), Math.round(ark.right)], utenforVinduet: brede,
    tabellRullerInniSegSelv: tab.scrollWidth > tab.clientWidth, tabell: [tab.clientWidth, tab.scrollWidth],
    skrift: cs(document.body).fontFamily.slice(0, 40), interLastet: document.fonts.check('16px Inter'), brodtekstPx: cs(document.querySelector('.ark p')).fontSize,
    bakgrunn: cs(document.body).backgroundColor, tekstfarge: cs(document.body).color, lenkefarge: cs(document.querySelector('.ark a')).color,
    boks: bb ? { tekst: boks.textContent.replace(/\\s+/g, ' ').trim(), farge: cs(boks).backgroundColor, topp: Math.round(bb.top), overOverskriften: bb.bottom <= document.querySelector('h1').getBoundingClientRect().top } : null,
    kontrollerMerker: Array.from(document.querySelectorAll('.kontroller')).map(e => e.textContent),
    sistOppdatert: document.querySelector('.oppdatert').textContent, h2: Array.from(document.querySelectorAll('h2')).map(e => e.textContent),
    skript: document.scripts.length, avsnitt: document.querySelectorAll('.ark p, .ark li, .ark td').length }; })()`;
for (const [navn, w, h] of [['smal', 360, 640], ['bred', 1400, 900]]) {
  const p = await openPage(null, 9333, 2, w, h);
  await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: navn === 'smal' });
  await p.goto(SIDE);
  await sov(500);
  ut[navn] = await p.eval(MAAL);
  await p.shot(`docs/251/${navn}-1-topp.png`);
  // Hele siden i ett bilde
  const hoyde = ut[navn].sideHoyde;
  await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: hoyde, deviceScaleFactor: navn === 'smal' ? 2 : 1, mobile: navn === 'smal' });
  await sov(300);
  await p.shot(`docs/251/${navn}-2-hele-siden.png`);
  await p.close();

  // Lenken på innloggingskortet (alle skjemaene)
  const q = await openPage(null, 9333, 2, w, h);
  await q.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: navn === 'smal' });
  await q.goto('http://localhost:4000/');
  await sov(600);
  const KORT = `(() => { const k = document.querySelector('.auth-card'); const kb = k.getBoundingClientRect(); const a = document.querySelector('#auth-personvern-link a'); const b = a.getBoundingClientRect();
    const synlig = Array.from(k.querySelectorAll('button, input, a')).filter(e => e.offsetParent !== null);
    const ute = synlig.filter(e => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + 0.5 || r.top < 0 || r.bottom > innerHeight + 0.5; }).map(e => e.id || e.textContent.trim().slice(0, 30));
    return { kort: [Math.round(kb.left), Math.round(kb.top), Math.round(kb.right), Math.round(kb.bottom)], kortRuller: k.scrollHeight > k.clientHeight, lenke: a.textContent, href: a.getAttribute('href'),
      lenkeSynlig: a.offsetParent !== null, lenkeInnenforVinduet: b.top >= 0 && b.bottom <= innerHeight + 0.5, utenfor: ute, sideRuller: document.documentElement.scrollWidth > innerWidth }; })()`;
  ut[navn + 'Kort'] = {};
  ut[navn + 'Kort'].innlogging = await q.eval(KORT);
  await q.shot(`docs/251/${navn}-3-innlogging.png`);
  await q.eval(`_glemtPassordShow(); 1`);
  ut[navn + 'Kort'].glemt = await q.eval(KORT);
  await q.eval(`_velkommenShow('recovery'); document.getElementById('auth-setpw-pass').blur(); 1`);
  ut[navn + 'Kort'].nytt = await q.eval(KORT);
  await q.eval(`_authSwitchTab('register'); 1`);
  ut[navn + 'Kort'].registrerSteg1 = await q.eval(KORT);
  await q.eval(`_authRegStep(2); 1`);
  ut[navn + 'Kort'].registrerSteg2 = await q.eval(KORT);
  // Menyen: bygg avatar-menyen med en liksom-bruker og mål raden
  if (navn === 'bred') {
    ut.meny = await q.eval(`(() => { const lagret = _currentUser; _currentUser = { email: 'test@example.no', user_metadata: {}, app_metadata: {} };
      const d = document.createElement('div'); d.innerHTML = _avatarMenuHTML('t'); _currentUser = lagret;
      return Array.from(d.querySelectorAll('.uam-item')).map(e => e.textContent.trim() + (e.dataset.uam ? ' → ' + e.getAttribute('onclick') : '')); })()`);
  }
  await q.close();
}
fs.writeFileSync('docs/251/probe/side.json', JSON.stringify(ut, null, 1));
console.log(JSON.stringify(ut, null, 1));
process.exit(0);
