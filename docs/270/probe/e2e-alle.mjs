// 270: kjører ende-til-ende-prøvene fra 265–269 og nødbryter-prøven fra 270 etter hverandre (én om gangen —
// de er følsomme for last i nettleseren), og samler resultatet i docs/270/probe/e2e-alle.json.
//   node docs/270/probe/e2e-alle.mjs [første port]      (bruker seks porter fra og med den)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const P0 = Number(process.argv[2] || 4093);
const PROVER = [
  ['265 starter uten nett', 'docs/265/probe/e2e.mjs'],
  ['266 arbeide uten nett og synke', 'docs/266/probe/e2e.mjs'],
  ['267 velg versjon, to vinduer', 'docs/267/probe/e2e.mjs'],
  ['268 nye prosjekter uten nett', 'docs/268/probe/e2e.mjs'],
  ['269 panel, grense, utlogging', 'docs/269/probe/e2e.mjs'],
  ['270 nødbryteren', 'docs/270/probe/nodbryter.mjs'],
];
const ut = { start: new Date().toISOString(), prover: [] };
for (let i = 0; i < PROVER.length; i++) {
  const [navn, fil] = PROVER[i];
  const t0 = Date.now();
  let tekst = '';
  const kode = await new Promise(res => {
    const b = spawn('node', [fil, String(P0 + i)], { stdio: ['ignore', 'pipe', 'pipe'] });
    b.stdout.on('data', d => { tekst += d; }); b.stderr.on('data', d => { tekst += d; });
    b.on('exit', res);
  });
  const linjer = tekst.split('\n');
  const ok = linjer.filter(l => /^\s+ok\s/.test(l)).length;
  const rode = linjer.filter(l => /^\s+RØD\s/.test(l)).map(l => l.trim().slice(0, 300));
  const kastet = linjer.filter(l => /KASTET/.test(l)).map(l => l.slice(0, 300));
  const r = { navn, fil, port: P0 + i, kode, ok, rode, kastet, sek: Math.round((Date.now() - t0) / 1000) };
  ut.prover.push(r);
  console.log(`${navn}: ${ok}/${ok + rode.length}` + (rode.length ? '  RØDE: ' + JSON.stringify(rode) : '') + (kastet.length ? '  ' + kastet.join(' ') : '') + `  (${r.sek} s, kode ${kode})`);
  fs.writeFileSync('docs/270/probe/e2e-alle.json', JSON.stringify(ut, null, 1));
}
process.exit(ut.prover.every(p => !p.rode.length && !p.kastet.length && p.ok > 0) ? 0 : 1);
