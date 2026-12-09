// 264: piksel-sammenligning av to PNG-er (dekodes i nettleseren).   node docs/264/probe/diff.mjs a.png b.png
import fs from 'node:fs';
import { openPage } from '../../198/probe/cdp.mjs';
const [a, b] = process.argv.slice(2).map(f => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64'));
const p = await openPage('about:blank');
const r = await p.eval(`(async () => { const les = u => new Promise((res, rej) => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const g = c.getContext('2d'); g.drawImage(i, 0, 0); res(g.getImageData(0, 0, c.width, c.height)); }; i.onerror = rej; i.src = u; });
  const A = await les(${JSON.stringify(a)}), B = await les(${JSON.stringify(b)});
  if (A.width !== B.width || A.height !== B.height) return { ulikStorrelse: [A.width, A.height, B.width, B.height] };
  let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, maks = 0;
  for (let i = 0; i < A.data.length; i += 4) { const d = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]));
    if (d) { n++; maks = Math.max(maks, d); const x = (i / 4) % A.width, y = Math.floor(i / 4 / A.width); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } }
  return { storrelse: [A.width, A.height], ulikePiksler: n, storsteAvvik: maks, omrade: n ? [x0, y0, x1, y1] : null }; })()`);
console.log(JSON.stringify(r));
await p.close(); process.exit(0);
