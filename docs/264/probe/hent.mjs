// 264: henter bibliotekene og skriftene ÉN gang og legger dem i vendor/. Kjøres for hånd ved oppgradering:
//   node docs/264/probe/hent.mjs
// Ingenting her kjøres av appen. Skriptet skriver vendor/** og vendor/INNHOLD.json (kilde, bytes, sha256).
// Oppgradering: endre versjonen i LISTA under (mappenavnet følger med), kjør skriptet, bytt stien i koden
// (se CLAUDE.md «Bibliotekene i vendor/»), slett den gamle mappa.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const UT = 'vendor';
const JSD = 'https://cdn.jsdelivr.net/npm/';
const SUPABASE = '2.120.0';   // det «@2» ga hos jsDelivr 09.12.2026 (svarhodet x-jsd-version)

// [kilde, mål under vendor/, valgfri omskriving]
const LISTA = [
  [JSD + `@supabase/supabase-js@${SUPABASE}/dist/umd/supabase.js`, `supabase-js-${SUPABASE}/supabase.js`],
  [JSD + `@supabase/supabase-js@${SUPABASE}/LICENSE`, `supabase-js-${SUPABASE}/LICENSE`],
  [JSD + 'xlsx@0.18.5/dist/xlsx.full.min.js', 'xlsx-0.18.5/xlsx.full.min.js'],
  [JSD + 'xlsx@0.18.5/LICENSE', 'xlsx-0.18.5/LICENSE'],
  ['https://unpkg.com/jspdf@2.5.2/dist/jspdf.umd.min.js', 'jspdf-2.5.2/jspdf.umd.min.js'],
  [JSD + 'jspdf@2.5.2/LICENSE', 'jspdf-2.5.2/LICENSE'],
  [JSD + 'clipper-lib@6.4.2/clipper.js', 'clipper-lib-6.4.2/clipper.js'],
  ['https://www.boost.org/LICENSE_1_0.txt', 'clipper-lib-6.4.2/LICENSE'],
  [JSD + 'pdfjs-dist@3.11.174/build/pdf.min.js', 'pdfjs-dist-3.11.174/pdf.min.js'],
  [JSD + 'pdfjs-dist@3.11.174/build/pdf.worker.min.js', 'pdfjs-dist-3.11.174/pdf.worker.min.js'],
  [JSD + 'pdfjs-dist@3.11.174/LICENSE', 'pdfjs-dist-3.11.174/LICENSE'],
  [JSD + 'three@0.160.0/build/three.module.min.js', 'three-0.160.0/three.module.min.js'],
  // OrbitControls importerer fra «three» (et bart navn nettleseren ikke kan slå opp). Den ENE linja
  // skrives om til nabofila. Alt annet er uendret.
  [JSD + 'three@0.160.0/examples/jsm/controls/OrbitControls.js', 'three-0.160.0/OrbitControls.js',
    t => { const n = t.replace(/from\s+'three';/, "from './three.module.min.js';"); if (n === t) throw new Error('fant ikke import-linja i OrbitControls'); return n; }],
  [JSD + 'three@0.160.0/LICENSE', 'three-0.160.0/LICENSE'],
];
const GH = 'https://raw.githubusercontent.com/google/fonts/main/ofl/';
const SKRIFTER = [
  // [css-fil, Google Fonts-spørring (NØYAKTIG den sidene brukte før 264), lisenser]
  ['fonts-1/fonts.css', 'family=Inter:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&family=Space+Grotesk:wght@400;500;700&display=swap',
    [['inter', 'OFL-Inter.txt'], ['ibmplexmono', 'OFL-IBM-Plex-Mono.txt'], ['spacegrotesk', 'OFL-Space-Grotesk.txt']]],
  ['fonts-1/admin.css', 'family=DM+Sans:opsz,wght@9..40,300;9..40,400;9..40,500;9..40,600&family=DM+Mono:wght@400;500&family=Syne:wght@700;800&display=swap',
    [['dmsans', 'OFL-DM-Sans.txt'], ['dmmono', 'OFL-DM-Mono.txt'], ['syne', 'OFL-Syne.txt']]],
];
// Google svarer med woff2 og unicode-range bare til nyere nettlesere.
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const innhold = [];
async function hent(url, somTekst) {
  const r = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!r.ok) throw new Error(r.status + ' ' + url);
  return somTekst ? await r.text() : Buffer.from(await r.arrayBuffer());
}
function skriv(rel, buf, kilde, merknad) {
  const f = path.join(UT, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, buf);
  innhold.push({ fil: rel, kilde, bytes: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex'), ...(merknad ? { merknad } : {}) });
}

for (const [url, rel, om] of LISTA) {
  if (om) { const t = await hent(url, true); skriv(rel, Buffer.from(om(t), 'utf8'), url, 'én import-linje skrevet om'); }
  else skriv(rel, await hent(url), url);
  console.log('ok', rel);
}

for (const [cssRel, q, lisenser] of SKRIFTER) {
  const kilde = 'https://fonts.googleapis.com/css2?' + q;
  const css = await hent(kilde, true);
  // Hver blokk: /* delsett */ @font-face { … }
  const blokker = [...css.matchAll(/\/\*\s*([^*]+?)\s*\*\/\s*@font-face\s*\{([^}]*)\}/g)].map(m => ({ delsett: m[1], kropp: m[2] }));
  if (!blokker.length) throw new Error('ingen @font-face i svaret for ' + q);
  const felt = (k, n) => { const m = k.match(new RegExp(n + ':\\s*([^;]+);')); return m ? m[1].trim() : ''; };
  // Samme fil brukt for flere vekter = variabel skrift → ett filnavn uten vekt.
  const vekter = {};
  for (const b of blokker) { b.url = b.kropp.match(/url\((https:[^)]+)\)/)[1]; (vekter[b.url] = vekter[b.url] || new Set()).add(felt(b.kropp, 'font-weight')); }
  const navn = {};
  for (const b of blokker) {
    if (navn[b.url]) continue;
    const fam = felt(b.kropp, 'font-family').replace(/['"]/g, '').toLowerCase().replace(/\s+/g, '-');
    const variabel = vekter[b.url].size > 1 || /\s/.test(felt(b.kropp, 'font-weight'));
    navn[b.url] = fam + '-' + b.delsett + (variabel ? '' : '-' + felt(b.kropp, 'font-weight')) + '.woff2';
    if (Object.values(navn).filter(x => x === navn[b.url]).length > 1) throw new Error('to filer fikk samme navn: ' + navn[b.url]);
    skriv(path.join(path.dirname(cssRel), navn[b.url]), await hent(b.url), b.url);
  }
  let ut = '/* 264: skriftene serveres herfra, ikke fra Google Fonts. Laget av docs/264/probe/hent.mjs fra\n   css2?' + q + '\n   Blokkene (vekt, unicode-range, font-display) er uendret. Bare url() peker hit. Lisens: OFL-*.txt i samme mappe. */\n';
  for (const b of blokker) ut += '/* ' + b.delsett + ' */\n@font-face {' + b.kropp.replace(b.url, navn[b.url]) + '}\n';
  skriv(cssRel, Buffer.from(ut, 'utf8'), kilde, 'url() skrevet om til lokale filer');
  for (const [mappe, fil] of lisenser) skriv(path.join(path.dirname(cssRel), fil), await hent(GH + mappe + '/OFL.txt'), GH + mappe + '/OFL.txt');
  console.log('ok', cssRel, blokker.length, 'blokker,', Object.keys(navn).length, 'filer');
}

fs.writeFileSync(path.join(UT, 'INNHOLD.json'), JSON.stringify({ hentet: new Date().toISOString().slice(0, 10), filer: innhold }, null, 1) + '\n');
console.log('filer:', innhold.length, 'bytes:', innhold.reduce((s, x) => s + x.bytes, 0));
