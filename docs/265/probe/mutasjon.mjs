// 265: biter regresjonstesten? Tar bort én sikring om gangen (i fanen, ikke i fila) og kjører
// _offlineStartRegressionTest265. Hver mutasjon skal gi minst én rød deltest.
//   node docs/265/probe/mutasjon.mjs [adresse]
import { openPage } from '../../198/probe/cdp.mjs';
import fs from 'node:fs';
const BASE = process.argv[2] || 'http://localhost:4066';
// [navn, funksjon, tekst som byttes, ny tekst]
const M = [
  ['ingen (kontroll)', null],
  ['oppstart uten nett sjekker ikke at identiteten er samme bruker', '_offStartUtenNett', "ident.user.id !== uid", "false"],
  ['oppstart uten nett spør ikke om nettet svarer', '_offStartUtenNett', "if (await _offHarNett()) return false;", ""],
  ['oppstart uten nett krever ikke flagget', '_offStartUtenNett', "if (!_offFlagg() || !_offStotte()) return false;", ""],
  ['delte prosjekter kan tas med', '_offKanTaMed', "if (p.org_id && p.org_id !== _userOrg.id) return false;", ""],
  ['kundebedrifter kan ta med', '_offBrukerKan', "if (_orgHarModulliste(_userOrg)) return false;", ""],
  ['«Ta med» skriver over en usynket kopi', '_offTaMed', "if (forrige && forrige.usynket === true) {", "if (false) {"],
  ['«Ta med» ruller ikke tilbake når programmet ikke ble lagret', '_offTaMed', "if (!sw || !sw.ok) {", "if (false) {"],
  ['«Fjern» sletter en usynket kopi', '_offFjern', "if (kopi && kopi.usynket === true) {", "if (false) {"],
  ['lagringen skriver over en usynket kopi', '_offEtterLagring', "kopi.usynket === true || ", ""],
  ['oppfriskingen rører en usynket kopi', '_offOppfrisk', "if (!kopi || kopi.usynket === true) continue;", "if (!kopi) continue;"],
  ['oppfriskingen fjerner kopier ved nettfeil', '_offOppfrisk', "if (!_offKolonneMangler(svar.error)) return { feil: true };", "if (!_offKolonneMangler(svar.error)) { rader = []; break; }"],
  ['utlogging sletter usynkede kopier', '_offVedUtlogging', " && k.usynket !== true", ""],
  ['utlogging sletter andre brukeres kopier', '_offVedUtlogging', "k.userId === uid && ", ""],
  ['lista uten nett viser alle brukeres kopier', '_offListeRader', "k.userId === uid && ", ""],
  ['kopien åpnes for en annen bruker', '_offAapneKopi', " || kopi.userId !== _currentUser.id", ""],
  ['kopien åpnes uten skrivebeskyttelse', '_offAapneKopi', "_roReason = { kind: 'utenNett' };", "_roReason = null;"],
  ['_krevNett svarer alltid ja', '_krevNett', "if (!_offUtenNett) return true;", "return true;"],
  ['14-dagersgrensen varsler ikke', '_offGrense', "dager >= _OFF_VARSEL_DAGER", "false"],
  ['«Ny versjon» vises aldri', '_nyvSjekk', "if (m === _nyvMerke) return false;", "return false;"],
  ['identiteten lagres uten tidspunkt', '_offLagreIdentitetOgKatalog', "sisteKontakt: Date.now(),", ""],
];
const ut = [];
for (const [navn, fn, fra, til] of M) {
  const p = await openPage(BASE + '/');
  try {
    const r = await p.eval(`(async () => {
      try { await _loadProducts(); } catch (e) {}
      ${fn ? `{ const kilde = ${fn}.toString(); const fra = ${JSON.stringify(fra)}; if (!kilde.includes(fra)) return { feil: 'fant ikke teksten i ${fn}' };
        window[${JSON.stringify(fn)}] = (0, eval)('(' + kilde.replace(fra, ${JSON.stringify(til)}) + ')'); }` : ''}
      const t = await _offlineStartRegressionTest265();
      return { gronne: t.results.filter(x => x.ok).length, av: t.results.length, rode: t.results.filter(x => !x.ok).map(x => x.name.split(':')[0]) };
    })()`);
    ut.push({ navn, ...r });
    console.log((r.feil ? 'FEIL  ' : (fn ? (r.rode.length ? 'biter ' : 'BITER IKKE ') : 'kontroll ')) + navn + ': ' + (r.feil || (r.gronne + '/' + r.av + (r.rode.length ? '  røde: ' + r.rode.join(', ') : ''))));
  } catch (e) { ut.push({ navn, feil: String(e.message).slice(0, 300) }); console.log('KASTER ' + navn + ': ' + String(e.message).slice(0, 300)); }
  await p.close();
}
fs.writeFileSync('docs/265/probe/mutasjon.json', JSON.stringify(ut, null, 1));
const daarlig = ut.filter((x, i) => x.feil || (i === 0 ? x.rode.length : !x.rode.length));
console.log(daarlig.length ? '\n' + daarlig.length + ' mutasjon(er) ble ikke fanget' : '\nAlle mutasjoner ble fanget');
process.exit(0);
