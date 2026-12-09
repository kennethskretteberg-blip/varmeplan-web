// 264: serverer HEAD (git show HEAD:<fil>) på rota, for før-målingen. Filer som ikke finnes i HEAD (bilder o.l. som
// ikke er endret) leses fra disk. En HEAD-kopi i en undermappe duger ikke: PDF-en henter produktbildene med
// sti regnet fra siden, og ble to bilder kortere.
//   node docs/264/probe/server-head.cjs 4065
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const ROT = path.join(__dirname, '..', '..', '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
const cache = {};
const head = fil => { if (!(fil in cache)) { try { cache[fil] = cp.execFileSync('git', ['show', 'HEAD:' + fil], { cwd: ROT, maxBuffer: 1 << 28 }); } catch (e) { cache[fil] = null; } } return cache[fil]; };
http.createServer((req, res) => {
  let sti = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
  if (sti === '__dev-auth') { res.writeHead(404); res.end('nei'); return; }
  if (sti === '' || !path.extname(sti)) sti = sti === 'personvern' ? 'personvern/index.html' : 'index.html';
  if (sti.includes('..')) { res.writeHead(404); res.end('nei'); return; }
  let buf = head(sti);
  if (buf == null) { try { buf = fs.readFileSync(path.join(ROT, sti)); } catch (e) { res.writeHead(404); res.end('Not found'); return; } }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(sti).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  res.end(buf);
}).listen(+(process.argv[2] || 4065), () => console.log('HEAD → http://localhost:' + (process.argv[2] || 4065)));
