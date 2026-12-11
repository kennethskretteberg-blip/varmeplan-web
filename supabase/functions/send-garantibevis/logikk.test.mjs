// 291: enhetstest for send-garantibevis, med falske data. Ingen Supabase, ingen nett.
//   node --test supabase/functions/send-garantibevis/logikk.test.mjs
// (Node 23.6+ leser logikk.ts direkte. Eldre Node: node --experimental-strip-types --test …)
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sendGarantibevis, MELDING, MAKS_MOTTAKERE, MAKS_PER_DOGN,
  gyldigEpost, lesMottakere, lagEpost, norskDato, anleggsadresse,
} from './logikk.ts';

const B_SIGNERT = '11111111-1111-4111-8111-111111111111';
const B_UTKAST = '22222222-2222-4222-8222-222222222222';
const B_ANNEN = '33333333-3333-4333-8333-333333333333';
const B_UTEN_PDF = '44444444-4444-4444-8444-444444444444';
const NAA = new Date('2026-12-11T10:00:00Z');

// En liten falsk verden. `jwt-<id>` er gyldig innlogging for bruker <id>.
// RLS etterlignes: bo (elfirma) ser bevis i elfirma, ingen andres.
function verden(over = {}) {
  const v = {
    brukere: { bo: 'bo@elfirma.no', eli: 'eli@tofirma.no', uten: null },
    orgAv: { bo: 'elfirma', eli: 'tofirma', uten: 'elfirma' },
    bevis: {
      [B_SIGNERT]: {
        id: B_SIGNERT, org_id: 'elfirma', status: 'signed', project_address: 'Prosjektveien 1',
        customer_address: 'Storgata 5, 0155 Oslo', customer_name: 'Kari Kunde', room_name: 'Bad',
        installer_company: 'Elfirma AS', signed_at: '2026-12-10T23:30:00Z',
      },
      [B_UTKAST]: { id: B_UTKAST, org_id: 'elfirma', status: 'draft', project_address: 'X 1' },
      [B_ANNEN]: { id: B_ANNEN, org_id: 'tofirma', status: 'signed', project_address: 'Y 2' },
      [B_UTEN_PDF]: { id: B_UTEN_PDF, org_id: 'elfirma', status: 'signed', project_address: 'Z 3' },
    },
    pdfer: {
      [`elfirma/${B_SIGNERT}`]: { filnavn: 'garantibevis-CEN-1.pdf', base64: 'JVBERi0=' },
      [`tofirma/${B_ANNEN}`]: { filnavn: 'g.pdf', base64: 'JVBERi0=' },
    },
    sendinger: [],      // loggen (certificate_sends)
    sendt: [],          // e-poster som er sendt
    kall: [],           // rekkefølgen på kallene
    logg: [],
    sendFeiler: false,
    loggFeiler: false,
    tellFeiler: false,
    bevisFeiler: false,
    ...over,
  };
  const hvem = (jwt) => (String(jwt).startsWith('jwt-') ? String(jwt).slice(4) : '');
  v.lager = {
    async hentBruker(jwt) {
      v.kall.push('hentBruker');
      const id = hvem(jwt);
      if (!(id in v.brukere)) return null;
      return { id, epost: v.brukere[id] };
    },
    async hentBevis(jwt, id) {
      v.kall.push('hentBevis');
      if (v.bevisFeiler) throw new Error('db');
      const b = v.bevis[id];
      if (!b || b.org_id !== v.orgAv[hvem(jwt)]) return null;   // RLS
      return { ...b };
    },
    async tellSendinger(jwt, id, siden) {
      v.kall.push('tellSendinger');
      if (v.tellFeiler) throw new Error('mangler tabell');
      return v.sendinger.filter((s) => s.certificate_id === id && s.sent_at >= siden).length;
    },
    async hentPdf(orgId, id) {
      v.kall.push('hentPdf');
      return v.pdfer[`${orgId}/${id}`] ?? null;
    },
    async send(e) {
      v.kall.push('send');
      if (v.sendFeiler) throw new Error('resend');
      v.sendt.push(e);
    },
    async loggSending(jwt, rad) {
      v.kall.push('loggSending');
      if (v.loggFeiler) throw new Error('mangler tabell');
      v.sendinger.push({ ...rad, sent_at: NAA.toISOString() });
    },
    naa: () => NAA,
  };
  v.kjor = (jwt, inn) => sendGarantibevis(jwt, inn, v.lager, (o) => v.logg.push(o));
  return v;
}

const ok = { certificateId: B_SIGNERT, to: 'kari@kunde.no', copyToMe: false };

// Ingen e-post sendt og ingen PDF hentet: det som må gjelde for alle avslag.
function ingentingSkjedde(v) {
  assert.equal(v.sendt.length, 0, 'ingen e-post');
  assert.ok(!v.kall.includes('hentPdf'), 'PDF ikke hentet');
  assert.equal(v.sendinger.length, 0, 'ingenting logget');
}

