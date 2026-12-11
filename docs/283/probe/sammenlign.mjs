// 283: suiten før og etter.   node -e ' import("./docs/283/probe/sammenlign.mjs") '
import fs from 'node:fs';
const les = t => JSON.parse(fs.readFileSync('docs/283/probe/alle-' + t + '.json', 'utf8'));
const f = les('foer'), e = les('etter');
const rod = x => !(x && x.total != null && x.pass === x.total);
const mangler = x => !x || /finnes ikke/.test(x.raw || '');
const kort = x => !x ? '-' : x.total != null ? x.pass + '/' + x.total + ' ' + JSON.stringify(x.fail) : JSON.stringify(x).slice(0, 150);
console.log('før', Object.values(f).filter(x => !mangler(x)).length, 'røde', Object.keys(f).filter(n => rod(f[n]) && !mangler(f[n])).length);
console.log('etter', Object.keys(e).length, 'røde', Object.keys(e).filter(n => rod(e[n])).length);
for (const n of Object.keys(e)) {
  const ny = rod(e[n]) && (mangler(f[n]) || !rod(f[n]));
  if (rod(e[n]) || rod(f[n]) || f[n].total !== e[n].total) console.log((ny ? 'NY RØD ' : '') + n, '\n   før  ', kort(f[n]), '\n   etter', kort(e[n]));
}
