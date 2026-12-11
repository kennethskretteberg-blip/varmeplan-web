// 283: biter testen? Svarene fra tjeneren endres i fanen (fetch pakkes inn), og testen skal bli rød.
//   node -e ' import("./docs/283/probe/mutasjon.mjs") ' x <adresse>
import { openPage, sov } from '../../198/probe/cdp.mjs';
const bytt = (sti, fra, til) => `if (u === ${JSON.stringify(sti)}) { const t = await r.text(); if (!t.includes(${JSON.stringify(fra)})) throw new Error('mutasjonen traff ikke'); return new Response(t.replace(${JSON.stringify(fra)}, ${JSON.stringify(til)}), { headers: { 'content-type': r.headers.get('content-type') } }); }`;
const MUT = [
  ['ingen (kontroll: skal være grønn)', ''],
  ['manifestet: 192 på gammel adresse', bytt('/manifest.webmanifest', '/icons/v2/icon-192.png', '/icons/icon-192.png')],
  ['manifestet: ikon som ikke finnes', bytt('/manifest.webmanifest', '/icons/v2/icon-512.png', '/icons/v2/icon-513.png')],
  ['manifestet: ny id', bytt('/manifest.webmanifest', '"id": "/"', '"id": "/app"')],
  ['manifestet: ny start_url', bytt('/manifest.webmanifest', '/?kilde=app', '/')],
  ['index.html: favicon på gammel adresse', bytt('/', '/icons/v2/favicon.svg', '/icons/favicon.svg')],
  ['admin.html: favicon på gammel adresse', bytt('/admin.html', '/icons/v2/favicon.ico', '/icons/favicon.ico')],
  ['personvern: favicon på gammel adresse', bytt('/personvern', '/icons/v2/favicon-32.png', '/icons/favicon-32.png')],
  ['sw.js: ett ikon på gammel adresse', bytt('/sw.js', '/icons/v2/icon-192.png', '/icons/icon-192.png')],
  ['sw.js: ett ikon mangler', bytt('/sw.js', "  '/icons/v2/favicon-16.png',\n", '')],
  ['sw.js: icons/ er ikke programfil', bytt('/sw.js', "p.startsWith('/icons/')", "p.startsWith('/ikoner/')")],
  ['gammel adresse gir 404', "if (u === '/icons/icon-192.png') return new Response('nei', { status: 404 });"],
  ['gammel adresse har annet innhold', "if (u === '/icons/favicon.ico') return new Response('gammelt', { headers: { 'content-type': 'image/x-icon' } });"],
  ['ny adresse gir 404', "if (u === '/icons/v2/icon-maskable-512.png') return new Response('nei', { status: 404 });"],
];
let fanget = 0, hull = 0;
for (const [navn, js] of MUT) {
  const p = await openPage(process.argv[2] + '/');
  await sov(500);
  const r = await p.eval(`(async () => { const ekte = window.fetch; window.fetch = async (u, o) => { const r = await ekte(u, o); ${js} return r; }; const t = await _iconUrlRegressionTest283(); window.fetch = ekte; return { ok: t.ok, antall: t.results.length, rode: t.results.filter(x => !x.ok).map(x => x.name + ' [' + x.got + ']') }; })()`);
  await p.close();
  const bra = js ? !r.ok : r.ok;
  if (!bra) hull++; else if (js) fanget++;
  console.log((bra ? 'OK  ' : 'HULL') + ' ' + navn + ' → ' + (r.antall - r.rode.length) + '/' + r.antall + ' ' + r.rode.join(' | '));
}
console.log('fanget', fanget, 'av', MUT.length - 1, '· hull', hull);
process.exit(0);