// ---- ikke innlogget ----
test('ikke innlogget: tom JWT → 401, ingenting slås opp', async () => {
  const v = verden();
  const s = await v.kjor('', ok);
  assert.equal(s.status, 401);
  assert.deepEqual(s.body, { ok: false, melding: MELDING.ikkeInnlogget });
  assert.deepEqual(v.kall, []);
  ingentingSkjedde(v);
});
test('ikke innlogget: ugyldig JWT (f.eks. anon-nøkkelen) → 401', async () => {
  const v = verden();
  const s = await v.kjor('anon-nokkel', ok);
  assert.equal(s.status, 401);
  assert.ok(!v.kall.includes('hentBevis'));
  ingentingSkjedde(v);
});

// ---- ikke tilgang ----
test('ikke tilgang: bevis i en annen bedrift → 404, samme svar som et som ikke finnes', async () => {
  const v = verden();
  const a = await v.kjor('jwt-bo', { ...ok, certificateId: B_ANNEN });
  const b = await v.kjor('jwt-bo', { ...ok, certificateId: '99999999-9999-4999-8999-999999999999' });
  assert.equal(a.status, 404);
  assert.deepEqual(a, b);
  assert.equal(a.body.melding, MELDING.ikkeTilgang);
  ingentingSkjedde(v);
});
test('ikke tilgang: PDF-en hentes aldri før tilgangen er sjekket', async () => {
  const v = verden();
  await v.kjor('jwt-bo', { ...ok, certificateId: B_ANNEN });
  assert.ok(!v.kall.includes('hentPdf'));
  // og når det går: hentBevis kommer før hentPdf
  const v2 = verden();
  await v2.kjor('jwt-bo', ok);
  assert.ok(v2.kall.indexOf('hentBevis') < v2.kall.indexOf('hentPdf'));
});
test('beviset kan ikke leses (databasefeil) → 500, ingenting sendt', async () => {
  const v = verden({ bevisFeiler: true });
  const s = await v.kjor('jwt-bo', ok);
  assert.equal(s.status, 500);
  ingentingSkjedde(v);
});

// ---- ikke signert ----
test('ikke signert: utkast → 409', async () => {
  const v = verden();
  const s = await v.kjor('jwt-bo', { ...ok, certificateId: B_UTKAST });
  assert.equal(s.status, 409);
  assert.equal(s.body.melding, MELDING.ikkeSignert);
  ingentingSkjedde(v);
});
test('ikke signert: status mangler → 409', async () => {
  const v = verden();
  v.bevis[B_UTKAST].status = null;
  const s = await v.kjor('jwt-bo', { ...ok, certificateId: B_UTKAST });
  assert.equal(s.status, 409);
});

// ---- ugyldig adresse ----
for (const feil of ['kari', 'kari@kunde', '@kunde.no', 'kari@@kunde.no', 'kari @kunde.no',
  'kari@kunde.no\nBcc: x@y.no', 'kari@kunde.no, ola@x.no', '<kari@kunde.no>', 'kari@kunde..no',
  'kari@.kunde.no', 'a@b.c', 42, null, {}]) {
  test(`ugyldig adresse: ${JSON.stringify(feil)} → 400`, async () => {
    const v = verden();
    const s = await v.kjor('jwt-bo', { ...ok, to: feil === null ? [null] : feil });
    assert.equal(s.status, 400);
    assert.equal(s.body.ok, false);
    ingentingSkjedde(v);
  });
}
test('ugyldig adresse: én dårlig blant gode → 400, ingen sendes', async () => {
  const v = verden();
  const s = await v.kjor('jwt-bo', { ...ok, to: ['kari@kunde.no', 'ola'] });
  assert.equal(s.status, 400);
  assert.equal(s.body.melding, MELDING.ugyldigAdresse('ola'));
  ingentingSkjedde(v);
});
test('ingen mottaker: mangler, tom streng, tom liste → 400', async () => {
  for (const to of [undefined, '', '   ', []]) {
    const v = verden();
    const s = await v.kjor('jwt-bo', { ...ok, to });
    assert.equal(s.status, 400, JSON.stringify(to));
    assert.equal(s.body.melding, MELDING.ingenMottaker);
    ingentingSkjedde(v);
  }
});
test('ugyldig bevis-id → 400, ingenting slås opp', async () => {
  for (const certificateId of [undefined, '', 'abc', "1' or 1=1", 7]) {
    const v = verden();
    const s = await v.kjor('jwt-bo', { ...ok, certificateId });
    assert.equal(s.status, 400);
    assert.ok(!v.kall.includes('hentBevis'));
  }
});
test('tom body eller ikke JSON → 400', async () => {
  const v = verden();
  assert.equal((await v.kjor('jwt-bo', null)).status, 400);
  assert.equal((await v.kjor('jwt-bo', 'tekst')).status, 400);
  ingentingSkjedde(v);
});
test('copyToMe som ikke er true/false → 400', async () => {
  const v = verden();
  assert.equal((await v.kjor('jwt-bo', { ...ok, copyToMe: 'ja' })).status, 400);
  ingentingSkjedde(v);
});

