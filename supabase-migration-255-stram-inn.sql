-- ============================================================================
-- 255 - STRAM INN: nye prosjekter og fillageret "documentation"
-- ============================================================================
-- Lop 246 (montorappen klar for App Store). Kjores for haand i Supabase SQL Editor.
-- Lim inn HELE fila og trykk Run. Kan kjores flere ganger uten skade.
-- Sletter ingen rader og ingen filer. Endrer bare tre regler (policyer).
--
-- HVORFOR
-- Maalt i 245 (D1) og bekreftet av Kenneth 02.11.2026 (live policyer):
--   * romtegner_projects, INSERT:  with check (auth.uid() IS NOT NULL)
--     -> enhver innlogget bruker kan lage prosjekt i hvilken som helst bedrift.
--   * storage.objects, bucket "documentation", INSERT og UPDATE: auth.uid() IS NOT NULL
--     -> enhver innlogget bruker kan skrive (og skrive over) filer i alle bedrifters mapper.
--
-- ETTER DENNE FILA
--   1) Nytt prosjekt: bare naar org_id er en bedrift brukeren er medlem av,
--      OG user_id er brukeren selv. Superadmin som i dag (egen policy, urort).
--      Prosjekt uten bedrift (org_id tom) kan ikke lenger lages av vanlige brukere.
--   2) Skrive/skrive over i "documentation": bare i
--        <egen bedrifts id>/...             (garantibevis: foto, signatur, PDF - app og web)
--        claims/<sak-id>/...                naar brukeren har tilgang til saken (web "Meld feil")
--      Superadmin: alt. LESING ER IKKE ENDRET.
--
-- URORT: lesing, oppdatering og sletting av prosjekter. Lesing i fillageret.
--        Bucket "branding". Alle andre tabeller.
--
-- RESULTATET du ser etter kjoring er en tabell med tre deler:
--   FOR    - policyene slik de var for fila ble kjort
--   ETTER  - policyene slik de er naa (+ ADVARSEL hvis en annen regel fortsatt aapner)
--   TEST   - en bruker proves mot egen og fremmed bedrift. Alt skal vaere OK.
--            Testen legger inn rader i en blokk som ALLTID rulles tilbake.
--            Ingenting blir liggende igjen.
--
-- ----------------------------------------------------------------------------
-- KONTROLLSPORRINGER (kan kjores alene, naar som helst - bare lesing)
-- ----------------------------------------------------------------------------
--   select policyname, cmd, roles, qual, with_check
--     from pg_policies where schemaname = 'public' and tablename = 'romtegner_projects'
--     order by cmd, policyname;
--
--   select policyname, cmd, roles, qual, with_check
--     from pg_policies where schemaname = 'storage' and tablename = 'objects'
--     order by cmd, policyname;
--
--   -- Hvem merker endringen? Brukere uten bedrift kan ikke lenger lage prosjekt:
--   select count(*) as prosjekter_uten_bedrift from romtegner_projects where org_id is null;
--   select p.id, p.email from profiles p
--     where not exists (select 1 from organization_members m where m.user_id = p.id);
--
-- ----------------------------------------------------------------------------
-- TILBAKERULLING (setter de gamle, aapne reglene tilbake - fjern "--" og kjor)
-- ----------------------------------------------------------------------------
--   drop policy if exists "Medlem oppretter prosjekt i egen bedrift" on public.romtegner_projects;
--   drop policy if exists "Autentiserte kan opprette prosjekter" on public.romtegner_projects;
--   create policy "Autentiserte kan opprette prosjekter" on public.romtegner_projects
--     for insert with check (auth.uid() is not null);
--
--   drop policy if exists "documentation skriv egen bedrift" on storage.objects;
--   drop policy if exists "documentation oppdater egen bedrift" on storage.objects;
--   drop policy if exists "Authenticated write documentation" on storage.objects;
--   create policy "Authenticated write documentation" on storage.objects for insert
--     with check (bucket_id = 'documentation' and auth.uid() is not null);
--   drop policy if exists "Authenticated update documentation" on storage.objects;
--   create policy "Authenticated update documentation" on storage.objects for update
--     using (bucket_id = 'documentation' and auth.uid() is not null);
--
--   (public.user_org_ids() blir staaende - den brukes av andre regler.)
-- ============================================================================


-- --- 0. RESULTATTABELL + "FOR"-BILDET ----------------------------------------
-- Midlertidig tabell (bare denne okta). Supabase viser bare siste sporring, saa
-- for/etter/test samles her og vises helt til slutt.
drop table if exists pg_temp._resultat_255;
create temp table _resultat_255 (
  nr      serial primary key,
  del     text,
  navn    text,
  verdi   text
);

