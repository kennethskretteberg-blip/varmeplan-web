// 262: logg inn med dev-brukeren (?dev) og mål prosjektstørrelser. BARE lesing: ingen prosjekter åpnes.
import fs from "node:fs";
import { openPage, sov } from "../../198/probe/cdp.mjs";
const p = await openPage("http://localhost:4000/?dev");
let inn = false;
for (let i = 0; i < 30; i++) {
  inn = await p.eval("!!(typeof _currentUser !== \"undefined\" && _currentUser)");
  if (inn) break;
  await sov(1000);
}
const ut = { innlogget: inn };
if (inn) {
  ut.kontekst = await p.eval(`(async () => ({
    superadmin: !!(_currentUser.app_metadata && _currentUser.app_metadata.is_superadmin),
    harOrg: !!_userOrg, orgType: _userOrg && _userOrg.org_type,
    produkter: (typeof HEATING_PRODUCTS !== "undefined") ? HEATING_PRODUCTS.length : null,
    produkterJsonTegn: (typeof HEATING_PRODUCTS !== "undefined") ? JSON.stringify(HEATING_PRODUCTS).length : null,
    kategorier: (typeof PRODUCT_CATEGORIES !== "undefined") ? PRODUCT_CATEGORIES.length : null,
    kategorierJsonTegn: (typeof PRODUCT_CATEGORIES !== "undefined") ? JSON.stringify(PRODUCT_CATEGORIES).length : null,
    lsNokler: Object.keys(localStorage).map(k => k + ":" + (localStorage.getItem(k) || "").length),
  }))()`);
  ut.liste = await p.eval(`(async () => {
    const r = await _selectAll(() => _db.from("romtegner_projects").select("id, project_no, updated_at, deleted_at").order("id"));
    return r;
  })()`);
}
fs.writeFileSync("docs/262/probe/maal1.json", JSON.stringify(ut, null, 1));
console.log("innlogget:", inn, "prosjekter:", ut.liste ? ut.liste.length : 0, JSON.stringify(ut.kontekst || {}).slice(0, 1500));
await p.close();
process.exit(0);
