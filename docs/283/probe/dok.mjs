// 283: STATUS.md og endringsloggen (kjørt én gang).
import fs from 'node:fs';
const bytt = (f, fra, til) => {
  const t = fs.readFileSync(f, 'utf8');
  if (t.split(fra).length !== 2) throw new Error(f + ': treff ' + (t.split(fra).length - 1));
  fs.writeFileSync(f, t.replace(fra, () => til));
};
const TEST = 'Ny test `_iconUrlRegressionTest283` 25/25 (13 av 13 mutasjoner fanges); hele suiten: 130 tester og 12 røde før, 131 og 13 etter – den ekstra (`_productImagesRegressionTest245`) var bilder som ikke ble lastet i tide, og er grønn 6 av 6 ganger etterpå. **Ikke prøvd i en installert app på Windows.**';
const HVA = 'Ikonene brukes nå fra `icons/v2/` i manifestet, `index.html`, `admin.html`, personvernsiden og `sw.js` (`SW_VERSION` 283-1). De gamle adressene svarer fortsatt; `id` og `start_url` i manifestet er uendret. ';
bytt('STATUS.md', '- **Sist gjort:** 282 ', '- **Sist gjort:** 283 Nytt app-ikon på nye adresser (`main`, ikke pushet, ingen SQL). Den installerte appen viste gammelt ikon, sannsynligvis fordi 271 byttet bildene bak de samme adressene. ' + HVA + TEST + ' Før det: 282 ');
bytt('STATUS.md', '- **Neste steg:** **282 ', '- **Neste steg:** 283: `git push`, og følg `docs/283/TIL-KENNETH.md` på PC-en. **282 ');
bytt('docs/endringslogg.md', '## 282 — ', '## 283 — Nytt app-ikon og fanikon på nye adresser (11.12.2026, `main`, ikke pushet, ingen SQL)\n\nKenneth 11.12.2026: «Fav-ikonet i webappen er fortsatt det gamle.» **Sannsynlig årsak:** 271 byttet bildene bak de samme adressene, og Chrome/Edge avgjør på adressen om en installert app har fått nytt ikon. **Nå:** ' + HVA + TEST + ' Se `docs/283/RAPPORT.md` og `docs/283/TIL-KENNETH.md`.\n\n---\n\n## 282 — ');
console.log('ok');
