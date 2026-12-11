// 294: sammenligner to kjøringer av hele suiten (alle.mjs-format).
//   node docs/294/probe/sammenlign.js <før.json> <etter.json>
const fs = require('fs');
const [a, b] = process.argv.slice(2);
const h = JSON.parse(fs.readFileSync(a, 'utf8'));
const e = JSON.parse(fs.readFileSync(b, 'utf8'));
const gronn = x => x && x.total != null && x.pass === x.total;
const kort = x => x.total != null ? x.pass + '/' + x.total : (x.unntak ? 'KASTER' : 'rå: ' + JSON.stringify(x).slice(0, 50));
const rode = o => Object.keys(o).filter(n => !gronn(o[n]) && !(o[n].raw && !/false/.test(o[n].raw)));
const rH = rode(h), rE = rode(e);
console.log('FØR  :', Object.keys(h).length, 'tester,', rH.length, 'røde');
console.log('ETTER:', Object.keys(e).length, 'tester,', rE.length, 'røde');
for (const n of rE) console.log('  rød:', n, kort(e[n]), rH.includes(n) ? '(rød før også)' : (n in h ? 'NY RØD' : 'NY TEST'));
for (const n of rH) if (!rE.includes(n)) console.log('  grønn nå:', n, 'før', kort(h[n]), '→', kort(e[n]));
