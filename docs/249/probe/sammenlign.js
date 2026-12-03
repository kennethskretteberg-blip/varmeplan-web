// 249: sammenligner suiten før (docs/245/probe/alle-etter.json, målt på 2fa22f9 — index.html er
// uendret derfra til HEAD 9a41520) med suiten nå (docs/249/probe/alle-etter.json).
const fs = require('fs');
const h = JSON.parse(fs.readFileSync('docs/245/probe/alle-etter.json', 'utf8'));
const e = JSON.parse(fs.readFileSync('docs/249/probe/alle-etter.json', 'utf8'));
// Hele suiten ble kjørt én gang. Den viste én ny rød (_kundelenkeRegressionTest: location.origin i
// redirectTo). Etter rettelsen (én linje) ble de berørte testene kjørt på nytt (ny.json); de
// resultatene legges oppå her.
const ny = JSON.parse(fs.readFileSync('docs/249/probe/ny.json', 'utf8'));
console.log('kjørt på nytt etter rettelsen:', Object.keys(ny).join(', '));
Object.assign(e, ny);
const kort = x => x.total != null ? x.pass + '/' + x.total + (x.fail && x.fail.length ? ' [' + x.fail.join(' | ') + ']' : '') : (x.unntak ? 'KASTER' : JSON.stringify(x).slice(0, 60));
let like = 0, sumH = 0, sumE = 0, gH = 0, gE = 0; const ulike = [], nye = [];
for (const n of Object.keys(e)) {
  if (e[n].total != null) { sumE += e[n].total; if (e[n].pass === e[n].total) gE++; }
  if (!(n in h)) { nye.push(n + ': ' + kort(e[n])); continue; }
  if (kort(h[n]) === kort(e[n])) like++; else ulike.push(n + ': HEAD ' + kort(h[n]) + ' → nå ' + kort(e[n]));
}
for (const n of Object.keys(h)) if (h[n].total != null) { sumH += h[n].total; if (h[n].pass === h[n].total) gH++; }
const rode = x => Object.keys(x).filter(n => !(x[n].total != null && x[n].pass === x[n].total));
console.log('HEAD:', Object.keys(h).length, 'tester,', gH, 'grønne,', rode(h).length, 'røde,', sumH, 'deltester');
console.log('NÅ:  ', Object.keys(e).length, 'tester,', gE, 'grønne,', rode(e).length, 'røde,', sumE, 'deltester');
console.log('like med HEAD:', like, '· ulike:', ulike.length, '· nye:', nye.length);
console.log('mangler nå:', Object.keys(h).filter(n => !(n in e)).join(', ') || 'ingen');
ulike.forEach(x => console.log('  ULIK', x)); nye.forEach(x => console.log('  NY', x));
console.log('røde nå:'); rode(e).forEach(n => console.log('  ', n, kort(e[n]).slice(0, 160)));
