// 269: finnes hvert navn i _KREV_NETT og _KREV_NETT_48 som en funksjon på toppnivå i index.html?
//   node docs/269/probe/navn.mjs
import fs from 'node:fs';
const src = fs.readFileSync('index.html', 'utf8');
const bit = (start, slutt) => { const a = src.indexOf(start); return src.slice(a, src.indexOf(slutt, a)); };
const t1 = bit('const _KREV_NETT = [', '\n];'), t2 = bit('const _KREV_NETT_48 = [', '\n];');
const iTabell = new Set([...t1.matchAll(/fn: '([A-Za-z0-9_]+)'/g)].map(m => m[1]));
const i48 = new Set();
for (const m of t2.matchAll(/(graa|virker|nytt): \[([^\]]*)\]/g)) for (const n of m[2].matchAll(/'([A-Za-z0-9_]+)'/g)) i48.add(n[1]);
const finnes = n => new RegExp('^(?:async )?function ' + n.replace(/\$/g, '\\$') + '\\s*\\(', 'm').test(src);
const mangler = [...new Set([...iTabell, ...i48])].filter(n => !finnes(n));
const graa = new Set(); for (const m of t2.matchAll(/graa: \[([^\]]*)\]/g)) for (const n of m[1].matchAll(/'([A-Za-z0-9_]+)'/g)) graa.add(n[1]);
const nytt = new Set(); for (const m of t2.matchAll(/nytt: \[([^\]]*)\]/g)) for (const n of m[1].matchAll(/'([A-Za-z0-9_]+)'/g)) nytt.add(n[1]);
console.log('i _KREV_NETT:', iTabell.size, '· i 4.8-lista:', i48.size);
console.log('finnes ikke som funksjon på toppnivå:', mangler);
console.log('i _KREV_NETT, men ikke på noen rad i 4.8-lista:', [...iTabell].filter(n => !graa.has(n) && !nytt.has(n)));
console.log('grå i 4.8-lista, men ikke i _KREV_NETT:', [...graa].filter(n => !iTabell.has(n)));