insert into _resultat_255 (del, navn, verdi)
select 'FOR',
       schemaname || '.' || tablename || ' / ' || cmd || ' / ' || policyname,
       'USING: ' || coalesce(qual, '-') || '   CHECK: ' || coalesce(with_check, '-')
from pg_policies
where (schemaname = 'public'  and tablename = 'romtegner_projects')
   or (schemaname = 'storage' and tablename = 'objects')
order by schemaname, tablename, cmd, policyname;


-- --- 1. MEDLEMSKAP: gjenbruker public.user_org_ids() -------------------------
-- Samme funksjon som i supabase-migration-org-member-visibility.sql, ordrett.
-- Staar her ogsaa, slik at fila virker selv om den migrasjonen ikke er kjort.
-- SECURITY DEFINER: leser medlemskap uten aa gaa via RLS paa organization_members.
create or replace function public.user_org_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select org_id from public.organization_members where user_id = auth.uid()
$$;

revoke all on function public.user_org_ids() from public;
grant execute on function public.user_org_ids() to authenticated;


-- --- 2. NYTT PROSJEKT: bare i egen bedrift, bare som seg selv ----------------
-- Superadmin: "Superadmin full tilgang prosjekter" (for all using is_superadmin())
-- er urort og gjelder ogsaa INSERT.
drop policy if exists "Autentiserte kan opprette prosjekter" on public.romtegner_projects;
drop policy if exists "Autentiserte brukere kan opprette prosjekter" on public.romtegner_projects;
drop policy if exists "Medlem oppretter prosjekt i egen bedrift" on public.romtegner_projects;

create policy "Medlem oppretter prosjekt i egen bedrift" on public.romtegner_projects
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and org_id in (select public.user_org_ids())
  );


-- --- 3. FILLAGERET "documentation": skriv bare i egen bedrifts mappe ---------
-- Stiene (maalt i koden 03.12.2026):
--   app  (writeRepo.ts storagePathFor):  <org_id>/<bevis-id>/<fil>
--   web  (_docGenerate):                 <org_id>/<bevis-id>/photo-..., signature.png, garantibevis-...pdf
--   web  (Meld feil):                    claims/<sak-id>/photo-maaling.jpg
-- Forste ledd i stien sammenlignes som TEKST (ingen uuid-cast som kan feile).
-- claims-grenen tas bare med hvis tabellen public.claims finnes. Sporringen mot
-- claims gaar gjennom RLS paa claims, saa "har tilgang til saken" er samme regel
-- som i resten av appen (bedriften som meldte, leverandoren, superadmin).
do $$
declare
  v_cond text;
begin
  v_cond :=
    'bucket_id = ''documentation'' and ('
    || ' coalesce((auth.jwt() -> ''app_metadata'' ->> ''is_superadmin'') = ''true'', false)'
    || ' or split_part(objects.name, ''/'', 1) in'
    || '    (select t.org_id::text from public.user_org_ids() as t(org_id))';

  if to_regclass('public.claims') is not null then
    v_cond := v_cond
      || ' or (split_part(objects.name, ''/'', 1) = ''claims'''
      || '     and exists (select 1 from public.claims c'
      || '                 where c.id::text = split_part(objects.name, ''/'', 2)))';
  else
    raise notice '255: public.claims finnes ikke - claims-grenen er ikke lagt inn.';
  end if;

  v_cond := v_cond || ' )';

  -- Gamle, aapne regler bort:
  execute 'drop policy if exists "Authenticated write documentation" on storage.objects';
  execute 'drop policy if exists "Authenticated update documentation" on storage.objects';
  -- Nye (drop forst, saa fila kan kjores igjen):
  execute 'drop policy if exists "documentation skriv egen bedrift" on storage.objects';
  execute 'drop policy if exists "documentation oppdater egen bedrift" on storage.objects';

  execute 'create policy "documentation skriv egen bedrift" on storage.objects'
       || ' for insert to authenticated with check (' || v_cond || ')';

  execute 'create policy "documentation oppdater egen bedrift" on storage.objects'
       || ' for update to authenticated using (' || v_cond || ') with check (' || v_cond || ')';
end $$;


-- --- 4. "ETTER"-BILDET + ADVARSLER -------------------------------------------
insert into _resultat_255 (del, navn, verdi)
select 'ETTER',
       schemaname || '.' || tablename || ' / ' || cmd || ' / ' || policyname,
       'USING: ' || coalesce(qual, '-') || '   CHECK: ' || coalesce(with_check, '-')
from pg_policies
where (schemaname = 'public'  and tablename = 'romtegner_projects')
   or (schemaname = 'storage' and tablename = 'objects')
order by schemaname, tablename, cmd, policyname;

