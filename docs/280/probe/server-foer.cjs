// 280: som docs/270/probe/server-ref.cjs (index.html fra en commit, resten fra disk), men MED /__dev-auth,
// så før-bildene kan tas innlogget (?dev) på koden fra før 280.
//   node -e ' require("./docs/280/probe/server-foer.cjs") ' 4282 ea3e0be
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const ROT = path.join(__dirname, '..', '..', '..');
const i = process.argv.findIndex(a => /^\d+$/.test(a) && a.length >= 4);
const PORT = +process.argv[i], REF = process.argv[i + 1] || 'HEAD';
if (!/^[0-9a-zA-Z._\/-]+$/.test(REF)) { console.error('ugyldig ref'); process.exit(1); }
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
const INDEX = cp.execFileSync('git', ['show', REF + ':index.html'], { cwd: ROT, maxBuffer: 1 << 28 });
http.createServer((req, res) => {
  let sti = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
  if (sti === '__dev-auth') sti = '.dev-auth.json';
  else if (sti === '' || !path.extname(sti)) sti = 'index.html';
  if (sti.includes('..')) { res.writeHead(404); res.end('nei'); return; }
  let buf;
  if (sti === 'index.html') buf = INDEX;
  else { try { buf = fs.readFileSync(path.join(ROT, sti)); } catch (e) { res.writeHead(404); res.end('Not found'); return; } }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(sti).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  res.end(buf);
}).listen(PORT, () => console.log(REF + ' (med dev-innlogging) → http://localhost:' + PORT));
