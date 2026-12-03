// 249: venter til suiten har skrevet docs/249/probe/alle-etter.json (maks ~9 min per kall).
import fs from 'node:fs';
const fil = 'docs/249/probe/alle-etter.json';
const slutt = Date.now() + 9 * 60 * 1000 + 20 * 1000;
while (Date.now() < slutt && !fs.existsSync(fil)) await new Promise(r => setTimeout(r, 3000));
console.log(fs.existsSync(fil) ? 'ferdig' : 'venter fortsatt');
