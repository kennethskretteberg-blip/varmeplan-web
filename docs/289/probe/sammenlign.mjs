// Sammenligner foer.json (HEAD) og etter.json (arbeidskopien) test for test.
//   node docs/289/probe/sammenlign.mjs
import fs from 'node:fs';
const a = JSON.parse(fs.readFileSync('docs/289/probe/foer.json', 'utf8'));
const b = JSON.parse(fs.readFileSync('docs/289/probe/etter.json', 'utf8'));
const rod = r => !r || r.raw || r.unntak || (r.fail && r.fail.length > 0);
const tekst = r => !r ? '-' : r.unntak ? 'UNNTAK ' + r.unntak : r.raw ? 'RAW ' + r.raw : r.pass + '/' + r.total + (r.fail.length ? ' ' + JSON.stringify(r.fail) : '');
const navn = [...new Set([...Object.keys(a), ...Object.keys(b)])];
const iHead = navn.filter(n => a[n] && !(a[n].raw === 'finnes ikke som global'));
console.log('før: tester', iHead.length, 'røde', iHead.filter(n => rod(a[n])).length);
console.log('etter: tester', Object.keys(b).length, 'røde', Object.keys(b).filter(n => rod(b[n])).length);
for (const n of navn) {
  if (tekst(a[n]) !== tekst(b[n])) console.log('ULIK', n, '\n  før  ', tekst(a[n]).slice(0, 400), '\n  etter', tekst(b[n]).slice(0, 400));
}
console.log('røde etter:', Object.keys(b).filter(n => rod(b[n])).join(', '));
