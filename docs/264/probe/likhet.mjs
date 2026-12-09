// 264: er filene i vendor/ de samme som sidene fikk fra CDN-ene før 264? Henter hver gamle adresse og sammenligner.
//   node docs/264/probe/likhet.mjs
import fs from 'node:fs';
import crypto from 'node:crypto';
const sha = b => crypto.createHash('sha256').update(b).digest('hex').slice(0, 16);
const J = 'https://cdn.jsdelivr.net/npm/';
const PAR = [
  [J + '@supabase/supabase-js@2', 'supabase-js-2.120.0/supabase.js', 'jsDelivr legger en kommentar foran (fjernes før sammenligning)'],
  [J + 'xlsx@0.18.5/dist/xlsx.full.min.js', 'xlsx-0.18.5/xlsx.full.min.js'],
  ['https://unpkg.com/jspdf@2.5.2/dist/jspdf.umd.min.js', 'jspdf-2.5.2/jspdf.umd.min.js'],
  [J + 'clipper-lib@6.4.2/clipper.js', 'clipper-lib-6.4.2/clipper.js'],
  [J + 'pdfjs-dist@3.11.174/build/pdf.min.js', 'pdfjs-dist-3.11.174/pdf.min.js'],
  [J + 'pdfjs-dist@3.11.174/build/pdf.worker.min.js', 'pdfjs-dist-3.11.174/pdf.worker.min.js'],
];
for (const [url, fil, merknad] of PAR) {
  let a = Buffer.from(await (await fetch(url)).arrayBuffer());
  if (merknad) a = Buffer.from(a.toString('utf8').replace(/^\/\*\*[\s\S]*?\*\/\n/, ''), 'utf8');
  const b = fs.readFileSync('vendor/' + fil);
  console.log(a.equals(b) ? 'LIK  ' : 'ULIK ', fil, a.length, b.length, sha(a), sha(b), merknad || '');
}
// three: +esm er en annen pakking av samme kilde. Sammenlign det som kan sammenlignes: REVISION og eksportnavnene.
const esm = await (await fetch(J + 'three@0.160.0/+esm')).text();
const lokal = fs.readFileSync('vendor/three-0.160.0/three.module.min.js', 'utf8');
const navn = t => { const m = t.match(/export\s*\{([^}]*)\}\s*;?\s*(\/\/.*)?\s*$/); return m ? m[1].split(',').map(x => x.trim().split(/\s+as\s+/).pop()).filter(Boolean).sort() : []; };
const A = navn(esm), B = navn(lokal);
console.log('three +esm:', esm.length, 'tegn,', A.length, 'eksporter · vendor:', lokal.length, 'tegn,', B.length, 'eksporter · bare i +esm:', A.filter(x => !B.includes(x)).join(',') || '–', '· bare i vendor:', B.filter(x => !A.includes(x)).join(',') || '–');
