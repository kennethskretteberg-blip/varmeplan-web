// 252: enhetstest for slett-konto, med falske data. Ingen Supabase, ingen nett.
//   node --test supabase/functions/slett-konto/logikk.test.mjs
// (Node 23.6+ leser logikk.ts direkte. Eldre Node: node --experimental-strip-types --test …)
import test from 'node:test';
import assert from 'node:assert/strict';
import { slettKonto, finnSperre, MELDING, normEpost, sammeEpost } from './logikk.ts';

// En liten falsk database. `jwt-<id>` er gyldig innlogging for bruker <id>.
function verden(over = {}) {
  const v = {
    auth: new Set(['anna', 'bo', 'cato', 'dina', 'eli', 'kenneth']),
    superadmin: new Set(['kenneth']),
    // E-post og navn ligger her bare for å kunne sjekke at de aldri havner i svar eller logg.
    profiler: {
      anna: { email: 'anna@elfirma.no', full_name: 'Anna Admin' },
      bo: { email: 'bo@elfirma.no', full_name: 'Bo Montør' },
      cato: { email: 'cato@elfirma.no', full_name: 'Cato Montør' },
      dina: { email: 'dina@alene.no', full_name: 'Dina Alene' },
      eli: { email: 'eli@tofirma.no', full_name: 'Eli Eier' },
      kenneth: { email: 'k@varmeplan.no', full_name: 'Kenneth' },
    },
    orger: { elfirma: 'Elfirma AS', alene: 'Alene Elektro', tofirma: 'To Firma AS' },
    medlemmer: [
      { org_id: 'elfirma', user_id: 'anna', role: 'admin' },
      { org_id: 'elfirma', user_id: 'bo', role: 'member' },
      { org_id: 'elfirma', user_id: 'cato', role: 'member' },
      { org_id: 'alene', user_id: 'dina', role: 'owner' },
      { org_id: 'tofirma', user_id: 'eli', role: 'owner' },
      { org_id: 'tofirma', user_id: 'bo', role: 'admin' },
    ],
    // Det som skal bli hos bedriften. Logikken har ingen vei til å røre det.
    bevis: [{ id: 'b1', org_id: 'elfirma', created_by: 'bo', installer_name: 'Bo Montør' }],
    prosjekter: [{ id: 'p1', org_id: 'elfirma', user_id: 'bo', locked_by: 'bo', locked_by_name: 'Bo Montør' }],
    // 258: invitasjoner. i1–i3 er til cato (annen skrift, mellomrom), resten er andres.
    invitasjoner: [
      { id: 'i1', org_id: 'alene', email: 'cato@elfirma.no', status: 'pending' },
      { id: 'i2', org_id: 'tofirma', email: '  Cato@ElFirma.NO ', status: 'pending' },
      { id: 'i3', org_id: 'alene', email: 'CATO@ELFIRMA.NO', status: 'accepted' },
      { id: 'i4', org_id: 'alene', email: 'bo@elfirma.no', status: 'pending' },
      { id: 'i5', org_id: 'alene', email: 'xcato@elfirma.no', status: 'pending' },
      { id: 'i6', org_id: 'alene', email: 'cato@elfirma.no.example', status: 'pending' },
      { id: 'i7', org_id: 'alene', email: 'ny@annet.no', status: 'pending' },
    ],
    invKall: [],          // egen liste, så rekkefølgetestene fra 252 står urørt
    invFeiler: false,     // 'les' | 'slett' | false
    authEpost: {},        // e-posten slik Auth har den, når den avviker fra profilen
    kall: [],
    logg: [],
    authFeiler: false,
    ryddFeiler: false,
    medlemskapFeiler: false,
    ...over,
  };
  v.lager = {
    async hentBruker(jwt) {
      const id = String(jwt).startsWith('jwt-') ? String(jwt).slice(4) : '';
      if (!v.auth.has(id)) return null;
      const epost = id in v.authEpost ? v.authEpost[id] : v.profiler[id]?.email;
      return { id, superadmin: v.superadmin.has(id), epost };
    },
    async hentMedlemskap(userId) {
      if (v.medlemskapFeiler) throw new Error('db');
      return v.medlemmer.filter(m => m.user_id === userId).map(m => ({ org_id: m.org_id, role: m.role }));
    },
    async hentMedlemmer(orgId) {
      return v.medlemmer.filter(m => m.org_id === orgId).map(m => ({ user_id: m.user_id, role: m.role }));
    },
    async hentOrgNavn(orgId) { return v.orger[orgId] ?? null; },
    async slettAuthBruker(userId) {
      v.kall.push('auth:' + userId);
      if (v.authFeiler) throw new Error('Database error deleting user');
      v.auth.delete(userId);
    },
    async fjernMedlemskap(userId) {
      v.kall.push('medlemskap:' + userId);
      if (v.ryddFeiler) throw new Error('db');
      v.medlemmer = v.medlemmer.filter(m => m.user_id !== userId);
    },
    async fjernProfil(userId) {
      v.kall.push('profil:' + userId);
      if (v.ryddFeiler) throw new Error('db');
      delete v.profiler[userId];
    },
    async slippLaaser(userId) {
      v.kall.push('laaser:' + userId);
      if (v.ryddFeiler) throw new Error('db');
      for (const p of v.prosjekter) if (p.locked_by === userId) { p.locked_by = null; p.locked_by_name = null; }
    },
    // Som databasen: leter romslig (inneholder, uten forskjell på store/små). Logikken siler.
    async hentInvitasjoner(epost) {
      v.invKall.push('les');
      if (v.invFeiler === 'les' || v.ryddFeiler) throw new Error('db ' + epost);
      return v.invitasjoner.filter(i => i.email.toLowerCase().includes(epost)).map(i => ({ id: i.id, email: i.email }));
    },
    async slettInvitasjoner(ider) {
      v.invKall.push('slett:' + ider.join(','));
      if (v.invFeiler === 'slett') throw new Error('db');
      v.invitasjoner = v.invitasjoner.filter(i => !ider.includes(i.id));
    },
  };
  v.kjor =(jwt) => slettKonto(jwt, v.lager, (ord) => v.logg.push(ord));
  return v;
}

