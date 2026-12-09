// Varmeplan service worker (065, bygget om i 265).
//
// HOVEDREGEL (065, og den står): med nett får brukeren ALLTID nyeste versjon. Appen endres flere
// ganger om dagen, og en worker som serverte en lagret index.html, ville gitt gårsdagens kode.
//
// 265 legger til én ting: på maskiner der brukeren har tatt med minst ett prosjekt («Ta med
// offline»), tas det vare på en kopi av programmet, så Varmeplan kan starte uten nett.
//
//   - Kopien lages BARE når appen har slått offline på (meldingen 'vp-offline', on: true).
//     Bryteren ER cachen: finnes cachen CACHE, er offline på. Finnes den ikke, gjør denne fila
//     nøyaktig det 065 gjorde: bare navigasjon, nett først, og «trenger internett»-siden når
//     nettet mangler. Ingenting lagres.
//   - Nett først, alltid. Kopien brukes bare når nettet mangler eller ikke svarer innen
//     NETT_VENT_MS. Hvert vellykket svar bytter kopien.
//   - Bare egne filer: navigasjon til appen (/), vendor/, produktbilder/, icons/,
//     varmeplan-3d.js og manifestet. Supabase, karttjenesten, tolkemotoren og Kartverket ligger
//     på andre adresser og går urørt forbi (sjekken på `origin` under). De caches aldri.
//   - Kundens sider (?kunde=, ?present=, ?embed=, ?invite=, &forslag=) får aldri kopien.
//   - install → skipWaiting(), activate → clients.claim(): ny worker tar over med en gang.
//   - NØDBRYTER: ligger fila /sw-av.txt på serveren med teksten VARMEPLAN-SW-AV, sletter
//     workeren alle cacher og avregistrerer seg selv. Se docs/265/RAPPORT.md.
//
// Ny fil i vendor/ (se CLAUDE.md, «Oppgradere et bibliotek»): bytt stien i FILER under.

const SW_VERSION = '265-1';
const CACHE = 'varmeplan-offline-v1';
const NETT_VENT_MS = 8000;
const AV_FIL = '/sw-av.txt';
const AV_MERKE = 'VARMEPLAN-SW-AV';

// Det programmet trenger for å starte og lage PDF/Excel uten nett. Hentes når offline slås på.
const FILER = [
  '/',
  '/manifest.webmanifest',
  '/varmeplan-3d.js',
  '/vendor/supabase-js-2.120.0/supabase.js',
  '/vendor/xlsx-0.18.5/xlsx.full.min.js',
  '/vendor/jspdf-2.5.2/jspdf.umd.min.js',
  '/vendor/clipper-lib-6.4.2/clipper.js',
  '/vendor/pdfjs-dist-3.11.174/pdf.min.js',
  '/vendor/pdfjs-dist-3.11.174/pdf.worker.min.js',
  '/vendor/three-0.160.0/three.module.min.js',
  '/vendor/three-0.160.0/OrbitControls.js',
  '/vendor/fonts-1/fonts.css',
  '/vendor/fonts-1/ibm-plex-mono-cyrillic-ext-400.woff2',
  '/vendor/fonts-1/ibm-plex-mono-cyrillic-400.woff2',
  '/vendor/fonts-1/ibm-plex-mono-symbols2-400.woff2',
  '/vendor/fonts-1/ibm-plex-mono-vietnamese-400.woff2',
  '/vendor/fonts-1/ibm-plex-mono-latin-ext-400.woff2',
  '/vendor/fonts-1/ibm-plex-mono-latin-400.woff2',
  '/vendor/fonts-1/ibm-plex-mono-cyrillic-ext-500.woff2',
  '/vendor/fonts-1/ibm-plex-mono-cyrillic-500.woff2',
  '/vendor/fonts-1/ibm-plex-mono-symbols2-500.woff2',
  '/vendor/fonts-1/ibm-plex-mono-vietnamese-500.woff2',
  '/vendor/fonts-1/ibm-plex-mono-latin-ext-500.woff2',
  '/vendor/fonts-1/ibm-plex-mono-latin-500.woff2',
  '/vendor/fonts-1/inter-cyrillic-ext.woff2',
  '/vendor/fonts-1/inter-cyrillic.woff2',
  '/vendor/fonts-1/inter-greek-ext.woff2',
  '/vendor/fonts-1/inter-greek.woff2',
  '/vendor/fonts-1/inter-vietnamese.woff2',
  '/vendor/fonts-1/inter-latin-ext.woff2',
  '/vendor/fonts-1/inter-latin.woff2',
  '/vendor/fonts-1/space-grotesk-vietnamese.woff2',
  '/vendor/fonts-1/space-grotesk-latin-ext.woff2',
  '/vendor/fonts-1/space-grotesk-latin.woff2',
  '/produktbilder/ecomat.jpg',
  '/produktbilder/flexfoil.jpg',
  '/produktbilder/infloor.jpg',
  '/produktbilder/insnow-300t-matte.jpg',
  '/produktbilder/insnow-kabel.jpg',
  '/produktbilder/underlagsplate-cva54206.jpg',
  '/icons/favicon.svg',
  '/icons/favicon-32.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

// Er offline slått på? Svaret huskes i minnet mens workeren lever. `null` = ikke lest ennå.
let paaKjent = null;
function erPaa() {
  if (paaKjent !== null) return Promise.resolve(paaKjent);
  return caches.has(CACHE).then((v) => { paaKjent = !!v; return paaKjent; }).catch(() => { paaKjent = false; return false; });
}
erPaa();

// Hvilke faner fikk programmet fra kopien (nettet manglet)? Appen spør med 'vp-status'.
const fraKopi = new Set();

self.addEventListener('install', () => { self.skipWaiting(); });

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));   // bare gamle navn — ikke den gjeldende
    } catch (e) { /* ingen cache-API: ingenting å rydde */ }
    await self.clients.claim();
    await sjekkNodbryter();
  })());
});

