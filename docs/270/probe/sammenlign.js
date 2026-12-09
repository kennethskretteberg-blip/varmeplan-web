// 270: sammenligner to kjøringer av alle.mjs. Tar hele stier, så en kjøring fra et annet steg kan brukes.
//   node docs/270/probe/sammenlign.js docs/263/probe/alle-head.json docs/270/probe/alle-etter.json
const fs = require('fs');
const les = t => JSON.parse(fs.readFileSync(t, 'utf8'));
const h = les(process.argv[2]), e = les(process.argv[3]);
const kort = x => x.total != null ? x.pass + '/' + x.total + (x.fail && x.fail.length ? ' [' + x.fail.join(' | ') + ']' : '') : (x.unntak ? 'KASTER' : JSON.stringify(x).slice(0, 60));
const gronn = x => x.total != null && x.pass === x.total;
let like = 0, sumH = 0, sumE = 0, gH = 0, gE = 0; const ulike = [], nye = [], borte = [];
for (const n of Object.keys(e)) {
  if (e[n].total != null) { sumE += e[n].total; if (gronn(e[n])) gE++; }
  if (!(n in h)) { nye.push(n + ': ' + kort(e[n])); continue; }
  if (kort(h[n]) === kort(e[n])) like++; else ulike.push(n + ': FØR ' + kort(h[n]) + ' → NÅ ' + kort(e[n]));
}
for (const n of Object.keys(h)) { if (h[n].total != null) { sumH += h[n].total; if (gronn(h[n])) gH++; } if (!(n in e)) borte.push(n); }
console.log('FØR:', Object.keys(h).length, 'tester,', gH, 'grønne,', Object.keys(h).length - gH, 'røde,', sumH, 'deltester');
console.log('NÅ: ', Object.keys(e).length, 'tester,', gE, 'grønne,', Object.keys(e).length - gE, 'røde,', sumE, 'deltester');
console.log('like:', like, '· ulike:', ulike.length, '· nye:', nye.length, '· borte:', borte.length);
ulike.forEach(x => console.log('  ULIK', x)); nye.forEach(x => console.log('  NY', x)); borte.forEach(x => console.log('  BORTE', x));
console.log('røde nå:'); Object.keys(e).filter(n => !gronn(e[n])).forEach(n => console.log('  ', n, kort(e[n])));