const urort = (v) => {
  assert.deepEqual(v.kall, [], 'ingenting skal være forsøkt slettet');
  assert.equal(v.auth.size, 6);
  assert.equal(v.medlemmer.length, 6);
  assert.equal(Object.keys(v.profiler).length, 6);
};

test('ikke innlogget: uten JWT → 401, ingenting slettes', async () => {
  const v = verden();
  const s = await v.kjor('');
  assert.deepEqual(s, { status: 401, body: { ok: false, melding: MELDING.ikkeInnlogget } });
  urort(v);
});

test('ikke innlogget: ugyldig JWT (f.eks. anon-nøkkelen) → 401, ingenting slettes', async () => {
  const v = verden();
  const s = await v.kjor('anon-nokkel');
  assert.equal(s.status, 401);
  assert.equal(s.body.ok, false);
  urort(v);
});

test('ikke innlogget: JWT for en bruker som alt er slettet → 401', async () => {
  const v = verden();
  v.auth.delete('cato');
  const s = await v.kjor('jwt-cato');
  assert.equal(s.status, 401);
  assert.deepEqual(v.kall, []);
});

test('vanlig medlem: slettes, medlemskap og profil borte, de andre urørt', async () => {
  const v = verden();
  const s = await v.kjor('jwt-cato');
  assert.deepEqual(s, { status: 200, body: { ok: true } });
  assert.equal(v.auth.has('cato'), false);
  assert.equal(v.medlemmer.some(m => m.user_id === 'cato'), false);
  assert.equal('cato' in v.profiler, false);
  assert.equal(v.auth.size, 5);
  assert.equal(v.medlemmer.length, 5);
  assert.equal(Object.keys(v.profiler).length, 5);
});

