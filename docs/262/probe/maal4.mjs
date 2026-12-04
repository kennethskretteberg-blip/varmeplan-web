// 262: følger updated_at innholdet? Sammenlign updated_at med data.project.savedAt og lock_seen_at. BARE lesing.
import fs from "node:fs";
import { openPage, sov } from "../../198/probe/cdp.mjs";
const p = await openPage("http://localhost:4000/?dev");
for (let i = 0; i < 30; i++) {
  if (await p.eval("!!(typeof _currentUser !== \"undefined\" && _currentUser)")) break;
  await sov(1000);
}
await sov(2000);
const ut = await p.eval(`(async () => {
  const r = await _selectAll(() => _db.from("romtegner_projects").select("id, updated_at, last_autosave_at, lock_seen_at, locked_by, saved:data->project->savedAt").order("id"));
  const med = r.filter(x => x.saved && x.updated_at);
  const diff = med.map(x => (new Date(x.updated_at).getTime() - Number(x.saved)) / 1000);
  const b = (lo, hi) => diff.filter(d => d >= lo && d < hi).length;
  return { n: r.length, medSavedAt: med.length,
    updatedForSaved: b(-1e12, -5), innen5s: b(-5, 5), s5til60: b(5, 60), min1til60: b(60, 3600), over1t: b(3600, 86400), over1d: b(86400, 1e12),
    laastNaa: r.filter(x => x.locked_by).length, harLockSeen: r.filter(x => x.lock_seen_at).length,
    updatedLikLockSeen: r.filter(x => x.lock_seen_at && Math.abs(new Date(x.updated_at) - new Date(x.lock_seen_at)) < 2000).length,
    updatedLikAutosave: r.filter(x => x.last_autosave_at && Math.abs(new Date(x.updated_at) - new Date(x.last_autosave_at)) < 5000).length,
    harAutosave: r.filter(x => x.last_autosave_at).length };
})()`);
fs.writeFileSync("docs/262/probe/maal4.json", JSON.stringify(ut, null, 1));
console.log(JSON.stringify(ut));
await p.close();
process.exit(0);
