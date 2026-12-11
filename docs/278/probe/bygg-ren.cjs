// 278: en annen økt (277) endrer index.html i samme arbeidskopi samtidig. Denne bygger
// «HEAD + bare 278» i docs/278/probe/ren/index.html, så 278 kan prøves og committes for seg.
//   node -e ' require("./docs/278/probe/bygg-ren.cjs") '            → skriver ren/index.html
//   node -e ' require("./docs/278/probe/bygg-ren.cjs") ' x tjener 4279 → og serverer den (resten fra HEAD/disk)
const fs = require('fs'), path = require('path'), cp = require('child_process'), http = require('http');
const ROT = path.join(__dirname, '..', '..', '..');
const UT = path.join(__dirname, 'ren', 'index.html');
let src = cp.execFileSync('git', ['show', 'HEAD:index.html'], { cwd: ROT, maxBuffer: 1 << 28 }).toString('utf8');
const re = /^@@@ FINN\n([\s\S]*?)\n@@@ SETT\n([\s\S]*?)\n@@@ SLUTT$/gm;
let n = 0;
for (const p of ['p1.patch', 'p2.patch', 'p3.patch']) {
  const patch = fs.readFileSync(path.join(__dirname, p), 'utf8');
  let m; re.lastIndex = 0;
  while ((m = re.exec(patch))) {
    const antall = src.split(m[1]).length - 1;
    if (antall !== 1) { console.error(p + ': fant ' + antall + ' treff for:\n' + m[1].slice(0, 200)); process.exit(1); }
    src = src.split(m[1]).join(m[2]); n++;
  }
}
fs.mkdirSync(path.dirname(UT), { recursive: true });
fs.writeFileSync(UT, src);
console.log('brukte', n, 'blokker på HEAD →', UT, src.length, 'tegn');
if (process.argv[2] === 'tjener') {
  const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
    '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
  const cache = {};
  const les = fil => { if (!(fil in cache)) { try { cache[fil] = cp.execFileSync('git', ['show', 'HEAD:' + fil], { cwd: ROT, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { cache[fil] = null; } } return cache[fil]; };
  const ren = Buffer.from(src, 'utf8');
  http.createServer((req, res) => {
    let sti = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
    if (sti === '__dev-auth') { res.writeHead(404); res.end('nei'); return; }
    if (sti === '__build.json') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ref: 'HEAD + 278' })); return; }
    if (sti === '' || !path.extname(sti)) sti = sti === 'personvern' ? 'personvern/index.html' : 'index.html';
    if (sti.includes('..')) { res.writeHead(404); res.end('nei'); return; }
    let buf = sti === 'index.html' ? ren : les(sti);
    if (buf == null) { try { buf = fs.readFileSync(path.join(ROT, sti)); } catch (e) { res.writeHead(404); res.end('Not found'); return; } }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(sti).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(buf);
  }).listen(+(process.argv[3] || 4279), () => console.log('HEAD + 278 → http://localhost:' + (process.argv[3] || 4279)));
}
