// 264: hva er elementet ved zoom-merket (1356, 838), der 7 piksler avviker med 1/255 mellom før og etter?
//   node docs/264/probe/merke.mjs http://localhost:4065     og     … http://localhost:4064
import { openPage, sov } from '../../198/probe/cdp.mjs';
const p = await openPage(process.argv[2] + '/');
await p.eval(`(() => { for (const id of ['auth-screen', 'project-list-screen']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
  document.getElementById('app').style.display = 'flex'; resizeCanvas(); render(); })()`);
await p.eval(`Promise.all([...document.fonts].map(f => f.load().catch(() => 0)))`); await sov(500);
console.log(JSON.stringify(await p.eval(`(() => { const e = [...document.querySelectorAll("body *")].filter(x => x.children.length === 0 && /^\d+\s*%$/.test(x.textContent.trim()) && x.getBoundingClientRect().top > 800)[0] || document.elementFromPoint(1356, 838); const c = getComputedStyle(e);
  const brukt = [...document.fonts].filter(f => f.status === 'loaded' && c.fontFamily.includes(f.family.replace(/["']/g, ''))).length;
  return { id: e.id, klasse: e.className, tekst: e.textContent.trim().slice(0, 20), skrift: c.fontFamily.slice(0, 80), vekt: c.fontWeight, storrelse: c.fontSize, bakgrunn: c.backgroundColor,
    backdrop: c.backdropFilter, opasitet: c.opacity, overgang: c.transition.slice(0, 60), skygge: c.boxShadow.slice(0, 80), kant: c.border, lastedeSnitt: brukt,
    boks: (r => [r.left, r.top, r.width, r.height])(e.getBoundingClientRect()), fontFeature: c.fontFeatureSettings, fontVariant: c.fontVariantNumeric, rendering: c.textRendering, pekere: c.pointerEvents, animasjon: c.animationName, forelder: e.parentElement && e.parentElement.id, filter: c.filter, pos: c.position }; })()`), null, 1));
await p.close(); process.exit(0);
