// 281: biter testen? Hver mutasjon legger en regel inn i siden, og _plAlignRegressionTest281 skal bli rød.
//   node -e ' import("./docs/281/probe/mutasjon.mjs") ' x <adresse>
import { openPage, sov } from '../../198/probe/cdp.mjs';
const T = '#pl-table#pl-table ';
const MUT = [
  ['ingen (kontroll: skal være grønn)', ''],
  ['overskriften Type venstrestilt (feilen)', T + '.pl-th[data-col="type"]{text-align:left}'],
  ['overskriften Av venstrestilt', T + '.pl-th[data-col="resp"]{text-align:left}'],
  ['Status-cella venstrestilt', T + '.pl-td-status{text-align:left}'],
  ['Oppdatert-cella venstrestilt', T + '.pl-td-date{text-align:left}'],
  ['Firma midtstilt i cella', T + '.pl-td-firma{text-align:center}'],
  ['tilbud/ordre-linja ikke midtstilt', T + '.pl-visma-no{text-align:left}'],
  ['knappene under status til venstre', T + '.pl-row-acts{justify-content:flex-start}'],
  ['teksten i statusmerket til venstre', T + '.pl-status-sel{text-align:left;text-align-last:left}'],
  ['Type-ikonet skjøvet 12 px (samme text-align)', T + '.pl-type-ico{margin-left:24px}'],
  ['håndtaket flyttet', T + '.pl-col-grip{right:20px}'],
  ['alle tabeller midtstilt (Kunder også)', '.pl-th{text-align:center !important}'],
];
let fanget = 0, hull = 0;
for (const [navn, css] of MUT) {
  const p = await openPage(process.argv[2] + '/');
  await sov(1000);
  const r = await p.eval(`(async () => { const s = document.createElement('style'); s.textContent = ${JSON.stringify(css)}; document.head.appendChild(s); const t = await _plAlignRegressionTest281(); return { ok: t.ok, rode: t.results.filter(x => !x.ok).length }; })()`);
  await p.close();
  const bra = css ? !r.ok : r.ok;
  if (!bra) hull++; else if (css) fanget++;
  console.log((bra ? 'OK  ' : 'HULL') + ' ' + navn + ' → ' + r.rode + ' røde');
}
console.log('fanget', fanget, 'av', MUT.length - 1, '· hull', hull);
process.exit(0);