// ── Nødbryteren ─────────────────────────────────────────────────────────────────────────────
// Svaret må inneholde merket: en tjener som svarer med appens HTML for ukjente adresser, skal
// ikke kunne slå workeren av ved et uhell.
async function sjekkNodbryter() {
  try {
    const r = await fetch(AV_FIL, { cache: 'no-store' });
    if (!r.ok) return false;
    const t = await r.text();
    if (t.indexOf(AV_MERKE) === -1) return false;
  } catch (e) { return false; }   // uten nett: ingen beskjed om å slå av
  try { const keys = await caches.keys(); await Promise.all(keys.map((k) => caches.delete(k))); } catch (e) {}
  paaKjent = false;
  try { await self.registration.unregister(); } catch (e) {}
  try { (await self.clients.matchAll()).forEach((c) => c.postMessage({ type: 'vp-sw-av' })); } catch (e) {}
  return true;
}

// ── Meldinger fra appen ─────────────────────────────────────────────────────────────────────
async function slaaPaa() {
  if (await sjekkNodbryter()) return { ok: false, grunn: 'nodbryter' };
  const cache = await caches.open(CACHE);
  paaKjent = true;
  const feil = [];
  let antall = 0;
  await Promise.all(FILER.map(async (sti) => {
    try {
      const r = await fetch(sti, { cache: 'no-store' });
      if (!kanLagres(r)) { feil.push(sti + ' (' + r.status + ')'); return; }
      await cache.put(sti, r);
      antall++;
    } catch (e) { feil.push(sti + ' (' + (e && e.message) + ')'); }
  }));
  // Uten selve programmet er kopien verdiløs — da er offline ikke på.
  if (!(await cache.match('/'))) { await caches.delete(CACHE); paaKjent = false; return { ok: false, grunn: 'ingen-kopi', feil }; }
  return { ok: true, antall, av: FILER.length, feil };
}
async function slaaAv() {
  try { await caches.delete(CACHE); } catch (e) {}
  paaKjent = false;
  return { ok: true };
}
async function status(klientId) {
  const paa = await erPaa();
  let etag = null, lagret = null;
  if (paa) {
    try {
      const k = await (await caches.open(CACHE)).match('/');
      if (k) { etag = merkeAv(k); lagret = k.headers.get('date'); }
    } catch (e) {}
  }
  return { ok: true, versjon: SW_VERSION, paa, fraKopi: fraKopi.has(klientId), etag, lagret };
}
self.addEventListener('message', (event) => {
  const m = event.data || {};
  const port = event.ports && event.ports[0];
  const svar = (p) => p.then((r) => { if (port) port.postMessage(r); }).catch((e) => { if (port) port.postMessage({ ok: false, grunn: String(e && e.message || e) }); });
  if (m.type === 'vp-offline') event.waitUntil(svar(m.on ? slaaPaa() : slaaAv()));
  else if (m.type === 'vp-status') event.waitUntil(svar(status(event.source && event.source.id)));
});

