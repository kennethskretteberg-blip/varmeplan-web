// 277: bygger «HEAD + bare 277» av index.html, fordi en annen økt (278) hadde usjekkede endringer i samme
// fil. Patchene i denne mappa brukes i rekkefølge på HEAD-utgaven; hver blokk må treffe nøyaktig én gang.
//   node -e ' import("./docs/277/probe/bygg.mjs") ' x <ut-fil>
import fs from 'node:fs';
import cp from 'node:child_process';
const ut = process.argv[2];
let src = cp.execFileSync('git', ['show', 'HEAD:index.html'], { maxBuffer: 1 << 28 }).toString();
const FILER = ['p1-css', 'p2-rad', 'p3-js', 'p4-js', 'p5-fiks', 't1', 't2', 't3', 't4', 't5'];
const re = /^@@@ FINN\n([\s\S]*?)\n@@@ SETT\n([\s\S]*?)\n@@@ SLUTT$/gm;
for (const f of FILER) {
  const patch = fs.readFileSync('docs/277/probe/' + f + '.txt', 'utf8');
  let m, n = 0; re.lastIndex = 0;
  while ((m = re.exec(patch))) {
    const antall = src.split(m[1]).length - 1;
    if (antall !== 1) { console.error(f + ' blokk ' + (n + 1) + ': ' + antall + ' treff'); process.exit(1); }
    src = src.split(m[1]).join(m[2]); n++;
  }
  console.log(f, n, 'blokker');
}
fs.writeFileSync(ut, src);
const naa = fs.readFileSync('index.html', 'utf8');
console.log('skrev', ut, src.length, 'tegn; arbeidskopien har', naa.length, '(forskjellen er den andre øktas endringer)');
