-- ============================================================================
-- 267 - MERKET "TATT MED OFFLINE AV ..." (tabellen project_offline_marks)
-- ============================================================================
-- Lop 263 (Varmeplan uten internett), plan-steg 4. Kjores for haand i Supabase SQL
-- Editor. Lim inn HELE fila og trykk Run.
-- Kan kjores flere ganger uten skade. Sletter ingen rader. Bare tillegg:
--   en ny tabell med fire regler (RLS). Ingen eksisterende tabell eller regel er endret
--   (unntak: se punkt 3 under, som bare slaar til hvis databasen har en CHECK repoet
--   ikke kjenner).
--
-- HVORFOR
--   Naar noen tar et prosjekt med offline (265) og endrer det uten nett (266), vet ikke
--   kollegene det. Endrer en kollega prosjektet i mellomtiden, maa den forste velge
--   mellom to versjoner naar maskinen er tilbake paa nett (267). Merket gjor at
--   kollegene ser det for de aapner prosjektet: "Tatt med offline av Kenneth 03.12."
--   Merket er et VARSEL. Det laaser ingenting.
--
-- ETTER DENNE FILA
--   1) Tabellen public.project_offline_marks, en rad per prosjekt, bruker og maskin:
--        id           uuid          - nokkel
--        project_id   uuid          - prosjektet (slettes prosjektet, slettes merket)
--        user_id      uuid          - hvem som tok det med (auth.uid())
--        user_name    text          - navnet, slik det skal vises
--        taken_at     timestamptz   - naar prosjektet ble tatt med
--        seen_at      timestamptz   - sist maskinen var paa nett med prosjektet liggende
--        device_id    text          - tilfeldig id for nettleseren (ikke sporbar til maskinen)
--        device_name  text          - f.eks. "Chrome paa Windows"
--      Unik paa (project_id, user_id, device_id): samme bruker kan ha tatt prosjektet
--      med paa to maskiner, og fjerner hun det fra den ene, staar merket for den andre.
--   2) Regler (RLS) - den eneste sikkerhetsgrensen:
--        lese    - alle som kan lese PROSJEKTET (regelen spor romtegner_projects, saa
--                  prosjektets egne regler avgjor: bedriften, delte prosjekter, superadmin)
--        skrive  - bare egne rader (user_id = auth.uid()), og bare for prosjekter en kan lese
--        endre   - bare egne rader
--        slette  - bare egne rader
--      Ikke-innloggede (anon) har ingen tilgang.
--   3) project_versions.version_type: 263, 266 og 267 legger inn verdiene 'konflikt' og
--      'offline'. I repoet er kolonnen fri tekst uten CHECK. Finnes det likevel en CHECK
--      i databasen som nevner version_type men ikke begge verdiene, FJERNES den (web ville
--      ellers ikke faatt lagt versjonene i historikken). Det staar i resultatet som ENDRET.
--      Finnes det ingen slik, skjer ingenting.
--
-- FOR FILA ER KJORT: web merker at tabellen mangler, viser ingen merker og ingen varsler,
--   og skriver en linje i konsollen. Alt annet virker som for (fail-open).
--
-- RESULTATET du ser etter kjoring er en tabell med tre deler:
--   FOR    - slik det var for fila ble kjort
--   ETTER  - tabellen, kolonnene og reglene slik de er naa
--   TEST   - merker skrives og leses som ulike brukere i en blokk som ALLTID rulles
--            tilbake. Alt skal vaere OK. Ingenting blir liggende igjen.
--
-- ----------------------------------------------------------------------------
-- KONTROLLSPORRINGER (kan kjores alene, naar som helst - bare lesing)
-- ----------------------------------------------------------------------------
--   -- Reglene paa tabellen (skal gi 4 rader etter 267):
--   select policyname, cmd, qual, with_check from pg_policies
--    where schemaname = 'public' and tablename = 'project_offline_marks' order by policyname;
--
--   -- Hvem har tatt med hva:
--   select p.project_no, p.name, m.user_name, m.taken_at, m.seen_at, m.device_name
--     from project_offline_marks m join romtegner_projects p on p.id = m.project_id
--    order by m.taken_at desc;
--
--   -- Merker fra maskiner som ikke har vaert paa nett paa 30 dager (kan vaere glemt):
--   select p.project_no, p.name, m.user_name, m.taken_at, m.seen_at, m.device_name
--     from project_offline_marks m join romtegner_projects p on p.id = m.project_id
--    where coalesce(m.seen_at, m.taken_at) < now() - interval '30 days';
--
--   -- Versjoner i historikken fra to-versjoner-valg og fra offline:
--   select project_id, version_type, label, created_at from project_versions
--    where version_type in ('konflikt', 'offline') order by created_at desc limit 20;
--
-- ----------------------------------------------------------------------------
-- TILBAKERULLING (fjern "--" og kjor). Web viser da ingen merker (fail-open).
-- ----------------------------------------------------------------------------
--   drop table if exists public.project_offline_marks;
--
--   -- Fjerne ETT merke som er blitt staaende (maskinen finnes ikke lenger):
--   -- delete from public.project_offline_marks where id = '<id>';
-- ============================================================================


