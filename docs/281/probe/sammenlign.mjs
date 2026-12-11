// 281: suiten før og etter.   node -e ' import("./docs/281/probe/sammenlign.mjs") '
import fs from 'node:fs';
const les = t => JSON.parse(fs.readFileSync('docs/281/probe/alle-' + t + '.json', 'utf8'));
const f = les('foer'), e = les('etter');
const rod = x => !(x && x.total != null && x.pass === x.total);
const kort = x => !x ? '-' : x.total != null ? x.pass + '/' + x.total + ' ' + JSON.stringify(x.fail) : JSON.stringify(x).slice(0, 150);
console.log('før', Object.values(f).filter(x => x.total != null || x.unntak || !/finnes ikke/.test(x.raw || '')).length, 'røde', Object.keys(f).filter(n => rod(f[n]) && !/finnes ikke/.test(f[n].raw || '')).length);
console.log('etter', Object.keys(e).length, 'røde', Object.keys(e).filter(n => rod(e[n])).length);
for (const n of Object.keys(e)) if (rod(e[n]) || rod(f[n]) || f[n].total !== e[n].total) console.log((rod(e[n]) && !rod(f[n]) ? 'NY RØD ' : '') + n, '\n   før  ', kort(f[n]), '\n   etter', kort(e[n]));
