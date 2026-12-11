// Sjekker at headless Chrome (9333) og dev-tjeneren (4000) svarer.
for (const u of ['http://127.0.0.1:9333/json/version', 'http://localhost:4000/', 'http://localhost:4000/__build.json']) {
  try { const r = await fetch(u); const t = await r.text(); console.log(u, r.status, t.slice(0, 160).replace(/\s+/g, ' ')); }
  catch (e) { console.log(u, 'FEIL', e.message); }
}