test('rekkefølge: Auth først, så medlemskap, profil og låser — alltid bare den innloggede', async () => {
  const v = verden();
  await v.kjor('jwt-cato');
  assert.deepEqual(v.kall, ['auth:cato', 'medlemskap:cato', 'profil:cato', 'laaser:cato']);
});

test('bevis og prosjekter blir hos bedriften; bare låsen slippes', async () => {
  const v = verden();
  // bo er admin i tofirma sammen med eieren eli, og vanlig medlem i elfirma → kan slettes.
  const s = await v.kjor('jwt-bo');
  assert.equal(s.body.ok, true);
  assert.deepEqual(v.bevis, [{ id: 'b1', org_id: 'elfirma', created_by: 'bo', installer_name: 'Bo Montør' }]);
  assert.equal(v.prosjekter.length, 1);
  assert.equal(v.prosjekter[0].org_id, 'elfirma');
  assert.equal(v.prosjekter[0].locked_by, null);
  assert.equal(v.prosjekter[0].locked_by_name, null);
});

test('eneste administrator med andre medlemmer → 409 med bedriftsnavnet, ingenting slettes', async () => {
  const v = verden();
  const s = await v.kjor('jwt-anna');
  assert.equal(s.status, 409);
  assert.equal(s.body.ok, false);
  assert.equal(s.body.melding,
    'Du er eneste administrator i Elfirma AS. Gi en annen administratorrollen først, eller skriv til post@varmeplan.no.');
  urort(v);
});

test('eneste administrator, men alene i bedriften → slettes (bedriften blir stående)', async () => {
  const v = verden();
  const s = await v.kjor('jwt-dina');
  assert.equal(s.body.ok, true);
  assert.equal(v.auth.has('dina'), false);
  assert.equal(v.orger.alene, 'Alene Elektro');
});

test('to administratorer (eier + admin) → den ene kan slettes', async () => {
  const v = verden();
  const s = await v.kjor('jwt-eli');
  assert.equal(s.body.ok, true);
  assert.equal(v.auth.has('eli'), false);
});

test('eier («owner») teller som administrator', async () => {
  const v = verden();
  v.medlemmer.push({ org_id: 'alene', user_id: 'cato', role: 'member' });
  const s = await v.kjor('jwt-dina');
  assert.equal(s.status, 409);
  assert.match(s.body.melding, /Alene Elektro/);
  assert.deepEqual(v.kall, []);
});

test('flere bedrifter: én sperre er nok til å stoppe', async () => {
  const v = verden();
  // bo blir eneste administrator i tofirma når eli gjøres til vanlig medlem.
  v.medlemmer.find(m => m.org_id === 'tofirma' && m.user_id === 'eli').role = 'member';
  const s = await v.kjor('jwt-bo');
  assert.equal(s.status, 409);
  assert.match(s.body.melding, /To Firma AS/);
  assert.deepEqual(v.kall, []);
});

test('bedrift uten navn → «bedriften» i meldingen', async () => {
  const v = verden();
  delete v.orger.elfirma;
  const s = await v.kjor('jwt-anna');
  assert.match(s.body.melding, /^Du er eneste administrator i bedriften\./);
});

test('bruker uten bedrift → slettes', async () => {
  const v = verden();
  v.medlemmer = v.medlemmer.filter(m => m.user_id !== 'cato');
  const s = await v.kjor('jwt-cato');
  assert.equal(s.body.ok, true);
});

test('superadmin → 403, ingenting slettes', async () => {
  const v = verden();
  const s = await v.kjor('jwt-kenneth');
  assert.deepEqual(s, { status: 403, body: { ok: false, melding: MELDING.superadmin } });
  urort(v);
});