-- --- 0. RESULTATTABELL + "FOR"-BILDET ----------------------------------------
drop table if exists pg_temp._resultat_267;
create temp table _resultat_267 (
  nr      serial primary key,
  del     text,
  navn    text,
  verdi   text
);

insert into _resultat_267 (del, navn, verdi)
select 'FOR', 'tabellen project_offline_marks',
       case when to_regclass('public.project_offline_marks') is null
            then 'finnes ikke (forste kjoring)' else 'finnes' end;

insert into _resultat_267 (del, navn, verdi)
select 'FOR', 'regel ' || policyname, cmd
from pg_policies
where schemaname = 'public' and tablename = 'project_offline_marks'
order by policyname;

insert into _resultat_267 (del, navn, verdi)
select 'FOR', 'project_versions / ' || c.conname, pg_get_constraintdef(c.oid)
from pg_constraint c
where to_regclass('public.project_versions') is not null
  and c.conrelid = to_regclass('public.project_versions')
  and c.contype = 'c'
  and pg_get_constraintdef(c.oid) like '%version_type%';


-- --- 1. TABELLEN ---------------------------------------------------------------
create table if not exists public.project_offline_marks (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.romtegner_projects(id) on delete cascade,
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  user_name    text,
  taken_at     timestamptz not null default now(),
  seen_at      timestamptz,
  device_id    text not null default '',
  device_name  text,
  constraint project_offline_marks_unik unique (project_id, user_id, device_id)
);

create index if not exists project_offline_marks_bruker_idx
  on public.project_offline_marks (user_id, device_id);

comment on table public.project_offline_marks is
  '267: hvem som har tatt et prosjekt med offline (265). Et varsel til kollegene, ingen laas.';
comment on column public.project_offline_marks.device_id is
  '267: tilfeldig id laget i nettleseren forste gang noe tas med. Skiller to maskiner for samme bruker.';
comment on column public.project_offline_marks.seen_at is
  '267: sist maskinen startet med nett og prosjektet fortsatt laa paa den.';


-- --- 2. REGLER (RLS) -----------------------------------------------------------
-- Lesing folger PROSJEKTET: under-sporringen mot romtegner_projects kjorer med
-- brukerens egne rettigheter, saa prosjektets regler avgjor hvem som ser merket.
-- Ingen regel leser auth.users.
alter table public.project_offline_marks enable row level security;

drop policy if exists project_offline_marks_les on public.project_offline_marks;
create policy project_offline_marks_les on public.project_offline_marks
  for select to authenticated
  using (exists (select 1 from public.romtegner_projects p where p.id = project_offline_marks.project_id));

drop policy if exists project_offline_marks_skriv on public.project_offline_marks;
create policy project_offline_marks_skriv on public.project_offline_marks
  for insert to authenticated
  with check (user_id = auth.uid()
              and exists (select 1 from public.romtegner_projects p where p.id = project_offline_marks.project_id));

drop policy if exists project_offline_marks_endre on public.project_offline_marks;
create policy project_offline_marks_endre on public.project_offline_marks
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists project_offline_marks_slett on public.project_offline_marks;
create policy project_offline_marks_slett on public.project_offline_marks
  for delete to authenticated
  using (user_id = auth.uid());

revoke all on public.project_offline_marks from anon;
grant select, insert, update, delete on public.project_offline_marks to authenticated;


-- --- 3. project_versions.version_type ------------------------------------------
-- Fjerner bare en CHECK som nevner version_type og IKKE slipper inn baade 'konflikt'
-- og 'offline'. I repoet finnes ingen slik CHECK, saa dette er normalt uten virkning.
do $$
declare
  r record;
