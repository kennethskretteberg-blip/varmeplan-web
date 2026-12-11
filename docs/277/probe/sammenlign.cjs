// 277: sammenligner suiten før (HEAD) og etter (HEAD + 277).  node -e ' require("./docs/277/probe/sammenlign.cjs") '
const fs = require('fs');
const h = JSON.parse(fs.readFileSync('docs/270/probe/277-foer.json', 'utf8'));
const e = JSON.parse(fs.readFileSync('docs/270/probe/277-etter.json', 'utf8'));
const kort = x => x.total != null ? x.pass + '/' + x.total + (x.fail && x.fail.length ? ' [' + x.fail.join(' | ') + ']' : '') : (x.unntak ? 'KASTER ' + x.unntak.slice(0, 80) : JSON.stringify(x).slice(0, 60));
const groenn = x => x.total != null && x.pass === x.total;
const ulike = [], nye = [];
for (const n of Object.keys(e)) {
  if (!(n in h)) { nye.push(n + ': ' + kort(e[n])); continue; }
  if (kort(h[n]) !== kort(e[n])) ulike.push(n + ': FØR ' + kort(h[n]) + ' → ETTER ' + kort(e[n]));
}
console.log('FØR:  ', Object.keys(h).length, 'tester,', Object.keys(h).filter(n => !groenn(h[n])).length, 'røde');
console.log('ETTER:', Object.keys(e).length, 'tester,', Object.keys(e).filter(n => !groenn(e[n])).length, 'røde');
ulike.forEach(x => console.log('  ULIK', x)); nye.forEach(x => console.log('  NY', x));
console.log('røde før:'); Object.keys(h).filter(n => !groenn(h[n])).forEach(n => console.log('  ', n, kort(h[n]).slice(0, 160)));
console.log('røde etter:'); Object.keys(e).filter(n => !groenn(e[n])).forEach(n => console.log('  ', n, kort(e[n]).slice(0, 160)));