test('Auth sier nei (f.eks. migrasjon 252 ikke kjørt) → 500, medlemskap og profil står', async () => {
  const v = verden({ authFeiler: true });
  const s = await v.kjor('jwt-cato');
  assert.deepEqual(s, { status: 500, body: { ok: false, melding: MELDING.feil } });
  assert.deepEqual(v.kall, ['auth:cato']);
  assert.equal(v.auth.has('cato'), true);
  assert.equal(v.medlemmer.length, 6);
  assert.equal('cato' in v.profiler, true);
});

test('medlemskapene kan ikke leses → 500, ingenting slettes', async () => {
  const v = verden({ medlemskapFeiler: true });
  const s = await v.kjor('jwt-cato');
  assert.equal(s.status, 500);
  urort(v);
});

test('rydding feiler etter at brukeren er slettet → fortsatt ok:true', async () => {
  const v = verden({ ryddFeiler: true });
  const s = await v.kjor('jwt-cato');
  assert.deepEqual(s, { status: 200, body: { ok: true } });
  assert.equal(v.auth.has('cato'), false);
  assert.deepEqual(v.kall, ['auth:cato', 'medlemskap:cato', 'profil:cato', 'laaser:cato']);
});

test('verken svar eller logg inneholder e-post eller navn', async () => {
  for (const hvem of ['anna', 'bo', 'cato', 'dina', 'eli', 'kenneth']) {
    for (const over of [{}, { authFeiler: true }, { ryddFeiler: true }]) {
      const v = verden(over);
      const p = { ...v.profiler[hvem] };
      const s = await v.kjor('jwt-' + hvem);
      const tekst = JSON.stringify(s) + ' ' + v.logg.join(' ');
      assert.equal(tekst.includes(p.email), false, 'e-post i svar/logg for ' + hvem);
      assert.equal(tekst.includes(p.full_name), false, 'navn i svar/logg for ' + hvem);
      assert.equal(tekst.includes('@elfirma') || tekst.includes('@alene') || tekst.includes('@tofirma'), false);
    }
  }
});

test('finnSperre: tabellen', () => {
  const m = (...r) => r.map(([user_id, role]) => ({ user_id, role }));
  const jeg = (role) => [{ org_id: 'o', role }];
  assert.equal(finnSperre('a', jeg('admin'), { o: m(['a', 'admin'], ['b', 'member']) }), 'o');
  assert.equal(finnSperre('a', jeg('owner'), { o: m(['a', 'owner'], ['b', 'member']) }), 'o');
  assert.equal(finnSperre('a', jeg('admin'), { o: m(['a', 'admin'], ['b', 'admin']) }), null);
  assert.equal(finnSperre('a', jeg('admin'), { o: m(['a', 'admin'], ['b', 'owner']) }), null);
  assert.equal(finnSperre('a', jeg('admin'), { o: m(['a', 'admin']) }), null);
  assert.equal(finnSperre('a', jeg('member'), { o: m(['a', 'member'], ['b', 'member']) }), null);
  assert.equal(finnSperre('a', jeg('Admin'), { o: m(['a', 'Admin'], ['b', 'member']) }), 'o');
  assert.equal(finnSperre('a', [], {}), null);
});

// ── 258: invitasjoner til e-posten slettes også ─────────────────────────────
const invIder = (v) => v.invitasjoner.map(i => i.id);

test('258: invitasjoner med samme e-post slettes — også med annen skrift og mellomrom, og uansett status', async () => {
  const v = verden();
  const s = await v.kjor('jwt-cato');
  assert.deepEqual(s, { status: 200, body: { ok: true } });
  assert.deepEqual(v.invKall, ['les', 'slett:i1,i2,i3']);
  assert.equal(invIder(v).some(id => ['i1', 'i2', 'i3'].includes(id)), false);
});

test('258: andre e-poster røres ikke (heller ikke de som bare ligner)', async () => {
  const v = verden();
  await v.kjor('jwt-cato');
  assert.deepEqual(invIder(v), ['i4', 'i5', 'i6', 'i7']);
  assert.equal(v.invitasjoner.find(i => i.id === 'i4').email, 'bo@elfirma.no');
});

