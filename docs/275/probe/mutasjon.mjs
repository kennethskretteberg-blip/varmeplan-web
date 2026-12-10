// 275: biter testen? Bytter én funksjon i fanen (ikke i fila) med en variant der sikringen er tatt bort,
// og kjører _offlineAllRegressionTest275. Hver mutasjon skal gi minst én rød.
//   node docs/275/probe/mutasjon.mjs [adresse]
import fs from 'node:fs';
import { openPage, sov } from '../../198/probe/cdp.mjs';
const url = process.argv[2] || 'http://localhost:4275/';
const MUT = [
  ['ingen (kontroll)', null, null],
  ['arkiverte tas med ved «alle aktive»', '_offAlleIOmfang', s => s.replace("if (valg === 'aktive' && _offAlleStatus(r) === 'archived') return false;", '')],
  ['papirkurven tas med', '_offAlleIOmfang', s => s.replace('if (r.deleted_at) return false;', '')],
  ['revisjonen sammenlignes ikke (endrede hentes ikke)', '_offAllePlan', s => s.replace('if (!likt) { p.hent.push(r.id); continue; }', '')],
  ['alt hentes på nytt hver runde', '_offAllePlan', s => s.replace('if (!likt) { p.hent.push(r.id); continue; }', 'p.hent.push(r.id); continue;')],
  ['hentingen sjekker ikke ledig plass', '_offAlleInni', s => s.replace('if (pl && pl.ledig < _OFF_ALLE_MIN_LEDIG)', 'if (false)')],
  ['en tom liste fra serveren fjerner kopiene', '_offAlleInni', s => s.replace("if (valg === 'valgte' || rader.length) {", 'if (true) {')],
  ['økta sjekkes ikke før lista hentes', '_offAlleInni', s => s.replace('if (!(await _offAlleOktOk()))', 'if (false)')],
  ['en usendt kopi kan skrives over av hentingen', '_offAlleInni', s => s.replace('if (k && (k.usynket === true || k.userId !== uid)) return undefined;', 'if (k && k.userId !== uid) return undefined;')],
  ['hentede kopier merkes ikke auto', '_offAlleInni', s => s.replace('if (!k) n.auto = true;', '')],
  ['«Bare valgte» rydder ikke', '_offAlleInni', s => s.replace('if (!harAuto) return { hoppet: true };', 'return { hoppet: true };')],
  ['merker settes for alt som ligger på maskinen', '_omAvstem', s => s.replace('return !!m && !m.auto;', 'return !!m;')],
  ['auto følger ikke kopien ved oppfrisking', '_offKopiFraRad', s => s.replace("...((forrige && forrige.auto === true) ? { auto: true } : {}),", '')],
  ['«Ta med offline» lar kopien stå som auto', '_offTaMed', s => s.replace('delete ny.auto;', '')],
  ['«Fjern» sletter kopien selv om alle aktive tas med', '_offFjern', s => s.replace("if (kopi && kopi.auto !== true && _offValg() !== 'valgte') {", 'if (false) {')],
  ['merket «På denne maskinen» på hver rad', '_offBadge', s => s.replace('if (m.auto && !m.usynket', 'if (false && m.auto && !m.usynket')],
  ['oppfriskingen fra 265 spør etter alle id-ene', '_offOppfrisk', s => s.replace('.filter(([, m]) => !m.auto)', '')],
  ['utlogging slår ikke av offline når valget står', '_offVedUtlogging', s => s.replace('_offSlaaAvHvisTomt(true)', '_offSlaaAvHvisTomt()')],
  ['ny innlogging slår ikke på igjen', '_offEtterOppstart', s => s.replace('if (!_offValgPaa() || !(await _offAlleMaskinPaa())) return;', 'return;')],
  ['valget lagres felles for alle brukere', '_offValg', s => s.replace('const v = _offValgLes()[uid];', 'const v = Object.values(_offValgLes())[0];')],
  ['anslaget sier ikke fra om lite plass', '_offAlleAnslag', s => s.replace("lite: !!(pl && valg !== 'valgte'", 'lite: !!(false && pl')],
  // Kundebrukere er sperret tre steder (_offValgSett, _offAlleMaskinPaa, _offAlleInni); å ta bort bare den første merkes ikke.
  ['hentingen går for kundebrukere', '_offAlleInni', s => s.replace('if (!_offBrukerKan()) return { hoppet: true };', '')],
  ['grensen er 14 dager igjen', '_offGrense', s => s.replace('dager >= _OFF_GRENSE_DAGER', 'dager >= 14').replace('dager >= _OFF_VARSEL_DAGER', 'dager >= 10')],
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
    const t = await _offlineAllRegressionTest275();
    return { gode: t.results.filter(x => x.ok).length, av: t.results.length, rode: t.results.filter(x => !x.ok).map(x => x.name.slice(0, 50)) };
  })()`);
  ut[navn] = r; console.log((fn && (r.feil || !r.rode.length) ? 'IKKE FANGET  ' : 'ok  ') + navn + ': ' + JSON.stringify(r).slice(0, 400));
  await p.close();
}
fs.writeFileSync('docs/275/probe/mutasjon.json', JSON.stringify(ut, null, 1));
process.exit(0);