// ── Hjelpere ────────────────────────────────────────────────────────────────────────────────
// Versjonsmerket for et svar: ETag, ellers Last-Modified. Brukes av «Ny versjon er klar».
function merkeAv(res) { return res.headers.get('etag') || res.headers.get('last-modified') || null; }
// Bare hele, vanlige svar fra egen adresse lagres. Et omdirigert svar kan ikke brukes til navigasjon.
function kanLagres(res) { return !!res && res.status === 200 && res.type === 'basic' && !res.redirected; }
// Navigasjon til selve appen? (admin.html, /personvern og andre sider får aldri kopien.)
function erAppSide(url) { return url.pathname === '/' || url.pathname === '/index.html'; }
function erKundeflate(url) {
  const q = url.searchParams;
  return q.has('kunde') || q.has('present') || q.has('embed') || q.has('invite') || q.has('forslag');
}
function erProgramfil(url) {
  const p = url.pathname;
  return p.startsWith('/vendor/') || p.startsWith('/produktbilder/') || p.startsWith('/icons/')
    || p === '/varmeplan-3d.js' || p === '/manifest.webmanifest';
}
// Nett først. Har vi en kopi, venter vi ikke lenger enn NETT_VENT_MS på nettet.
function hentMedFrist(request, ms) {
  if (!ms) return fetch(request);
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('tidsfrist')), ms);
    fetch(request).then((r) => { clearTimeout(t); resolve(r); }, (e) => { clearTimeout(t); reject(e); });
  });
}

const OFFLINE_HTML = `<!DOCTYPE html>
<html lang="nb"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Varmeplan</title>
<style>
  html,body{height:100%;margin:0;background:#0d0e10;color:#eef0f4;font-family:'Space Grotesk',system-ui,sans-serif}
  .boks{min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;text-align:center}
  .logo{font-size:30px;font-weight:800;color:#22d3ee;letter-spacing:-.01em}
  p{color:#9097a8;max-width:420px;line-height:1.5;margin:0}
  button{margin-top:8px;background:#22d3ee;color:#0d0e10;border:0;border-radius:8px;padding:11px 24px;font-size:15px;font-weight:600;cursor:pointer}
</style></head>
<body><div class="boks">
  <div class="logo">Varmeplan</div>
  <p>Varmeplan trenger internett. Prosjektene ligger trygt i skyen, men kan ikke åpnes uten nett.</p>
  <button onclick="location.reload()">Prøv igjen</button>
</div></body></html>`;
function trengerInternett() {
  return new Response(OFFLINE_HTML, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}

// ── Navigasjon ──────────────────────────────────────────────────────────────────────────────
async function navigasjon(event) {
  const request = event.request;
  const url = new URL(request.url);
  const paa = await erPaa();
  // Offline ikke slått på, eller en annen side enn appen: nøyaktig som 065.
  if (!paa || !erAppSide(url) || erKundeflate(url)) {
    try { return await fetch(request); } catch (e) { return trengerInternett(); }
  }
  event.waitUntil(sjekkNodbryter());
  const cache = await caches.open(CACHE);
  const kopi = await cache.match('/');
  const nett = fetch(request);
  // Svaret fra nettet bytter kopien, også når det kommer etter at vi ga opp å vente.
  const lagre = nett.then(async (r) => { if (kanLagres(r) && paaKjent) await cache.put('/', r.clone()); return r; });
  event.waitUntil(lagre.catch(() => {}));
  try {
    const r = await (kopi ? new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('tidsfrist')), NETT_VENT_MS);
      lagre.then((x) => { clearTimeout(t); resolve(x); }, (e) => { clearTimeout(t); reject(e); });
    }) : lagre);
    if (event.resultingClientId) fraKopi.delete(event.resultingClientId);
    return r;
  } catch (e) {
    if (kopi) { if (event.resultingClientId) fraKopi.add(event.resultingClientId); return kopi; }
    return trengerInternett();
  }
}

// ── Programfiler (vendor/, produktbilder/, icons/, varmeplan-3d.js) ─────────────────────────
async function programfil(event) {
  const request = event.request;
  if (!(await erPaa())) return fetch(request);
  const cache = await caches.open(CACHE);
  const kopi = await cache.match(request, { ignoreSearch: true });
  try {
    const r = await hentMedFrist(request, kopi ? NETT_VENT_MS : 0);
    if (kanLagres(r) && paaKjent) event.waitUntil(cache.put(new URL(request.url).pathname, r.clone()).catch(() => {}));
    return r;
  } catch (e) {
    if (kopi) return kopi;
    throw e;
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.mode === 'navigate') { event.respondWith(navigasjon(event)); return; }
  // Alt annet: urørt forbi, med ett unntak — programmets egne filer NÅR offline er slått på.
  if (paaKjent === false) return;                                   // ikke slått på: som 065
  if (request.method !== 'GET') return;
  let url; try { url = new URL(request.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;                  // Supabase, kart, tolkemotor: aldri via cache
  if (!erProgramfil(url)) return;
  event.respondWith(programfil(event));
});