test('258: e-posten i Auth har store bokstaver og mellomrom → de samme invitasjonene slettes', async () => {
  const v = verden({ authEpost: { cato: ' CATO@elfirma.NO  ' } });
  const s = await v.kjor('jwt-cato');
  assert.equal(s.body.ok, true);
  assert.deepEqual(invIder(v), ['i4', 'i5', 'i6', 'i7']);
});

test('258: ingen invitasjoner til e-posten → ingenting slettes, fortsatt ok', async () => {
  const v = verden();
  const s = await v.kjor('jwt-dina');
  assert.equal(s.body.ok, true);
  assert.deepEqual(v.invKall, ['les']);
  assert.equal(v.invitasjoner.length, 7);
});

test('258: bruker uten e-post i Auth → det letes ikke, ingenting slettes', async () => {
  for (const tom of [null, undefined, '', '   ']) {
    const v = verden({ authEpost: { cato: tom } });
    const s = await v.kjor('jwt-cato');
    assert.equal(s.body.ok, true);
    assert.deepEqual(v.invKall, []);
    assert.equal(v.invitasjoner.length, 7);
  }
});

test('258: ryddingen feiler (lesing eller sletting) → fortsatt ok:true, én logglinje uten e-post', async () => {
  for (const hvor of ['les', 'slett']) {
    const v = verden({ invFeiler: hvor });
    const s = await v.kjor('jwt-cato');
    assert.deepEqual(s, { status: 200, body: { ok: true } });
    assert.equal(v.auth.has('cato'), false);
    assert.equal(v.invitasjoner.length, 7, 'ingenting er slettet når ryddingen feiler');
    assert.deepEqual(v.logg, ['rydding feilet: invitasjoner', 'slettet']);
    assert.equal(v.logg.join(' ').toLowerCase().includes('cato'), false);
    assert.equal(v.logg.join(' ').includes('@'), false);
  }
});

test('258: invitasjoner røres ikke når kontoen ikke slettes (401, 403, 409, 500)', async () => {
  for (const [jwt, over] of [['', {}], ['jwt-kenneth', {}], ['jwt-anna', {}], ['jwt-cato', { authFeiler: true }], ['jwt-cato', { medlemskapFeiler: true }]]) {
    const v = verden(over);
    v.invitasjoner.push({ id: 'i8', org_id: 'alene', email: 'anna@elfirma.no', status: 'pending' },
                        { id: 'i9', org_id: 'alene', email: 'k@varmeplan.no', status: 'pending' });
    const s = await v.kjor(jwt);
    assert.equal(s.body.ok, false);
    assert.deepEqual(v.invKall, []);
    assert.equal(v.invitasjoner.length, 9);
  }
});

test('258: invitasjonene slettes etter Auth og etter den andre ryddingen', async () => {
  const v = verden();
  const rekke = [];
  for (const navn of ['slettAuthBruker', 'fjernMedlemskap', 'fjernProfil', 'slippLaaser', 'hentInvitasjoner', 'slettInvitasjoner']) {
    const orig = v.lager[navn];
    v.lager[navn] = async (...a) => { rekke.push(navn); return orig(...a); };
  }
  await v.kjor('jwt-cato');
  assert.deepEqual(rekke, ['slettAuthBruker', 'fjernMedlemskap', 'fjernProfil', 'slippLaaser', 'hentInvitasjoner', 'slettInvitasjoner']);
});

test('258: normEpost og sammeEpost', () => {
  assert.equal(normEpost('  Cato@ElFirma.NO\n'), 'cato@elfirma.no');
  assert.equal(normEpost(null), '');
  assert.equal(sammeEpost('a@b.no', ' A@B.NO '), true);
  assert.equal(sammeEpost('a@b.no', 'aa@b.no'), false);
  assert.equal(sammeEpost('', ''), false);
  assert.equal(sammeEpost(null, undefined), false);
});