begin
  if to_regclass('public.project_versions') is null then
    insert into _resultat_267 (del, navn, verdi) values
      ('OPPLYSNING', 'project_versions', 'Tabellen finnes ikke. Versjonshistorikken er ikke satt opp i denne databasen.');
    return;
  end if;
  for r in
    select c.conname, pg_get_constraintdef(c.oid) as def
    from pg_constraint c
    where c.conrelid = 'public.project_versions'::regclass
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) like '%version_type%'
      and not (pg_get_constraintdef(c.oid) like '%konflikt%' and pg_get_constraintdef(c.oid) like '%offline%')
  loop
    execute format('alter table public.project_versions drop constraint %I', r.conname);
    insert into _resultat_267 (del, navn, verdi) values
      ('ENDRET', 'project_versions / ' || r.conname,
       'CHECK fjernet, den slapp ikke inn ''konflikt'' og ''offline'': ' || r.def);
  end loop;
end $$;

insert into _resultat_267 (del, navn, verdi)
select 'ETTER', 'project_versions.version_type',
       case when exists (select 1 from pg_constraint c
                          where to_regclass('public.project_versions') is not null
                            and c.conrelid = to_regclass('public.project_versions')
                            and c.contype = 'c'
                            and pg_get_constraintdef(c.oid) like '%version_type%')
            then 'har en CHECK som slipper inn ''konflikt'' og ''offline'''
            else 'OK - fri tekst, ingen CHECK' end;


-- --- 4. "ETTER"-BILDET ---------------------------------------------------------
insert into _resultat_267 (del, navn, verdi)
select 'ETTER', 'kolonne ' || column_name,
       data_type || case when is_nullable = 'NO' then '  not null' else '' end
         || coalesce('  default ' || column_default, '')
from information_schema.columns
where table_schema = 'public' and table_name = 'project_offline_marks'
order by ordinal_position;

insert into _resultat_267 (del, navn, verdi)
select 'ETTER', 'regel ' || policyname,
       cmd || coalesce('  using ' || qual, '') || coalesce('  with check ' || with_check, '')
from pg_policies
where schemaname = 'public' and tablename = 'project_offline_marks'
order by policyname;

insert into _resultat_267 (del, navn, verdi)
select 'ETTER', 'RLS slaatt paa',
       case when c.relrowsecurity then 'OK' else 'FEIL - RLS er ikke slaatt paa' end
from pg_class c where c.oid = 'public.project_offline_marks'::regclass;

insert into _resultat_267 (del, navn, verdi)
select 'ETTER', 'tilgang for ikke-innloggede (anon)',
       case when has_table_privilege('anon', 'public.project_offline_marks', 'select')
              or has_table_privilege('anon', 'public.project_offline_marks', 'insert')
            then 'FEIL - anon har tilgang' else 'OK - ingen' end;


-- --- 5. TEST -------------------------------------------------------------------
-- Et ekte prosjekt og eieren. Alt ligger i en indre blokk som avsluttes med en feil
-- med vilje. Da ruller Postgres tilbake alt blokka gjorde, ogsaa rollebyttene.
-- Bare svarene (variablene) overlever, og skrives til resultattabellen.
do $$
declare
  v_id      uuid;
  v_uid     uuid;
  v_annen   uuid;
  v_ukjent  uuid;
  v_n       bigint;
  r         record;
  t_egen    text := 'ikke provd';
  t_les     text := 'ikke provd';
  t_dobbel  text := 'ikke provd';
  t_oppd    text := 'ikke provd';
  t_falsk   text := 'ikke provd';
  t_lesann  text := 'ikke provd';
  t_endann  text := 'ikke provd';
  t_sletann text := 'ikke provd';
  t_slett   text := 'ikke provd';
  t_ukjent  text := 'ikke provd';
  t_anon    text := 'ikke provd';
  v_uventet text := null;
  v_for     bigint;
  v_etter   bigint;
