// 256: sammenligner suiten etter 252 (docs/252/probe/alle-etter.json, siste hele kjøring i løpet)
// med suiten på HEAD etter 255 (kjørt av 256 med docs/198/probe/alle.mjs, TAG=alle-256).
// Flytter resultatet inn i docs/256/probe/ hvis det ligger i docs/198/probe/.
//   node docs/256/probe/sammenlign.js
const fs = require('fs');
const fra = 'docs/198/probe/alle-256.json', til = 'docs/256/probe/alle-256.json';
if (fs.existsSync(fra)) { fs.copyFileSync(fra, til); fs.unlinkSync(fra); }
const h = JSON.parse(fs.readFileSync('docs/252/probe/alle-etter.json', 'utf8'));
const e = JSON.parse(fs.readFileSync(til, 'utf8'));
const kort = x => x.total != null ? x.pass + '/' + x.total + (x.fail && x.fail.length ? ' [' + x.fail.join(' | ') + ']' : '') : (x.unntak ? 'KASTER' : JSON.stringify(x).slice(0, 60));
let like = 0, sumH = 0, sumE = 0, gH = 0, gE = 0; const ulike = [], nye = [];
for (const n of Object.keys(e)) {
  if (e[n].total != null) { sumE += e[n].total; if (e[n].pass === e[n].total) gE++; }
  if (!(n in h)) { nye.push(n + ': ' + kort(e[n])); continue; }
  if (kort(h[n]) === kort(e[n])) like++; else ulike.push(n + ': 252 ' + kort(h[n]) + ' → nå ' + kort(e[n]));
}
for (const n of Object.keys(h)) if (h[n].total != null) { sumH += h[n].total; if (h[n].pass === h[n].total) gH++; }
const rode = x => Object.keys(x).filter(n => !(x[n].total != null && x[n].pass === x[n].total));
console.log('252:', Object.keys(h).length, 'tester,', gH, 'grønne,', rode(h).length, 'røde,', sumH, 'deltester');
console.log('NÅ: ', Object.keys(e).length, 'tester,', gE, 'grønne,', rode(e).length, 'røde,', sumE, 'deltester');
console.log('like med 252:', like, '· ulike:', ulike.length, '· nye:', nye.length);
console.log('mangler nå:', Object.keys(h).filter(n => !(n in e)).join(', ') || 'ingen');
ulike.forEach(x => console.log('  ULIK', x)); nye.forEach(x => console.log('  NY', x));
console.log('røde nå:'); rode(e).forEach(n => console.log('  ', n, kort(e[n]).slice(0, 160)));