// ---- for mange mottakere ----
test(`for mange mottakere: ${MAKS_MOTTAKERE + 1} → 400`, async () => {
  const v = verden();
  const to = ['a@kunde.no', 'b@kunde.no', 'c@kunde.no', 'd@kunde.no'];
  const s = await v.kjor('jwt-bo', { ...ok, to });
  assert.equal(s.status, 400);
  assert.equal(s.body.melding, MELDING.forMange);
  ingentingSkjedde(v);
});
test(`akkurat ${MAKS_MOTTAKERE} går; like adresser telles én gang`, async () => {
  const v = verden();
  const to = ['a@kunde.no', 'b@kunde.no', 'c@kunde.no', ' A@Kunde.no ', 'b@kunde.no'];
  const s = await v.kjor('jwt-bo', { ...ok, to });
  assert.equal(s.status, 200);
  assert.deepEqual(v.sendt[0].to, ['a@kunde.no', 'b@kunde.no', 'c@kunde.no']);
  assert.equal(s.body.mottakere, 3);
});

// ---- ok ----
test('ok: e-posten sendes med PDF, svar-til montøren, riktig emne og logges uten adresser', async () => {
  const v = verden();
  const s = await v.kjor('jwt-bo', ok);
  assert.equal(s.status, 200);
  assert.deepEqual(s.body, { ok: true, sentAt: NAA.toISOString(), mottakere: 1, kopiTilMeg: false, logget: true });
  assert.equal(v.sendt.length, 1);
  const e = v.sendt[0];
  assert.deepEqual(e.to, ['kari@kunde.no']);
  assert.deepEqual(e.bcc, []);
  assert.equal(e.replyTo, 'bo@elfirma.no');
  assert.equal(e.subject, 'Garantibevis – Storgata 5, 0155 Oslo');
  assert.deepEqual(e.vedlegg, { filnavn: 'garantibevis-CEN-1.pdf', base64: 'JVBERi0=' });
  assert.match(e.text, /Elfirma AS har montert/);
  assert.match(e.text, /11\.12\.2026/);          // signert 23:30 UTC 10.12 = 11.12 i Norge
  assert.match(e.text, /ligger ved som PDF/);
  assert.match(e.text, /Ta vare på garantibeviset/);
  assert.match(e.html, /Ta vare på garantibeviset/);
  // loggen: tid, bevis, antall — aldri adressene
  assert.equal(v.sendinger.length, 1);
  assert.deepEqual(Object.keys(v.sendinger[0]).sort(),
    ['certificate_id', 'copy_to_me', 'org_id', 'recipient_count', 'sent_at', 'sent_by']);
  assert.equal(v.sendinger[0].recipient_count, 1);
  assert.ok(!JSON.stringify(v.sendinger).includes('@'));
  // rekkefølgen
  assert.deepEqual(v.kall, ['hentBruker', 'hentBevis', 'tellSendinger', 'hentPdf', 'send', 'loggSending']);
});
test('ok: copyToMe sender kopi (bcc) til montøren og logges som kopi', async () => {
  const v = verden();
  const s = await v.kjor('jwt-bo', { ...ok, copyToMe: true });
  assert.equal(s.status, 200);
  assert.deepEqual(v.sendt[0].bcc, ['bo@elfirma.no']);
  assert.equal(v.sendinger[0].copy_to_me, true);
  assert.equal(v.sendinger[0].recipient_count, 1);
  assert.equal(s.body.kopiTilMeg, true);
});
test('ok: copyToMe når montøren alt står som mottaker → ingen dobbel kopi', async () => {
  const v = verden();
  await v.kjor('jwt-bo', { ...ok, to: ['kari@kunde.no', 'BO@elfirma.no'], copyToMe: true });
  assert.deepEqual(v.sendt[0].bcc, []);
});
test('ok: `to` kan være én streng eller en liste', async () => {
  const v = verden();
  assert.equal((await v.kjor('jwt-bo', { ...ok, to: ['kari@kunde.no'] })).status, 200);
  assert.equal((await v.kjor('jwt-bo', { ...ok, to: ' kari@kunde.no ' })).status, 200);
  assert.deepEqual(v.sendt[1].to, ['kari@kunde.no']);
});
test('ok: loggen kan ikke skrives (migrasjon ikke kjørt) → 200 med logget: false', async () => {
  const v = verden({ loggFeiler: true, tellFeiler: true });
  const s = await v.kjor('jwt-bo', ok);
  assert.equal(s.status, 200);
  assert.equal(s.body.logget, false);
  assert.equal(v.sendt.length, 1);
});