begin
  select count(*) into v_for from public.project_offline_marks;

  select p.id, p.user_id into v_id, v_uid
  from public.romtegner_projects p
  where p.user_id is not null
  order by p.created_at
  limit 1;

  if v_id is null then
    insert into _resultat_267 (del, navn, verdi) values
      ('TEST', 'ikke kjort', 'Fant ikke et prosjekt med eier aa prove paa.');
    return;
  end if;

  select id into v_annen from public.profiles where id <> v_uid order by id limit 1;

  begin
    -- 1) Eieren setter sitt eget merke.
    begin
      perform set_config('request.jwt.claims', json_build_object('sub', v_uid::text, 'role', 'authenticated')::text, true);
      perform set_config('request.jwt.claim.sub', v_uid::text, true);
      set local role authenticated;
      insert into public.project_offline_marks (project_id, user_id, user_name, device_id, device_name)
        values (v_id, v_uid, 'Test 267', 'test-267-a', 'Test');
      t_egen := 'OK';
      select count(*) into v_n from public.project_offline_marks where project_id = v_id and device_id = 'test-267-a';
      t_les := case when v_n = 1 then 'OK (1 rad)' else 'FEIL - ser ' || v_n || ' rader' end;

      -- 2) Samme merke en gang til avvises (unik), og "sett eller oppdater" gaar.
      begin
        insert into public.project_offline_marks (project_id, user_id, device_id) values (v_id, v_uid, 'test-267-a');
        t_dobbel := 'FEIL - to like rader ble tatt imot';
      exception when unique_violation then t_dobbel := 'OK (avvist: finnes alt)';
      end;
      insert into public.project_offline_marks (project_id, user_id, device_id, seen_at)
        values (v_id, v_uid, 'test-267-a', now())
        on conflict (project_id, user_id, device_id) do update set seen_at = excluded.seen_at;
      select count(*) into v_n from public.project_offline_marks
       where project_id = v_id and device_id = 'test-267-a' and seen_at is not null;
      t_oppd := case when v_n = 1 then 'OK' else 'FEIL - raden ble ikke oppdatert' end;

      -- 3) Eieren kan ikke skrive et merke i en annens navn.
      if v_annen is not null then
        begin
          insert into public.project_offline_marks (project_id, user_id, device_id) values (v_id, v_annen, 'test-267-falsk');
          t_falsk := 'FEIL - merke i en annens navn ble tatt imot';
        exception when insufficient_privilege then t_falsk := 'OK (avvist av RLS)';
                  when others then t_falsk := 'FEIL - annen feil: ' || sqlerrm;
        end;
      else
        t_falsk := 'ikke kjort (fant ingen annen bruker)';
      end if;
    exception when others then
      t_egen := 'KUNNE IKKE PROVES FRA SQL: ' || sqlerrm;
    end;

    -- 4) En annens merke paa samme prosjekt: eieren kan LESE det, men ikke endre eller slette det.
    reset role;
    if v_annen is not null then
      begin
        insert into public.project_offline_marks (project_id, user_id, user_name, device_id)
          values (v_id, v_annen, 'Annen 267', 'test-267-b');
        perform set_config('request.jwt.claims', json_build_object('sub', v_uid::text, 'role', 'authenticated')::text, true);
        perform set_config('request.jwt.claim.sub', v_uid::text, true);
        set local role authenticated;
        select count(*) into v_n from public.project_offline_marks where project_id = v_id and device_id = 'test-267-b';
        t_lesann := case when v_n = 1 then 'OK (ser den)' else 'FEIL - ser ' || v_n || ' rader' end;
        update public.project_offline_marks set user_name = 'Endret' where project_id = v_id and device_id = 'test-267-b';
        get diagnostics v_n = row_count;
        t_endann := case when v_n = 0 then 'OK (0 rader)' else 'FEIL - ' || v_n || ' rad(er) endret' end;
        delete from public.project_offline_marks where project_id = v_id and device_id = 'test-267-b';
        get diagnostics v_n = row_count;
        t_sletann := case when v_n = 0 then 'OK (0 rader)' else 'FEIL - ' || v_n || ' rad(er) slettet' end;
        -- 5) Eieren fjerner sitt eget.
        delete from public.project_offline_marks where project_id = v_id and device_id = 'test-267-a';
        get diagnostics v_n = row_count;
        t_slett := case when v_n = 1 then 'OK (1 rad)' else 'FEIL - ' || v_n || ' rad(er) slettet' end;
      exception when others then
        t_lesann := 'KUNNE IKKE PROVES FRA SQL: ' || sqlerrm;
      end;
    else
      t_lesann := 'ikke kjort (fant ingen annen bruker)';
      t_endann := t_lesann; t_sletann := t_lesann; t_slett := t_lesann;
    end if;

    -- 6) En bruker som IKKE kan lese prosjektet, ser ikke merket.
    reset role;
    begin
      for r in select id from public.profiles where id <> v_uid order by id limit 40 loop
        perform set_config('request.jwt.claims', json_build_object('sub', r.id::text, 'role', 'authenticated')::text, true);
        perform set_config('request.jwt.claim.sub', r.id::text, true);
        set local role authenticated;
        select count(*) into v_n from public.romtegner_projects where id = v_id;
        if v_n = 0 then v_ukjent := r.id; exit; end if;
        reset role;
      end loop;
      if v_ukjent is null then
        t_ukjent := 'ikke kjort (fant ingen bruker uten tilgang til testprosjektet blant de 40 forste)';
      else
        select count(*) into v_n from public.project_offline_marks where project_id = v_id;
        t_ukjent := case when v_n = 0 then 'OK (0 rader)' else 'FEIL - ser ' || v_n || ' rad(er)' end;
      end if;
    exception when others then
      t_ukjent := 'KUNNE IKKE PROVES FRA SQL: ' || sqlerrm;
    end;

    -- 7) Ikke-innloggede (anon) kommer ikke inn.
    reset role;
    begin
      perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
      perform set_config('request.jwt.claim.sub', '', true);
      set local role anon;
      select count(*) into v_n from public.project_offline_marks;
      t_anon := 'FEIL - anon fikk lese (' || v_n || ' rader)';
    exception when insufficient_privilege then t_anon := 'OK (ingen tilgang)';
              when others then t_anon := 'KUNNE IKKE PROVES FRA SQL: ' || sqlerrm;
    end;
    reset role;

    -- Med vilje: ruller tilbake alt i denne blokka.
    raise exception using errcode = 'T0267', message = '267: test ferdig, ruller tilbake';
  exception
    when sqlstate 'T0267' then null;
    when others then v_uventet := sqlerrm;
  end;

  reset role;

  insert into _resultat_267 (del, navn, verdi) values
    ('TEST', 'eieren setter sitt eget merke',                              t_egen),
    ('TEST', 'eieren ser merket sitt',                                     t_les),
    ('TEST', 'samme merke to ganger avvises',                              t_dobbel),
    ('TEST', 'sett-eller-oppdater (slik web gjor det)',                    t_oppd),
    ('TEST', 'merke i en annens navn avvises',                             t_falsk),
    ('TEST', 'en kollegas merke paa prosjektet kan leses',                 t_lesann),
    ('TEST', 'en kollegas merke kan ikke endres',                          t_endann),
    ('TEST', 'en kollegas merke kan ikke slettes',                         t_sletann),
    ('TEST', 'eieren fjerner sitt eget merke',                             t_slett),
    ('TEST', 'bruker uten tilgang til prosjektet ser ikke merket',         t_ukjent),
    ('TEST', 'ikke-innloggede (anon) har ingen tilgang',                   t_anon);

  if v_uventet is not null then
    insert into _resultat_267 (del, navn, verdi) values
      ('TEST', 'uventet feil i testen (alt er rullet tilbake)', v_uventet);
  end if;

  -- Skal alltid vaere uendret: testen la ikke igjen noe.
  select count(*) into v_etter from public.project_offline_marks;
  insert into _resultat_267 (del, navn, verdi) values
    ('TEST', 'antall merker etter tilbakerulling (skal vaere uendret)',
     case when v_etter = v_for then 'OK (' || v_etter || ')' else 'FEIL - var ' || v_for || ', er ' || v_etter end);
end $$;


-- --- 6. RESULTAT (det du ser etter Run) ---------------------------------------
-- Forventet:
--   FOR    tabellen finnes ikke (forste kjoring)
--   ETTER  aatte kolonner, fire regler, RLS slaatt paa, anon uten tilgang,
--          project_versions.version_type: OK - fri tekst, ingen CHECK
--   ingen rad med ENDRET (da fantes det en CHECK repoet ikke kjente - si fra)
--   alle TEST-rader begynner med OK
--   "KUNNE IKKE PROVES FRA SQL", "ikke provd" og "ikke kjort" er ikke feil i reglene:
--   prov da fra web i stedet (docs/267/RAPPORT.md, "Kenneth maa prove for haand").
select del, navn, verdi from _resultat_267 order by nr;
