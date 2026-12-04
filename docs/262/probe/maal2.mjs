// 262: størrelse per prosjekt (data-kolonnen), fordelt på plantegninger og resten. BARE lesing.
// Ingen prosjekter åpnes (ingen lås tas), ingen navn skrives ut - bare prosjektnummer og tall.
import fs from "node:fs";
import { openPage, sov } from "../../198/probe/cdp.mjs";
const p = await openPage("http://localhost:4000/?dev");
for (let i = 0; i < 30; i++) {
  if (await p.eval("!!(typeof _currentUser !== \"undefined\" && _currentUser)")) break;
  await sov(1000);
}
await sov(3000);
const ut = {};
ut.katalog = await p.eval(`(async () => {
  try { await _loadProducts(); } catch (e) {}
  return { produkter: HEATING_PRODUCTS.length, produkterTegn: JSON.stringify(HEATING_PRODUCTS).length,
    kategorier: PRODUCT_CATEGORIES.length, kategorierTegn: JSON.stringify(PRODUCT_CATEGORIES).length,
    harOrg: !!_userOrg, orgType: _userOrg ? _userOrg.org_type : null };
})()`);
const ids = JSON.parse(fs.readFileSync("docs/262/probe/maal1.json", "utf8")).liste;
ut.prosjekter = [];
for (let i = 0; i < ids.length; i += 8) {
  const bit = ids.slice(i, i + 8).map(x => x.id);
  const r = await p.eval(`(async () => {
    const ids = ${JSON.stringify(bit)};
    return await Promise.all(ids.map(async id => {
      try {
        const { data, error } = await _db.from("romtegner_projects").select("project_no, data").eq("id", id).single();
        if (error || !data) return { feil: 1 };
        const d = data.data || {};
        const len = x => x == null ? 0 : JSON.stringify(x).length;
        const bgs = Object.values(d.bgs || {});
        const refs = Object.values(d.bgRefs || {}).flat();
        return { nr: data.project_no, alt: len(d), bgs: len(d.bgs), bgRefs: len(d.bgRefs), nBg: bgs.length, nRef: refs.length,
          nFlis: bgs.filter(b => b && !b.dataUrl).length, rom: (d.rooms || []).length, etasjer: (d.floors || []).length,
          dok: len(d.documentation), tak: len(d.tak), geo: len(d.geo), kabler: len(d.cables), trapper: len(d.stairs), v: d._version };
      } catch (e) { return { feil: 1 }; }
    }));
  })()`);
  ut.prosjekter.push(...r);
}
fs.writeFileSync("docs/262/probe/maal2.json", JSON.stringify(ut));
console.log("ferdig", ut.prosjekter.length, JSON.stringify(ut.katalog));
await p.close();
process.exit(0);
