// 277: er dev-tjeneren og Chrome (CDP) oppe?  node -e ' import("./docs/277/probe/sjekk.mjs") '
for (const u of ['http://localhost:4000/__build.json', 'http://127.0.0.1:9333/json/version']) {
  try { const r = await fetch(u); console.log(u, r.status, (await r.text()).slice(0, 300)); }
  catch (e) { console.log(u, 'FEIL', e.message); }
}
