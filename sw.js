// Varmeplan service worker (065, bygget om i 265; 271: ny logo, logo/ i fillista;
// 283: ikonene ligger i icons/v2/).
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
//   - Bare egne filer: navigasjon til appen (/), vendor/, produktbilder/, icons/, logo/,
//     varmeplan-3d.js og manifestet. Supabase, karttjenesten, tolkemotoren og Kartverket ligger
//     på andre adresser og går urørt forbi (sjekken på `origin` under). De caches aldri.
//   - Kundens sider (?kunde=, ?present=, ?embed=, ?invite=, &forslag=) får aldri kopien.
//   - install → skipWaiting(), activate → clients.claim(): ny worker tar over med en gang.
//   - NØDBRYTER: ligger fila /sw-av.txt på serveren med teksten VARMEPLAN-SW-AV, sletter
//     workeren alle cacher og avregistrerer seg selv. Se docs/265/RAPPORT.md.
//
// Ny fil i vendor/ (se CLAUDE.md, «Oppgradere et bibliotek»): bytt stien i FILER under.

const SW_VERSION = '283-1';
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
  '/icons/v2/favicon.svg',
  '/icons/v2/favicon-32.png',
  '/icons/v2/icon-192.png',
  '/icons/v2/icon-512.png',
  '/icons/v2/favicon.ico',
  '/icons/v2/favicon-16.png',
  '/icons/v2/apple-touch-icon.png',
  '/icons/v2/icon-maskable-512.png',
  '/logo/light_med-undertekst.svg',
  '/logo/light_uten-undertekst.svg',
  '/logo/dark_med-undertekst.svg',
  '/logo/dark_uten-undertekst.svg',
  '/logo/light_ikon.svg',
  '/logo/dark_ikon.svg',
  '/logo/light_uten-undertekst_1200px.png',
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
  return p.startsWith('/vendor/') || p.startsWith('/produktbilder/') || p.startsWith('/icons/') || p.startsWith('/logo/')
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

// 271: logoen (mørk variant, uten undertekst) står INNE i siden som SVG. Siden vises når nettet mangler, og uten
// «Ta med offline» finnes det ingen kopi av /logo/ å hente bildet fra.
const OFFLINE_HTML = `<!DOCTYPE html>
<html lang="nb"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Varmeplan</title>
<style>
  html,body{height:100%;margin:0;background:#0d0e10;color:#eef0f4;font-family:'Space Grotesk',system-ui,sans-serif}
  .boks{min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;text-align:center}
  .logo{width:280px;max-width:100%;height:auto;display:block}
  p{color:#9097a8;max-width:420px;line-height:1.5;margin:0}
  button{margin-top:8px;background:#22d3ee;color:#0d0e10;border:0;border-radius:8px;padding:11px 24px;font-size:15px;font-weight:600;cursor:pointer}
</style></head>
<body><div class="boks">
  <svg role="img" aria-label="Varmeplan" class="logo" xmlns="http://www.w3.org/2000/svg" width="639" height="118" viewBox="0 0 639 118"><g transform="translate(20 20) scale(0.7275390625)"><rect x="2" y="2" width="96" height="96" rx="16" fill="none" stroke="white" stroke-width="3"/><path d="M25 28 H64 A11 11 0 0 1 64 50 H36 A11 11 0 0 0 36 72 H75" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round"/><circle cx="25" cy="28" r="5.8" fill="#F2A541"/></g><g fill="#FFFFFF" transform="translate(112.75390625 92.75390625) scale(0.048828125 -0.048828125)"><path transform="translate(0 0)" d="M532 0H924L1436 1490H1105L872 765C829 623 783 463 731 280C677 463 630 623 585 765L344 1490H9Z"/><path transform="translate(1445 0)" d="M427 -18C589 -18 680 46 736 149H740V0H1028V716C1028 942 862 1078 573 1078C283 1078 111 940 98 722H375C382 803 454 859 564 859C672 859 737 805 737 727V720C737 652 669 643 476 624C256 604 64 536 64 298C64 87 216 -18 427 -18ZM509 187C410 187 346 231 346 306C346 390 426 429 527 444C622 459 705 473 739 492V386C739 272 651 187 509 187Z"/><path transform="translate(2577 0)" d="M104 0H399V572C399 731 488 815 609 815C659 815 714 811 736 810V1061C712 1062 683 1063 649 1063C510 1063 430 1003 391 876H388V1056H104Z"/><path transform="translate(3341 0)" d="M104 0H399V623C399 759 483 835 588 835C691 835 763 764 763 654V0H1047V636C1047 754 1118 835 1232 835C1333 835 1411 773 1411 646V0H1705V700C1705 942 1554 1078 1351 1078C1198 1078 1068 1001 1013 872C969 1001 850 1078 708 1078C574 1078 451 1009 388 866V1056H104Z"/><path transform="translate(5151 0)" d="M586 -24C842 -24 1046 122 1085 332H816C789 250 710 197 595 197C440 197 350 298 345 454H1096V533C1096 855 887 1080 576 1080C273 1080 58 849 58 527C58 206 266 -24 586 -24ZM347 642C363 774 450 856 582 856C715 856 803 774 818 642Z"/><path transform="translate(6301 0)" d="M104 -418H399V158H402C463 39 570 -22 709 -22C985 -22 1166 198 1166 529C1166 853 981 1078 711 1078C574 1078 463 1023 398 913H395V1056H104ZM633 218C484 218 385 340 385 529C385 717 484 840 633 840C776 840 869 727 869 529C869 331 776 218 633 218Z"/><path transform="translate(7525 0)" d="M399 1490H104V0H399Z"/><path transform="translate(8028 0)" d="M427 -18C589 -18 680 46 736 149H740V0H1028V716C1028 942 862 1078 573 1078C283 1078 111 940 98 722H375C382 803 454 859 564 859C672 859 737 805 737 727V720C737 652 669 643 476 624C256 604 64 536 64 298C64 87 216 -18 427 -18ZM509 187C410 187 346 231 346 306C346 390 426 429 527 444C622 459 705 473 739 492V386C739 272 651 187 509 187Z"/><path transform="translate(9160 0)" d="M399 587C399 751 484 824 606 824C729 824 800 749 800 607V0H1094V661C1094 928 949 1078 724 1078C572 1078 465 1010 394 890V1056H104V0H399Z"/></g></svg>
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

// ── Programfiler (vendor/, produktbilder/, icons/, logo/, varmeplan-3d.js) ─────────────────────────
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
