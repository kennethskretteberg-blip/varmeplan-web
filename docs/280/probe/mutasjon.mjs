// 280: biter testen? Hver mutasjon gjøres i en ny fane (stilarket / tabellhodet endres i siden), og
// _dashWidthRegressionTest280 skal bli rød.   node -e ' import("./docs/280/probe/mutasjon.mjs") ' x <adresse>
import fs from 'node:fs';
import { openPage, sov } from '../../198/probe/cdp.mjs';
const BASE = process.argv[2];
const FELLES = `
  const finn = (test) => { for (const ss of document.styleSheets) { let rs; try { rs = ss.cssRules; } catch (e) { continue; }
    for (let i = 0; i < rs.length; i++) if (test(rs[i])) return { ss, i, r: rs[i] }; } return null; };
  const erMedia = r => r.media && /display-mode/.test(r.media.mediaText) && /project-list-screen/.test(r.cssText);
  const erIos = r => /^html\\.vp-ios-app/.test(r.selectorText || '');
  const erLaas = r => /data-col="type"/.test(r.selectorText || '') && /not\\(\\.pl-cols-on\\)/.test(r.selectorText || '');
  const erResp = r => /data-col="resp"/.test(r.selectorText || '') && /not\\(\\.pl-cols-on\\)/.test(r.selectorText || '');
`;
const MUT = [
  ['ingen (kontroll: skal være grønn)', ``],
  ['@media-regelen fjernet', `const m = finn(erMedia); m.ss.deleteRule(m.i);`],
  ['@media bare standalone (ikke window-controls-overlay)', `const m = finn(erMedia); const t = m.r.cssText.replace(/,\\s*\\(display-mode:\\s*window-controls-overlay\\)/, ''); m.ss.deleteRule(m.i); m.ss.insertRule(t, m.i);`],
  ['appen får et eget tall i stedet for variabelen', `const m = finn(erMedia); m.r.cssRules[0].style.setProperty('--dash-max-w', '1800px');`],
  ['kundens flater ikke unntatt', `for (const f of [erMedia, erIos]) { const m = finn(f); const t = m.r.cssText.replace(/html(\\.vp-ios-app)?:not\\(\\.vp-smal-flate\\)/, 'html$1'); m.ss.deleteRule(m.i); m.ss.insertRule(t, m.i); }`],
  ['innebygd visning ikke unntatt', `for (const f of [erMedia, erIos]) { const m = finn(f); const t = m.r.cssText.replace(/body:not\\(\\.app-embed\\)/, 'body'); m.ss.deleteRule(m.i); m.ss.insertRule(t, m.i); }`],
  ['iOS-regelen fjernet', `const m = finn(erIos); m.ss.deleteRule(m.i);`],
  ['tallet endret til 1600', `finn(r => r.selectorText === '#project-list-screen' && /dash-max-w-app/.test(r.cssText)).r.style.setProperty('--dash-max-w-app', '1600px');`],
  ['fanen også bred', `finn(r => r.selectorText === '#project-list-screen' && /--dash-max-w:\\s*1280px/.test(r.cssText)).r.style.setProperty('--dash-max-w', '1800px');`],
  ['overskriften tilbake til «Prosjektert av»', `const h = document.querySelector('#pl-table th[data-col="resp"]'); h.firstChild.textContent = 'Prosjektert av';`],
  ['title fjernet fra overskriften', `document.querySelector('#pl-table th[data-col="resp"]').removeAttribute('title');`],
  ['Type/Status/Oppdatert ikke låst til innholdet', `const m = finn(erLaas); m.ss.deleteRule(m.i);`],
  ['cellene tilbake til 64 px', `finn(r => r.selectorText === '.pl-td-resp').r.style.width = '64px'; const m = finn(erResp); m.r.style.minWidth = '80px';`],
  ['skriptet i <head> fjernet', `[...document.head.querySelectorAll('script:not([src])')].find(s => /vp-smal-flate/.test(s.textContent)).remove();`],
];
const ut = [];
for (const [navn, kode] of MUT) {
  const p = await openPage(BASE + '/');
  await sov(1200);
  const r = await p.eval(`(async () => { ${FELLES} ${kode} const T280 = await _dashWidthRegressionTest280(); return { ok: T280.ok, rode: T280.results.filter(x => !x.ok).map(x => x.name.split(':')[0]) }; })()`);
  await p.close();
  const kontroll = navn.startsWith('ingen');
  const bra = kontroll ? r.ok : !r.ok;
  ut.push({ navn, fanget: kontroll ? null : !r.ok, rode: r.rode, bra });
  console.log((bra ? 'OK  ' : 'HULL') + ' ' + navn + ' → ' + (r.rode.join(',') || 'grønn'));
}
fs.writeFileSync('docs/280/probe/mutasjon.json', JSON.stringify(ut, null, 1));
console.log('fanget', ut.filter(x => x.fanget === true).length, 'av', ut.filter(x => x.fanget !== null).length);
process.exit(0);
