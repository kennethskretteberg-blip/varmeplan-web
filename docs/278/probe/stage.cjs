// 278: legger «HEAD + bare 278» i git-indeksen for filene en annen økt (277) også har endret.
// Arbeidskopien røres ikke.   node -e ' require("./docs/278/probe/stage.cjs") '
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROT = path.join(__dirname, '..', '..', '..');
const git = (a, inn) => cp.execFileSync('git', a, { cwd: ROT, maxBuffer: 1 << 28, input: inn });
const FILER = {
  'index.html': ['p1.patch', 'p2.patch', 'p3.patch'],
  'CLAUDE.md': ['p4-claude.patch'],
  'STATUS.md': ['p5-status.patch'],
  'docs/endringslogg.md': ['p6-logg.patch'],
};
const re = /^@@@ FINN\n([\s\S]*?)\n@@@ SETT\n([\s\S]*?)\n@@@ SLUTT$/gm;
const ekstra = process.argv.slice(2).filter(a => /=/.test(a)).map(a => a.split('='));   // f.eks. HASH278=abc1234
for (const [fil, patcher] of Object.entries(FILER)) {
  let src = git(['show', 'HEAD:' + fil]).toString('utf8'), n = 0;
  for (const p of patcher) {
    const patch = fs.readFileSync(path.join(__dirname, p), 'utf8');
    let m; re.lastIndex = 0;
    while ((m = re.exec(patch))) {
      const antall = src.split(m[1]).length - 1;
      if (antall !== 1) { console.error(fil + ' / ' + p + ': fant ' + antall + ' treff for:\n' + m[1].slice(0, 200)); process.exit(1); }
      src = src.split(m[1]).join(m[2]); n++;
    }
  }
  for (const [fra, til] of ekstra) src = src.split(fra).join(til);
  const sha = git(['hash-object', '-w', '--stdin'], Buffer.from(src, 'utf8')).toString().trim();
  const modus = git(['ls-files', '-s', '--', fil]).toString().split(' ')[0] || '100644';
  git(['update-index', '--cacheinfo', modus + ',' + sha + ',' + fil]);
  console.log(fil, n, 'blokker →', sha.slice(0, 10));
}
