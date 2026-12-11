// 276: biter testen? Bytter én funksjon i fanen (ikke i fila) med en variant der regelen er tatt bort,
// og kjører _offlineQuietRegressionTest276. Hver mutasjon skal gi minst én rød.
//   node -e ' import("./docs/276/probe/mutasjon.mjs") ' x <adresse>
import fs from 'node:fs';
import { openPage, sov } from '../../198/probe/cdp.mjs';
const url = process.argv[2] || 'http://localhost:4277/';
const MUT = [
  ['ingen (kontroll)', null, null],
  ['standarden gjelder også i en vanlig fane', '_offStandardAlle', s => s.replace('_pwaStandalone() && ', '')],
  ['standarden gjelder også for kundebrukere', '_offStandardAlle', s => s.replace(' && _offBrukerKan()', '')],
  ['standarden skriver over brukerens eget valg', '_offStandardSett', s => s.replace('_offValgHarValgt() || ', '')],
  ['standarden settes aldri', '_offStandardSett', s => s.replace("return _offValgLagre('aktive');", 'return false;')],
  ['«Bare valgte» regnes ikke som et valg', '_offValgHarValgt', s => s.replace('_OFF_VALG.includes(_offValgLes()[uid])', "['aktive', 'alle'].includes(_offValgLes()[uid])")],
  ['merke på raden også når alt er sendt', '_offBadge', s => s.replace("if (!m || !(m.konflikt || m.usynket)) return '';", "if (!m) return ''; if (!(m.konflikt || m.usynket)) return ' <span class=\"pl-off-badge\" data-off=\"synket\">På denne maskinen</span>';")],
  ['«Ikke sendt» vises ikke', '_offBadge', s => s.replace("if (!m || !(m.konflikt || m.usynket)) return '';", "if (!m || !m.konflikt) return '';")],
  ['«To versjoner» vises som «Ikke sendt»', '_offBadge', s => s.replace('if (m.konflikt) {', 'if (false) {')],
  ['menyvalget vises også med «alle aktive»', '_offMenyValg', s => s.replace(" || _offValg() !== 'valgte'", '')],
  ['menyvalget vises uten nett', '_offMenyValg', s => s.replace('_offUtenNett || ', '')],
  ['indikatoren: konflikt regnes som ventende', '_offIndTilstand', s => s.replace('if (m.konflikt) valg++; else venter++;', 'venter++;')],
  ['indikatoren: uten nett vises ikke', '_offIndTilstand', s => s.replace('if (utenNett) {', 'if (false) {')],
  ['indikatoren: blå også for små hentinger', '_offIndTilstand', s => s.replace(' && (a.hentes || 0) >= _OFF_IND_MIN_HENT', '')],
  ['indikatoren: aldri blå', '_offIndTilstand', s => s.replace('if (a.gaar && a.totalt', 'if (false && a.totalt')],
  ['indikatoren: tekst også når alt er i orden', '_offIndTilstand', s => s.replace("slag: 'ok', ikon: 'ok', n: 0, tekst: ''", "slag: 'ok', ikon: 'ok', n: 0, tekst: 'Alt lagret'")],
  ['indikatoren vises uten at offline er i bruk', '_offIndVises', s => s.replace('(_offUtenNett || _offFlagg())', 'true')],
  ['indikatoren står i verktøylinja også når alt er i orden', '_offIndPaint', s => s.replace("(kort && t.slag === 'ok') || ", '').replace("!!(vis && t.slag !== 'ok')", 'vis')],
];
const ut = {};
for (const [navn, fn, mut] of MUT) {
  const p = await openPage(null);
  await p.goto(url); await sov(5000);
  const r = await p.eval(`(async () => {
    if (${fn ? 'true' : 'false'}) {
      const kilde = ${fn || 'String'}.toString();
      const ny = (${mut ? mut.toString() : 's => s'})(kilde);
      if (ny === kilde) return { feil: 'mutasjonen traff ikke koden' };
      (0, eval)('window.${fn} = ' + ny);
    }
    const t = await _offlineQuietRegressionTest276();
    return { gode: t.results.filter(x => x.ok).length, av: t.results.length, rode: t.results.filter(x => !x.ok).map(x => x.name.slice(0, 50)) };
  })()`);
  ut[navn] = r; console.log((fn && (r.feil || !r.rode.length) ? 'IKKE FANGET  ' : 'ok  ') + navn + ': ' + JSON.stringify(r).slice(0, 300));
  await p.close();
}
fs.writeFileSync('docs/276/probe/mutasjon.json', JSON.stringify(ut, null, 1));
process.exit(0);