// ---- annet ----
test('ingen PDF i mappa → 404, ingen e-post', async () => {
  const v = verden();
  const s = await v.kjor('jwt-bo', { ...ok, certificateId: B_UTEN_PDF });
  assert.equal(s.status, 404);
  assert.equal(s.body.melding, MELDING.ingenPdf);
  assert.equal(v.sendt.length, 0);
});
test('Resend sier nei → 502, ingenting logget', async () => {
  const v = verden({ sendFeiler: true });
  const s = await v.kjor('jwt-bo', ok);
  assert.equal(s.status, 502);
  assert.equal(s.body.melding, MELDING.sendingFeilet);
  assert.equal(v.sendinger.length, 0);
});
test(`for ofte: ${MAKS_PER_DOGN} sendinger siste døgn → 429; eldre telles ikke`, async () => {
  const gamle = Array.from({ length: MAKS_PER_DOGN }, () =>
    ({ certificate_id: B_SIGNERT, sent_at: '2026-12-10T09:59:00Z' }));
  const v = verden({ sendinger: [...gamle] });
  assert.equal((await v.kjor('jwt-bo', ok)).status, 200);
  const nye = Array.from({ length: MAKS_PER_DOGN }, () =>
    ({ certificate_id: B_SIGNERT, sent_at: '2026-12-11T09:00:00Z' }));
  const v2 = verden({ sendinger: nye });
  const s = await v2.kjor('jwt-bo', ok);
  assert.equal(s.status, 429);
  assert.equal(v2.sendt.length, 0);
});
test('brukeren uten e-post → 400 (ingen svar-til-adresse)', async () => {
  const v = verden();
  const s = await v.kjor('jwt-uten', ok);
  assert.equal(s.status, 400);
  assert.equal(s.body.melding, MELDING.ingenEgenEpost);
  ingentingSkjedde(v);
});
test('loggen (console) får aldri adresser eller navn', async () => {
  const v = verden();
  await v.kjor('jwt-bo', { ...ok, copyToMe: true });
  await v.kjor('jwt-bo', { ...ok, to: 'ugyldig' });
  await v.kjor('jwt-bo', { ...ok, certificateId: B_ANNEN });
  const alt = v.logg.join('\n');
  assert.ok(!alt.includes('@'), alt);
  assert.ok(!/Kari|Storgata|Elfirma/.test(alt), alt);
});

// ---- teksten ----
test('teksten: ingen leverandørnavn, norsk, adresse fra sluttkunden før prosjektet', () => {
  const b = {
    id: B_SIGNERT, org_id: 'o', status: 'signed', project_address: 'Prosjektveien 1',
    customer_address: '', installer_company: 'Elfirma AS', room_name: 'Bad', signed_at: '2026-06-01T10:00:00Z',
  };
  assert.equal(anleggsadresse(b), 'Prosjektveien 1');
  const e = lagEpost(b, NAA);
  assert.equal(e.subject, 'Garantibevis – Prosjektveien 1');
  assert.match(e.text, /01\.06\.2026/);
  for (const ord of ['Cenika', 'Nexans', 'ØS', 'Thermo', 'leverandør']) {
    assert.ok(!e.text.includes(ord) && !e.html.includes(ord), ord);
  }
});
test('teksten: uten adresse og bedrift', () => {
  const e = lagEpost({ id: 'x', org_id: 'o', status: 'signed' }, NAA);
  assert.equal(e.subject, 'Garantibevis');
  assert.match(e.text, /^Hei,/);
  assert.match(e.text, /Installatøren har montert/);
});
test('teksten: linjeskift i adressen kommer ikke inn i emnet; HTML escapes', () => {
  const e = lagEpost({
    id: 'x', org_id: 'o', status: 'signed', customer_address: 'Gata 1\r\nBcc: x@y.no',
    installer_company: '<script>Elfirma</script>', customer_name: 'Ola & Kari',
  }, NAA);
  assert.ok(!/[\r\n]/.test(e.subject));
  assert.ok(!e.html.includes('<script>'));
  assert.match(e.html, /Ola &amp; Kari/);
});
test('hjelpere: gyldigEpost, lesMottakere, norskDato', () => {
  assert.ok(gyldigEpost('kari.nordmann+bad@kunde.example.no'));
  assert.ok(!gyldigEpost('x'.repeat(250) + '@a.no'));
  assert.deepEqual(lesMottakere(['a@b.no', '', 'A@B.NO']), { liste: ['a@b.no'] });
  assert.equal(norskDato('ikke en dato', NAA), '11.12.2026');
  assert.equal(norskDato('2026-07-01T22:30:00Z', NAA), '02.07.2026');   // sommertid
});