-- En annen INSERT/ALL-regel paa prosjekter enn de to vi kjenner, aapner kanskje fortsatt.
insert into _resultat_255 (del, navn, verdi)
select 'ADVARSEL',
       'romtegner_projects / ' || cmd || ' / ' || policyname,
       'Ukjent regel som ogsaa slipper inn nye prosjekter. Se paa den: CHECK: '
         || coalesce(with_check, '-') || '   USING: ' || coalesce(qual, '-')
from pg_policies
where schemaname = 'public' and tablename = 'romtegner_projects'
  and cmd in ('INSERT', 'ALL')
  and permissive = 'PERMISSIVE'
  and policyname not in ('Medlem oppretter prosjekt i egen bedrift',
                         'Superadmin full tilgang prosjekter');

-- En annen skrive-regel i fillageret som nevner documentation, eller som ikke nevner noen bucket.
insert into _resultat_255 (del, navn, verdi)
select 'ADVARSEL',
       'storage.objects / ' || cmd || ' / ' || policyname,
       'Ukjent regel som kanskje slipper inn skriving i documentation. Se paa den: CHECK: '
         || coalesce(with_check, '-') || '   USING: ' || coalesce(qual, '-')
from pg_policies
where schemaname = 'storage' and tablename = 'objects'
  and cmd in ('INSERT', 'UPDATE', 'ALL')
  and permissive = 'PERMISSIVE'
  and policyname not in ('documentation skriv egen bedrift',
                         'documentation oppdater egen bedrift')
  and (   coalesce(qual, '') || coalesce(with_check, '') like '%documentation%'
       or coalesce(qual, '') || coalesce(with_check, '') not like '%bucket_id%');


-- --- 5. TEST -----------------------------------------------------------------
-- Finner en ekte bruker som er medlem av en bedrift (A) og ikke av en annen (B),
-- later som den brukeren er innlogget (rollen authenticated + JWT-krav), og prover:
--   prosjekt i A som seg selv            -> skal gaa
--   prosjekt i B                         -> skal nektes
--   prosjekt i A med en annens user_id   -> skal nektes
--   prosjekt uten bedrift                -> skal nektes
--   fil i documentation/<A>/...          -> skal gaa
--   fil i documentation/<B>/...          -> skal nektes
--   fil i documentation/ukjent/...       -> skal nektes
-- Alle forsokene ligger i en indre blokk som avsluttes med en feil med vilje.
-- Da ruller Postgres tilbake alt blokka gjorde (radene, prosjektnummer-telleren,
-- rollebyttet). Bare svarene (variablene) overlever, og skrives til resultattabellen.
do $$
declare
  v_user   uuid;
  v_org    uuid;
  v_other  uuid;
  v_p_own  text := 'ikke provd';
  v_p_oth  text := 'ikke provd';
  v_p_usr  text := 'ikke provd';
  v_p_nul  text := 'ikke provd';
  v_s_own  text := 'ikke provd';
  v_s_oth  text := 'ikke provd';
  v_s_ukj  text := 'ikke provd';
  v_uventet text := null;
