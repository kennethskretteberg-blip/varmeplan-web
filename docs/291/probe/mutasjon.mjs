// 291: biter testen? Lager en kopi av logikk.ts med én feil om gangen og kjører testen mot den.
//   node docs/291/probe/mutasjon.mjs
import { readFileSync, writeFileSync, mkdtempSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const her = dirname(fileURLToPath(import.meta.url));
const fn = join(her, '../../../supabase/functions/send-garantibevis');
const kilde = readFileSync(join(fn, 'logikk.ts'), 'utf8');

const MUT = [
  ['uten signatursjekk', 'if (String(bevis.status || "").toLowerCase() !== "signed") {', 'if (false) {'],
  ['uten tilgangssjekk', 'if (!bevis || bevis.id !== certificateId || !bevis.org_id) {', 'if (false && !bevis) {'],
  ['PDF før tilgang', '  // 3. Tilgang — med brukerens egen tilgang\n', '  await lager.hentPdf("x", certificateId);\n'],
  ['maks 4 mottakere', 'liste.length > MAKS_MOTTAKERE', 'liste.length > MAKS_MOTTAKERE + 1'],
  ['ingen e-postsjekk', 'if (!gyldigEpost(a)) return', 'if (false) return'],
  ['adresser i loggen', 'recipient_count: m.liste.length,', 'recipient_count: m.liste.length, til: m.liste,'],
  ['ingen kopi', 'kopiTilMeg && !m.liste', 'false && !m.liste'],
  ['svar-til feil', 'replyTo: egen,', 'replyTo: m.liste[0],'],
  ['innlogging ikke sjekket', 'if (!bruker || !bruker.id) return avslag(401', 'if (false) return avslag(401'],
  ['ingen grense per døgn', 'if (antall >= MAKS_PER_DOGN)', 'if (false)'],
  ['prosjekt før kunde', 'enLinje(b.customer_address) || enLinje(b.project_address)', 'enLinje(b.project_address) || enLinje(b.customer_address)'],
  ['logg feiler = feil', 'logget = false;\n', 'return avslag(500, MELDING.feil);\n'],
];

let fanget = 0;
for (const [navn, fra, til] of MUT) {
  if (!kilde.includes(fra)) { console.log('FINNES IKKE:', navn); continue; }
  const d = mkdtempSync(join(tmpdir(), 'mut291-'));
  writeFileSync(join(d, 'logikk.ts'), kilde.replace(fra, til));
  copyFileSync(join(fn, 'logikk.test.mjs'), join(d, 'logikk.test.mjs'));
  const r = spawnSync(process.execPath, ['--test', join(d, 'logikk.test.mjs')], { encoding: 'utf8' });
  const rod = r.status !== 0;
  if (rod) fanget++;
  console.log(rod ? 'fanget  ' : 'SLAPP   ', navn);
  rmSync(d, { recursive: true, force: true });
}
console.log(`${fanget} av ${MUT.length} mutasjoner fanges`);
