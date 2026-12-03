// 251: prøver den NYE ruten i serve-varmeplan.js uten å røre serveren som alt kjører på 4000.
// Starter en egen kopi av serveren på port 4251 i denne prosessen, spør den, og avslutter.
//   node docs/251/probe/server.cjs
process.env.PORT = '4251';
require('../../../serve-varmeplan.js');
const fs = require('fs');
const les = async sti => {
  const r = await fetch('http://127.0.0.1:4251' + sti);
  const t = await r.text();
  const tittel = (t.match(/<title>([^<]*)<\/title>/) || [])[1];
  return { sti, status: r.status, type: r.headers.get('content-type'), tegn: t.length, tittel,
    personvernsiden: /<h1>Personvernerklæring for Varmeplan<\/h1>/.test(t), appen: /id="auth-screen"/.test(t) };
};
setTimeout(async () => {
  const ut = [];
  for (const sti of ['/personvern', '/personvern/', '/personvern?x=1', '/personvern/index.html', '/', '/personvernx', '/icons/favicon.svg']) ut.push(await les(sti));
  // vercel.json: gyldig JSON og omskrivingen på plass
  const v = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
  const res = { ruter: ut, vercel: { rewrites: v.rewrites, redirects: v.redirects, headers: v.headers.map(h => h.source) } };
  fs.writeFileSync('docs/251/probe/server.json', JSON.stringify(res, null, 1));
  console.log(JSON.stringify(res, null, 1));
  process.exit(0);
}, 400);
