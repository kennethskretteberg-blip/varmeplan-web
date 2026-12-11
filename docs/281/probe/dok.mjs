// 281: STATUS.md, endringsloggen og CLAUDE.md (kjørt én gang).
import fs from 'node:fs';
const bytt = (f, fra, til) => {
  const t = fs.readFileSync(f, 'utf8');
  if (t.split(fra).length !== 2) throw new Error(f + ': treff ' + (t.split(fra).length - 1));
  fs.writeFileSync(f, t.replace(fra, () => til));
};
const TEST = 'Ny test `_plAlignRegressionTest281` 65/65 (11 av 11 mutasjoner fanges); hele suiten uten innlogging: 129 tester og 9 røde før, 130 og 8 røde etter, ingen nye. **Ikke prøvd i en ekte installert app eller på Windows.**';
bytt('STATUS.md', '- **Sist gjort:** 280 ', '- **Sist gjort:** 281 Prosjektlista: innholdet står rett under overskriften (`main`, ikke pushet, ingen SQL). Av, Type, Status og Oppdatert er midtstilt i både overskrift og celle; Firma og Prosjekt er venstrestilt i begge. Bare CSS. ' + TEST + ' Før det: 280 ');
bytt('STATUS.md', '- **Neste steg:** 280: ', '- **Neste steg:** 281: se på lista i den installerte appen og les `docs/281/SPØRSMÅL.md` (viktigst 1 om datoene i Oppdatert); så `git push`. 280: ');
bytt('docs/endringslogg.md', '## 280 — ', '## 281 — Prosjektlista: innholdet står rett under overskriften (11.12.2026, `main`, ikke pushet, ingen SQL)\n\nKenneth 11.12.2026: «Sjekk at alle kolonner er sentrert under overskriften. Kolonnen TYPE er ikke sentrert.» **Årsak:** alle overskrifter var venstrestilt, mens Type-ikonet var midtstilt. **Nå:** Av, Type, Status (merket med tekst, tilbud-/ordrelinja og knappene under) og Oppdatert er midtstilt i både overskrift og celle; Firma og Prosjekt er venstrestilt i begge. Bare CSS, låst til `#pl-table`; Kunder og Garantiportalen er ikke endret. ' + TEST + ' Se `docs/281/RAPPORT.md`.\n\n---\n\n## 280 — ');
bytt('CLAUDE.md', '- Headless Chrome kan ikke settes i `display-mode: standalone`.', '- **Justering (281):** overskrift og celle i samme kolonne har alltid samme `text-align` (Av, Type, Status og\n  Oppdatert midtstilt; Firma og Prosjekt venstrestilt), i CSS-blokken «281», låst til `#pl-table`. Ny kolonne → inn\n  der og i `_plAlignRegressionTest281`.\n- Headless Chrome kan ikke settes i `display-mode: standalone`.');
console.log('ok');
