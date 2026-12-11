// 283: ikonene til /icons/v2/ (kjørt én gang). Hver bytting må treffe nøyaktig så mange ganger som oppgitt.
//   node -e ' import("./docs/283/probe/endre.mjs") '
import fs from 'node:fs';
const FILER = ['favicon.svg', 'favicon.ico', 'favicon-16.png', 'favicon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];
const ut = {};
const bytt = (fil, par) => {
  let s = fs.readFileSync(fil, 'utf8');
  for (const [a, b, ant = 1] of par) {
    const n = s.split(a).length - 1;
    if (n !== ant) throw new Error(fil + ': ' + n + ' treff (ventet ' + ant + ') for ' + a.slice(0, 90));
    s = s.split(a).join(b);
  }
  ut[fil] = s;
};
bytt('manifest.webmanifest', [['"/icons/', '"/icons/v2/', 5]]);
bytt('admin.html', [['href="/icons/', 'href="/icons/v2/', 4]]);
bytt('personvern/index.html', [['href="/icons/', 'href="/icons/v2/', 2]]);
bytt('sw.js', [
  ["const SW_VERSION = '265-1'", "const SW_VERSION = '283-1'"],
  ["  '/icons/", "  '/icons/v2/", 8],
  ['271: ny logo, logo/ i fillista).', '271: ny logo, logo/ i fillista;\n// 283: ikonene ligger i icons/v2/).'],
]);
bytt('index.html', [
  ['href="/icons/', 'href="/icons/v2/', 4],
  ['<link rel="manifest" href="/manifest.webmanifest">', '<!-- 283: ikonene ligger i icons/v2/. Nytt bilde → NY mappe (v3), aldri nytt innhold på gammel adresse: installerte\n     apper merker ikke at et ikon er byttet når adressen er den samme. -->\n<link rel="manifest" href="/manifest.webmanifest">'],
  // testen 271: del B krever de nye adressene
  ["['/icons/icon-192.png', '/icons/icon-512.png', '/icons/icon-maskable-512.png', '/icons/favicon.svg'].every", "['/icons/v2/icon-192.png', '/icons/v2/icon-512.png', '/icons/v2/icon-maskable-512.png', '/icons/v2/favicon.svg'].every"],
  ["'/icons/icon-maskable-512.png', mask.length === 1 && mask[0] === '/icons/icon-maskable-512.png'", "'/icons/v2/icon-maskable-512.png', mask.length === 1 && mask[0] === '/icons/v2/icon-maskable-512.png'"],
  ["['/icons/favicon.svg', '/icons/favicon-32.png', '/icons/favicon.ico', '/icons/apple-touch-icon.png'].every", "['/icons/v2/favicon.svg', '/icons/v2/favicon-32.png', '/icons/v2/favicon.ico', '/icons/v2/apple-touch-icon.png'].every"],
  ['\nfunction _updateAuthUserBar() {', `
// ═══ 283 · APP-IKONET PÅ NYE ADRESSER — regresjon ═══
// Chrome og Edge kjenner et app-ikon på adressen. Derfor ligger ikonene i icons/v2/, og alle steder som bruker dem peker
// dit. De gamle adressene (icons/…) svarer fortsatt, med samme innhold. id og start_url i manifestet er uendret.
const _IKON_MAPPE = '/icons/v2/';
const _IKON_FILER = ['favicon.svg', 'favicon.ico', 'favicon-16.png', 'favicon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];
async function _iconUrlRegressionTest283() {
  const results = [];
  const check = (name, expected, cond, got) => results.push({ name, ok: !!cond, expected, got });
  const hent = async (sti) => { try { const r = await fetch(sti, { cache: 'no-store' }); return { ok: r.ok, type: r.headers.get('content-type') || '', buf: new Uint8Array(await r.arrayBuffer()) }; } catch (e) { return { ok: false, type: '', buf: new Uint8Array() }; } };
  const tekst = async (sti) => new TextDecoder().decode((await hent(sti)).buf);
  const like = (a, b) => a.length > 0 && a.length === b.length && a.every((v, i) => v === b[i]);

  // A — filene: ny og gammel adresse finnes, med samme innhold
  for (const fil of _IKON_FILER) {
    const ny = await hent(_IKON_MAPPE + fil), gml = await hent('/icons/' + fil);
    check('A: ' + fil + ' finnes på ny adresse', 'bilde', ny.ok && /^image\\//.test(ny.type), ny.type);
    check('A: ' + fil + ' svarer på den gamle adressen med samme innhold', 'likt', gml.ok && /^image\\//.test(gml.type) && like(ny.buf, gml.buf), gml.type + ' ' + gml.buf.length + ' / ' + ny.buf.length);
  }
  // B — hvert sted som bruker ikoner peker bare på den nye mappa, og på en fil som finnes
  const kjent = _IKON_FILER.map(f => _IKON_MAPPE + f);
  const sjekk = (hvor, adresser, min) => { const feil = adresser.filter(s => !kjent.includes(s)); check('B: ' + hvor + ' bruker bare de nye adressene', min + ' eller flere, alle i ' + _IKON_MAPPE, adresser.length >= min && feil.length === 0, feil.join(' ') || adresser.length + ' adresser'); };
  const lenkerI = (html) => Array.from(new DOMParser().parseFromString(html, 'text/html').querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]')).map(l => l.getAttribute('href'));
  let man = {}; try { man = JSON.parse(await tekst('/manifest.webmanifest')); } catch (e) {}
  sjekk('manifestet', (man.icons || []).map(i => i.src), 5);
  sjekk('index.html', lenkerI(await tekst('/')), 4);
  sjekk('admin.html', lenkerI(await tekst('/admin.html')), 4);
  sjekk('personvernsiden', lenkerI(await tekst('/personvern')), 2);
  const sw = await tekst('/sw.js');
  const filer = (((sw.match(/const FILER = \\[([\\s\\S]*?)\\];/) || [])[1] || '').match(/'[^']+'/g) || []).map(s => s.slice(1, -1));
  const swIkon = filer.filter(s => s.startsWith('/icons/'));
  sjekk('fillista i sw.js', swIkon, _IKON_FILER.length);
  check('B: fillista i sw.js har alle ikonene', 'alle', kjent.every(s => swIkon.includes(s)), kjent.filter(s => !swIkon.includes(s)).join(' ') || 'alle');
  check('B: sw.js regner den nye mappa som programfil', "p.startsWith('/icons/')", /p\\.startsWith\\('\\/icons\\/'\\)/.test(sw) && _IKON_MAPPE.startsWith('/icons/'), 'ok');
  // C — appen er den samme for Chrome: endres id eller start_url, blir den en ny app
  check('C: manifestets id er uendret', '/', man.id === '/', man.id);
  check('C: manifestets start_url og scope er uendret', '/?kilde=app og /', man.start_url === '/?kilde=app' && man.scope === '/', man.start_url + ' ' + man.scope);

  const allOk = results.every(r => r.ok);
  console[allOk ? 'log' : 'error'](\`_iconUrlRegressionTest283: \${allOk ? 'BESTÅTT' : 'FEILET'}\`, results);
  return { ok: allOk, results };
}

function _updateAuthUserBar() {`],
]);
// 265-prøven leste versjonen av workeren ordrett
bytt('docs/265/probe/e2e.mjs', [["a1sw.versjon === '265-1'", "a1sw.versjon === '283-1'"]]);
// Alt traff: skriv.
fs.mkdirSync('icons/v2', { recursive: true });
for (const f of FILER) fs.copyFileSync('icons/' + f, 'icons/v2/' + f);
for (const f of Object.keys(ut)) fs.writeFileSync(f, ut[f]);
console.log('endret', Object.keys(ut).join(', '), '·', FILER.length, 'ikoner kopiert');
