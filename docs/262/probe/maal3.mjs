// 262: (a) hvor mye plass tar det største prosjektet i IndexedDB (midlertidig database, slettes etterpå),
// (b) hvor mange versjoner finnes i project_versions. BARE lesing mot serveren.
import fs from "node:fs";
import { openPage, sov } from "../../198/probe/cdp.mjs";
const p = await openPage("http://localhost:4000/?dev");
for (let i = 0; i < 30; i++) {
  if (await p.eval("!!(typeof _currentUser !== \"undefined\" && _currentUser)")) break;
  await sov(1000);
}
await sov(2000);
const liste = JSON.parse(fs.readFileSync("docs/262/probe/maal1.json", "utf8")).liste;
const m2 = JSON.parse(fs.readFileSync("docs/262/probe/maal2.json", "utf8")).prosjekter;
let storst = 0; m2.forEach((x, i) => { if (x.alt > m2[storst].alt) storst = i; });
const id = liste[storst].id;
const ut = await p.eval(`(async () => {
  const ut = {};
  const v = await _db.from("project_versions").select("id", { count: "exact", head: true });
  ut.versjonerTotalt = v.count; ut.versjonerFeil = v.error ? v.error.message : null;
  const v1 = await _db.from("project_versions").select("id", { count: "exact", head: true }).eq("project_id", "${id}");
  ut.versjonerStorste = v1.count;
  const t0 = performance.now();
  const { data } = await _db.from("romtegner_projects").select("data").eq("id", "${id}").single();
  ut.hentMs = Math.round(performance.now() - t0);
  const t1 = performance.now(); const js = JSON.stringify(data.data); ut.stringifyMs = Math.round(performance.now() - t1);
  ut.jsonTegn = js.length;
  const est0 = await navigator.storage.estimate();
  await new Promise(r => { const q = indexedDB.deleteDatabase("vp262_probe"); q.onsuccess = q.onerror = q.onblocked = r; });
  const db = await new Promise((res, rej) => { const q = indexedDB.open("vp262_probe", 1); q.onupgradeneeded = () => q.result.createObjectStore("s"); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  const t2 = performance.now();
  await new Promise((res, rej) => { const tx = db.transaction("s", "readwrite"); tx.objectStore("s").put({ data: data.data, savedAt: Date.now() }, "x"); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
  ut.idbSkrivMs = Math.round(performance.now() - t2);
  await new Promise(r => setTimeout(r, 1500));
  const est1 = await navigator.storage.estimate();
  ut.idbBruktByte = (est1.usage || 0) - (est0.usage || 0); ut.kvoteMB = Math.round((est1.quota || 0) / 1048576); ut.bruktForMB = Math.round((est0.usage || 0) / 1048576);
  const t3 = performance.now();
  await new Promise(res => { const q = db.transaction("s").objectStore("s").get("x"); q.onsuccess = res; });
  ut.idbLesMs = Math.round(performance.now() - t3);
  db.close();
  await new Promise(r => { const q = indexedDB.deleteDatabase("vp262_probe"); q.onsuccess = q.onerror = q.onblocked = r; });
  ut.persisted = navigator.storage.persisted ? await navigator.storage.persisted() : null;
  ut.indexHtmlByte = (await (await fetch("/index.html")).arrayBuffer()).byteLength;
  return ut;
})()`);
fs.writeFileSync("docs/262/probe/maal3.json", JSON.stringify(ut, null, 1));
console.log(JSON.stringify(ut));
await p.close();
process.exit(0);
