// 270 (fra docs/264/probe/server-head.cjs): serverer en bestemt commit (git show <ref>:<fil>) på rota, for
// før-målingen mot HEAD fra FØR løpet. Filer som ikke finnes i committen (bilder o.l.) leses fra disk.
//   node docs/270/probe/server-ref.cjs 4099 ee7fe3e
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const ROT = path.join(__dirname, '..', '..', '..');
const REF = process.argv[3] || 'HEAD';
if (!/^[0-9a-zA-Z._\/-]+$/.test(REF)) { console.error('ugyldig ref'); process.exit(1); }
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
const cache = {};
const les = fil => { if (!(fil in cache)) { try { cache[fil] = cp.execFileSync('git', ['show', REF + ':' + fil], { cwd: ROT, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { cache[fil] = null; } } return cache[fil]; };
http.createServer((req, res) => {
  let sti = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
  if (sti === '__dev-auth') { res.writeHead(404); res.end('nei'); return; }
  if (sti === '__build.json') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ref: REF })); return; }
  if (sti === '' || !path.extname(sti)) sti = sti === 'personvern' ? 'personvern/index.html' : 'index.html';
  if (sti.includes('..')) { res.writeHead(404); res.end('nei'); return; }
  let buf = les(sti);
  if (buf == null) { try { buf = fs.readFileSync(path.join(ROT, sti)); } catch (e) { res.writeHead(404); res.end('Not found'); return; } }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(sti).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  res.end(buf);
}).listen(+(process.argv[2] || 4099), () => console.log(REF + ' → http://localhost:' + (process.argv[2] || 4099)));