begin
  select om.user_id, om.org_id, o.id
    into v_user, v_org, v_other
  from public.organization_members om
  join public.organizations o on o.id <> om.org_id
  where not exists (select 1 from public.organization_members x
                    where x.user_id = om.user_id and x.org_id = o.id)
    and exists (select 1 from auth.users u where u.id = om.user_id)
  limit 1;

  if v_user is null then
    insert into _resultat_255 (del, navn, verdi) values
      ('TEST', 'ikke kjort', 'Fant ingen bruker som er medlem av en bedrift og ikke av en annen (trenger minst to bedrifter).');
    return;
  end if;

  begin
    -- Lat som brukeren er innlogget.
    perform set_config('request.jwt.claims',
                       json_build_object('sub', v_user::text, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', v_user::text, true);
    set local role authenticated;

    -- Prosjekt i egen bedrift, som seg selv.
    begin
      insert into public.romtegner_projects (name, description, data, user_id, org_id)
      values ('TEST 255 - skal ikke finnes', '', '{}'::jsonb, v_user, v_org);
      v_p_own := 'OK (sluppet inn)';
    exception when others then
      v_p_own := 'FEIL - ble stoppet: ' || sqlerrm;
    end;

    -- Prosjekt i en bedrift brukeren ikke er medlem av.
    begin
      insert into public.romtegner_projects (name, description, data, user_id, org_id)
      values ('TEST 255 - skal ikke finnes', '', '{}'::jsonb, v_user, v_other);
      v_p_oth := 'FEIL - ble sluppet inn';
    exception
      when insufficient_privilege then v_p_oth := 'OK (nektet)';
      when others then v_p_oth := 'FEIL - annen feil: ' || sqlerrm;
    end;

    -- Prosjekt i egen bedrift, men med en annens user_id.
    begin
      insert into public.romtegner_projects (name, description, data, user_id, org_id)
      values ('TEST 255 - skal ikke finnes', '', '{}'::jsonb,
              '00000000-0000-0000-0000-000000000255'::uuid, v_org);
      v_p_usr := 'FEIL - ble sluppet inn';
    exception
      when insufficient_privilege then v_p_usr := 'OK (nektet)';
      when others then v_p_usr := 'FEIL - annen feil: ' || sqlerrm;
    end;

    -- Prosjekt uten bedrift.
    begin
      insert into public.romtegner_projects (name, description, data, user_id, org_id)
      values ('TEST 255 - skal ikke finnes', '', '{}'::jsonb, v_user, null);
      v_p_nul := 'FEIL - ble sluppet inn';
    exception
      when insufficient_privilege then v_p_nul := 'OK (nektet)';
      when others then v_p_nul := 'FEIL - annen feil: ' || sqlerrm;
    end;

    -- Fil i egen bedrifts mappe.
    begin
      insert into storage.objects (bucket_id, name)
      values ('documentation', v_org::text || '/test-255/test.txt');
      v_s_own := 'OK (sluppet inn)';
    exception when others then
      v_s_own := 'KUNNE IKKE PROVES FRA SQL: ' || sqlerrm;
    end;

    -- De to neste sier bare noe hvis den forste gikk (ellers kan "nektet" bety
    -- at rollen ikke faar skrive i storage.objects fra SQL i det hele tatt).
    if v_s_own like 'OK%' then
      begin
        insert into storage.objects (bucket_id, name)
        values ('documentation', v_other::text || '/test-255/test.txt');
        v_s_oth := 'FEIL - ble sluppet inn';
      exception
        when insufficient_privilege then v_s_oth := 'OK (nektet)';
        when others then v_s_oth := 'FEIL - annen feil: ' || sqlerrm;
      end;

      begin
        insert into storage.objects (bucket_id, name)
        values ('documentation', 'ukjent/test-255/test.txt');
        v_s_ukj := 'FEIL - ble sluppet inn';
      exception
        when insufficient_privilege then v_s_ukj := 'OK (nektet)';
        when others then v_s_ukj := 'FEIL - annen feil: ' || sqlerrm;
      end;
    end if;

    -- Med vilje: ruller tilbake alt i denne blokka.
    raise exception using errcode = 'T0255', message = '255: test ferdig, ruller tilbake';
  exception
    when sqlstate 'T0255' then null;
    when others then v_uventet := sqlerrm;
  end;

  insert into _resultat_255 (del, navn, verdi) values
    ('TEST', 'prosjekt i egen bedrift, som seg selv',        v_p_own),
    ('TEST', 'prosjekt i en annen bedrift',                  v_p_oth),
    ('TEST', 'prosjekt i egen bedrift, annens user_id',      v_p_usr),
    ('TEST', 'prosjekt uten bedrift',                        v_p_nul),
    ('TEST', 'fil i documentation/<egen bedrift>/',          v_s_own),
    ('TEST', 'fil i documentation/<annen bedrift>/',         v_s_oth),
    ('TEST', 'fil i documentation/ukjent/',                  v_s_ukj);

  if v_uventet is not null then
    insert into _resultat_255 (del, navn, verdi) values
      ('TEST', 'uventet feil i testen (alt er rullet tilbake)', v_uventet);
  end if;
end $$;

-- Skal alltid vaere 0: ingenting fra testen ligger igjen.
insert into _resultat_255 (del, navn, verdi)
select 'TEST', 'testrader som ligger igjen (skal vaere 0)',
       ( (select count(*) from public.romtegner_projects where name = 'TEST 255 - skal ikke finnes')
       + (select count(*) from storage.objects
           where bucket_id = 'documentation' and name like '%/test-255/test.txt') )::text;


-- --- 6. RESULTAT (det du ser etter Run) --------------------------------------
-- Forventet:
--   ETTER  public.romtegner_projects / INSERT / Medlem oppretter prosjekt i egen bedrift
--   ETTER  storage.objects / INSERT / documentation skriv egen bedrift
--   ETTER  storage.objects / UPDATE / documentation oppdater egen bedrift
--   ingen rad med ADVARSEL
--   alle TEST-rader begynner med OK (siste rad: 0)
--   "KUNNE IKKE PROVES FRA SQL" paa fil-radene er ikke en feil i reglene: prov da
--   fra appen (nytt foto) i stedet.
select del, navn, verdi from _resultat_255 order by nr;
