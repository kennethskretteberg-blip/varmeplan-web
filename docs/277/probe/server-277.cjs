// 277: som docs/264/probe/server-head.cjs (HEAD på rota), men index.html er «HEAD + bare 277»
// (docs/277/probe/index-277.html, bygget av bygg.mjs). Brukt fordi arbeidskopien også hadde en annen økts
// usjekkede endringer (278).   node -e ' require("./docs/277/probe/server-277.cjs") ' 4077
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const ROT = path.join(__dirname, '..', '..', '..');
const PORT = +(process.argv[2] || process.argv[1]) || 4077;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
const cache = {};
const head = fil => { if (!(fil in cache)) { try { cache[fil] = cp.execFileSync('git', ['show', 'HEAD:' + fil], { cwd: ROT, maxBuffer: 1 << 28 }); } catch (e) { cache[fil] = null; } } return cache[fil]; };
http.createServer((req, res) => {
  let sti = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
  if (sti === '__dev-auth') { res.writeHead(404); res.end('nei'); return; }
  if (sti === '' || !path.extname(sti)) sti = sti === 'personvern' ? 'personvern/index.html' : 'index.html';
  if (sti.includes('..')) { res.writeHead(404); res.end('nei'); return; }
  let buf = sti === 'index.html' ? fs.readFileSync(path.join(__dirname, 'index-277.html')) : head(sti);
  if (buf == null) { try { buf = fs.readFileSync(path.join(ROT, sti)); } catch (e) { res.writeHead(404); res.end('Not found'); return; } }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(sti).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  res.end(buf);
}).listen(PORT, () => console.log('HEAD + 277 → http://localhost:' + PORT));
