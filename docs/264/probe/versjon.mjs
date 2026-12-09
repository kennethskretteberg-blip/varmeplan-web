// 264: hvilken supabase-js-versjon gir «@2» hos jsDelivr i dag? Leser svarhodene og filtoppen.
//   node docs/264/probe/versjon.mjs
import crypto from 'node:crypto';
const u = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
const r = await fetch(u);
const b = Buffer.from(await r.arrayBuffer());
console.log('status', r.status, 'endelig URL', r.url);
for (const h of ['x-jsd-version', 'x-jsd-version-type', 'content-type', 'etag', 'cache-control']) console.log(h + ':', r.headers.get(h));
console.log('bytes', b.length, 'sha256', crypto.createHash('sha256').update(b).digest('hex'));
console.log('topp:', b.toString('utf8', 0, 300).replace(/\n/g, '\\n'));
const m = b.toString('utf8').match(/supabase-js-web\/([0-9][0-9A-Za-z.\-]*)/) || b.toString('utf8').match(/version\s*=\s*["']([0-9]+\.[0-9]+\.[0-9]+[^"']*)["']/);
console.log('versjon i fila:', m && m[1]);
const reg = await (await fetch('https://data.jsdelivr.com/v1/packages/npm/@supabase/supabase-js/resolved?specifier=2')).json();
console.log('jsDelivr løser @2 til:', JSON.stringify(reg));
for (const p of ['clipper-lib@6.4.2', 'three@0.160.0', 'pdfjs-dist@3.11.174', 'jspdf@2.5.2', 'xlsx@0.18.5']) {
  const j = await (await fetch('https://data.jsdelivr.com/v1/packages/npm/' + p + '?structure=flat')).json();
  const f = (j.files || []).map(x => x.name).filter(n => /licen[cs]e|copying|notice/i.test(n) && n.split('/').length <= 2);
  console.log(p, 'standardfil:', j.default, 'lisensfiler:', f.join(' '));
}
