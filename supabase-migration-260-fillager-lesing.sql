-- ============================================================================
-- 260 - FILLAGERET "documentation": bare de som skal, kan lese
-- ============================================================================
-- Lop 257 (oppfolging av lop 246, sporsmaal 53). Kjores for haand i Supabase SQL
-- Editor, ETTER supabase-migration-255-stram-inn.sql. Lim inn HELE fila og trykk Run.
-- Kan kjores flere ganger uten skade. Sletter ingen rader og ingen filer.
-- Endrer EN regel (policy): lesing i bucket "documentation".
--
-- HVORFOR
--   supabase-migration-documentation.sql la inn:
--     "Authenticated read documentation"  for select
--        using (bucket_id = 'documentation' and auth.uid() is not null)
--   -> enhver innlogget bruker kan liste og laste ned en annen bedrifts bilder,
--      signaturer og garantibevis-PDF, bare bedriftens id er kjent.
--   Kenneth valgte 03.12.2026: lukk det (for forste eksterne bedrift).
--
-- ETTER DENNE FILA kan disse lese (liste, lage lenke, laste ned):
--   1) medlemmer av bedriften stien tilhorer:        <egen bedrifts id>/...
--   2) den som ser garantibeviset i tabellen:        <bedrift>/<bevis-id>/...
--      Sporringen gaar gjennom reglene (RLS) paa warranty_certificates, saa dette
--      er NOYAKTIG samme regel som Garantiportalen bruker: bedriften selv,
--      leverandoren naar beviset har deres produkter (supplier_id), superadmin.
--      Leverandoren faar altsaa bare bevis-mappene, ikke hele bedriftens mappe.
--   3) den som har tilgang til saken:                claims/<sak-id>/...
--      (gjennom reglene paa claims: bedriften som meldte, leverandoren, superadmin)
--   4) superadmin: alt.
--   Alle andre: ingenting.
--
-- URORT: skriving (255). Bucket "branding". Alle tabeller. Ingen klientkode er endret:
--   app  - "Aapne PDF" (list + createSignedUrl i <org>/<bevis>/), bilder (createSignedUrl)
--   web  - Garantiportalen: bilder og "Aapne PDF" (createSignedUrl)
--   Alle leser stier som regelen over slipper inn for den som skal ha dem.
--
-- VIKTIG OM BUCKETEN: regelen hjelper bare naar bucketen er PRIVAT (public = false,
--   slik supabase-migration-documentation.sql lager den). Er den gjort offentlig i
--   Supabase, kan filene hentes uten innlogging uansett regel. Fila sjekker det og
--   skriver en rad med ADVARSEL. Den endrer ikke bucketen.
--
-- RESULTATET du ser etter kjoring er en tabell med tre deler:
--   FOR    - reglene i fillageret slik de var for fila ble kjort
--   ETTER  - reglene slik de er naa (+ ADVARSEL hvis noe annet fortsatt aapner lesing)
--   TEST   - en bruker i bedrift A proves mot en fil i bedrift B, og en leverandor
--            mot et bevis med sine produkter. Alt skal vaere OK.
--            Testen legger inn filrader i en blokk som ALLTID rulles tilbake.
--
-- ----------------------------------------------------------------------------
-- KONTROLLSPORRINGER (kan kjores alene, naar som helst - bare lesing)
-- ----------------------------------------------------------------------------
--   -- Reglene i fillageret (kjor for og etter):
--   select policyname, cmd, roles, qual, with_check
--     from pg_policies where schemaname = 'storage' and tablename = 'objects'
--     order by cmd, policyname;
--
--   -- Er bucketen privat? (skal gi public = false)
--   select id, public from storage.buckets where id = 'documentation';
--
--   -- Filer som ingen vanlig bruker kan lese etter 260 (forste ledd er verken en
--   -- bedrift eller "claims"). Skal vaere 0, ellers: send radene.
--   select split_part(name, '/', 1) as forste_ledd, count(*)
--     from storage.objects o
--    where bucket_id = 'documentation'
--      and split_part(name, '/', 1) <> 'claims'
--      and not exists (select 1 from public.organizations g
--                       where g.id::text = split_part(o.name, '/', 1))
--    group by 1;
--
-- ----------------------------------------------------------------------------
-- TILBAKERULLING (setter den gamle, aapne leseregelen tilbake - fjern "--" og kjor)
-- ----------------------------------------------------------------------------
--   drop policy if exists "documentation les med tilgang" on storage.objects;
--   drop policy if exists "Authenticated read documentation" on storage.objects;
--   create policy "Authenticated read documentation" on storage.objects for select
--     using (bucket_id = 'documentation' and auth.uid() is not null);
--
--   (public.user_org_ids() blir staaende - den brukes av 255 og andre regler.)
-- ============================================================================


-- --- 0. RESULTATTABELL + "FOR"-BILDET ----------------------------------------
drop table if exists pg_temp._resultat_260;
create temp table _resultat_260 (
  nr      serial primary key,
  del     text,
  navn    text,
  verdi   text
);

insert into _resultat_260 (del, navn, verdi)
select 'FOR',
       schemaname || '.' || tablename || ' / ' || cmd || ' / ' || policyname,
       'USING: ' || coalesce(qual, '-') || '   CHECK: ' || coalesce(with_check, '-')
from pg_policies
where schemaname = 'storage' and tablename = 'objects'
order by cmd, policyname;


-- --- 1. MEDLEMSKAP: gjenbruker public.user_org_ids() -------------------------
-- Samme funksjon som i 255 og supabase-migration-org-member-visibility.sql, ordrett.
-- Staar her ogsaa, slik at fila virker selv om 255 ikke er kjort.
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


-- --- 2. LESEREGELEN -----------------------------------------------------------
-- Stiene (maalt i koden 03.12.2026, samme som i 255):
--   app  (writeRepo.ts storagePathFor):  <org_id>/<bevis-id>/<fil>
--   web  (_docGenerate):                 <org_id>/<bevis-id>/photo-..., signature.png, garantibevis-...pdf
--   web  (Meld feil):                    claims/<sak-id>/photo-maaling.jpg
-- Leddene i stien sammenlignes som TEKST (ingen uuid-cast som kan feile).
-- Sporringene mot warranty_certificates og claims gaar gjennom RLS paa de tabellene
-- (regelen kjorer som brukeren), saa "hvem ser beviset / saken" er samme regel som
-- i resten av appen. Grenene tas bare med hvis tabellene finnes.
do $$
declare
  v_cond text;
begin
  v_cond :=
    'bucket_id = ''documentation'' and ('
    || ' coalesce((auth.jwt() -> ''app_metadata'' ->> ''is_superadmin'') = ''true'', false)'
    || ' or split_part(objects.name, ''/'', 1) in'
    || '    (select t.org_id::text from public.user_org_ids() as t(org_id))';

  if to_regclass('public.warranty_certificates') is not null then
    v_cond := v_cond
      || ' or exists (select 1 from public.warranty_certificates w'
      || '             where w.id::text = split_part(objects.name, ''/'', 2)'
      || '               and w.org_id::text = split_part(objects.name, ''/'', 1))';
  else
    raise notice '260: public.warranty_certificates finnes ikke - bevis-grenen (leverandor) er ikke lagt inn.';
  end if;

  if to_regclass('public.claims') is not null then
    v_cond := v_cond
      || ' or (split_part(objects.name, ''/'', 1) = ''claims'''
      || '     and exists (select 1 from public.claims c'
      || '                 where c.id::text = split_part(objects.name, ''/'', 2)))';
  else
    raise notice '260: public.claims finnes ikke - claims-grenen er ikke lagt inn.';
  end if;

  v_cond := v_cond || ' )';

  -- Den gamle, aapne regelen bort:
  execute 'drop policy if exists "Authenticated read documentation" on storage.objects';
  -- Den nye (drop forst, saa fila kan kjores igjen):
  execute 'drop policy if exists "documentation les med tilgang" on storage.objects';

  execute 'create policy "documentation les med tilgang" on storage.objects'
       || ' for select to authenticated using (' || v_cond || ')';
end $$;


-- --- 3. "ETTER"-BILDET + ADVARSLER -------------------------------------------
insert into _resultat_260 (del, navn, verdi)
select 'ETTER',
       schemaname || '.' || tablename || ' / ' || cmd || ' / ' || policyname,
       'USING: ' || coalesce(qual, '-') || '   CHECK: ' || coalesce(with_check, '-')
from pg_policies
where schemaname = 'storage' and tablename = 'objects'
order by cmd, policyname;

-- En annen lese-regel som nevner documentation, eller som ikke nevner noen bucket.
insert into _resultat_260 (del, navn, verdi)
select 'ADVARSEL',
       'storage.objects / ' || cmd || ' / ' || policyname,
       'Ukjent regel som kanskje slipper inn lesing i documentation. Se paa den: USING: '
         || coalesce(qual, '-')
from pg_policies
where schemaname = 'storage' and tablename = 'objects'
  and cmd in ('SELECT', 'ALL')
  and permissive = 'PERMISSIVE'
  and policyname <> 'documentation les med tilgang'
  and (   coalesce(qual, '') like '%documentation%'
       or coalesce(qual, '') not like '%bucket_id%');

-- Offentlig bucket: da gjelder ikke lesereglene for offentlige lenker.
insert into _resultat_260 (del, navn, verdi)
select 'ADVARSEL', 'storage.buckets / documentation',
       'Bucketen er OFFENTLIG (public = true). Filene kan hentes uten innlogging uansett regel. Si fra for noe endres.'
from storage.buckets where id = 'documentation' and public is true;

insert into _resultat_260 (del, navn, verdi)
select 'ADVARSEL', 'storage.buckets / documentation', 'Bucketen finnes ikke.'
where not exists (select 1 from storage.buckets where id = 'documentation');

-- Filer utenfor <bedrift>/... og claims/... : ingen vanlig bruker kan lese dem naa.
-- Bare til opplysning (appen bruker "ukjent/" hvis et bevis mangler bedrift).
insert into _resultat_260 (del, navn, verdi)
select 'OPPLYSNING', 'filer utenfor en bedrifts mappe: ' || split_part(o.name, '/', 1),
       count(*)::text || ' fil(er). Bare superadmin kan lese dem etter 260.'
from storage.objects o
where o.bucket_id = 'documentation'
  and split_part(o.name, '/', 1) <> 'claims'
  and not exists (select 1 from public.organizations g
                   where g.id::text = split_part(o.name, '/', 1))
group by split_part(o.name, '/', 1);


-- --- 4. TEST -----------------------------------------------------------------
-- Del 1: en ekte bruker som er medlem av bedrift A og ikke av bedrift B.
--   fil i <A>/test-260/...            -> skal SES
--   fil i <B>/test-260/...            -> skal IKKE ses
--   fil i claims/test-260/...         -> skal IKKE ses (ingen slik sak)
--   fil i ukjent/test-260/...         -> skal IKKE ses
-- Del 2: et ekte garantibevis med leverandor (supplier_id), og en ekte bruker i
--   leverandorens bedrift som IKKE er medlem av bedriften som eier beviset.
--   fil i <bevisets bedrift>/<bevis-id>/...   -> skal SES (bevis med deres produkter)
--   fil i <bevisets bedrift>/test-260/...     -> skal IKKE ses (ikke et bevis)
-- Filradene legges inn som den som kjorer fila, deretter later blokka som brukeren
-- er innlogget (rollen authenticated + JWT-krav) og teller hva brukeren ser.
-- Alt ligger i en indre blokk som avsluttes med en feil med vilje. Da ruller
-- Postgres tilbake alt blokka gjorde (filradene og rollebyttet). Bare svarene
-- (variablene) overlever, og skrives til resultattabellen.
do $$
declare
  v_user   uuid;   -- medlem av A, ikke av B
  v_org    uuid;   -- A
  v_other  uuid;   -- B
  v_cert   uuid;   -- bevis med leverandor
  v_corg   uuid;   -- bedriften som eier beviset
  v_sup    uuid;   -- bruker i leverandorens bedrift
  v_n      bigint;
  v_lagt   text := 'ikke provd';
  v_a_own  text := 'ikke provd';
  v_a_oth  text := 'ikke provd';
  v_a_clm  text := 'ikke provd';
  v_a_ukj  text := 'ikke provd';
  v_l_cert text := 'ikke provd';
  v_l_org  text := 'ikke provd';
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

  if to_regclass('public.warranty_certificates') is not null then
    execute $q$
      select w.id, w.org_id, om.user_id
      from public.warranty_certificates w
      join public.suppliers s on s.id = w.supplier_id
      join public.organizations so on so.supplier_name = s.name and so.org_type = 'supplier'
      join public.organization_members om on om.org_id = so.id
      where w.org_id is not null
        and exists (select 1 from auth.users u where u.id = om.user_id)
        and not exists (select 1 from public.organization_members x
                        where x.user_id = om.user_id and x.org_id = w.org_id)
      limit 1
    $q$ into v_cert, v_corg, v_sup;
  end if;

  if v_user is null then
    insert into _resultat_260 (del, navn, verdi) values
      ('TEST', 'bedrift A mot bedrift B: ikke kjort',
       'Fant ingen bruker som er medlem av en bedrift og ikke av en annen (trenger minst to bedrifter).');
  end if;
  if v_cert is null then
    insert into _resultat_260 (del, navn, verdi) values
      ('TEST', 'leverandor mot bevis: ikke kjort',
       'Fant ikke et garantibevis med leverandor og en bruker i leverandorens bedrift som ikke ogsaa er medlem hos installatoren. Prov fra Garantiportalen i stedet.');
  end if;
  if v_user is null and v_cert is null then
    return;
  end if;

  begin
    -- Legg inn filradene (som den som kjorer fila - ikke som brukeren).
    begin
      if v_user is not null then
        insert into storage.objects (bucket_id, name) values
          ('documentation', v_org::text   || '/test-260/test.txt'),
          ('documentation', v_other::text || '/test-260/test.txt'),
          ('documentation', 'claims/test-260/test.txt'),
          ('documentation', 'ukjent/test-260/test.txt');
      end if;
      if v_cert is not null then
        insert into storage.objects (bucket_id, name) values
          ('documentation', v_corg::text || '/' || v_cert::text || '/test-260.txt'),
          ('documentation', v_corg::text || '/test-260/lev.txt');
      end if;
      v_lagt := 'OK';
    exception when others then
      v_lagt := 'KUNNE IKKE PROVES FRA SQL (fikk ikke lagt inn testfiler): ' || sqlerrm;
    end;

    if v_lagt = 'OK' then
      -- Del 1: bruker i bedrift A.
      if v_user is not null then
        perform set_config('request.jwt.claims',
                           json_build_object('sub', v_user::text, 'role', 'authenticated')::text, true);
        perform set_config('request.jwt.claim.sub', v_user::text, true);
        set local role authenticated;

        begin
          select count(*) into v_n from storage.objects
           where bucket_id = 'documentation' and name = v_org::text || '/test-260/test.txt';
          if v_n = 1 then v_a_own := 'OK (ser fila)';
          else v_a_own := 'FEIL - ser ikke fila i egen bedrift'; end if;
        exception when others then
          v_a_own := 'KUNNE IKKE PROVES FRA SQL: ' || sqlerrm;
        end;

        -- De neste sier bare noe hvis den forste gikk (ellers kan "ser ikke" bety
        -- at rollen ikke faar lese storage.objects fra SQL i det hele tatt).
        if v_a_own like 'OK%' then
          select count(*) into v_n from storage.objects
           where bucket_id = 'documentation' and name = v_other::text || '/test-260/test.txt';
          v_a_oth := case when v_n = 0 then 'OK (ser den ikke)' else 'FEIL - ser fila i en annen bedrift' end;

          select count(*) into v_n from storage.objects
           where bucket_id = 'documentation' and name = 'claims/test-260/test.txt';
          v_a_clm := case when v_n = 0 then 'OK (ser den ikke)' else 'FEIL - ser fil i en sak som ikke finnes' end;

          select count(*) into v_n from storage.objects
           where bucket_id = 'documentation' and name = 'ukjent/test-260/test.txt';
          v_a_ukj := case when v_n = 0 then 'OK (ser den ikke)' else 'FEIL - ser fil utenfor bedriftene' end;
        end if;
      end if;

      -- Del 2: bruker i leverandorens bedrift.
      if v_cert is not null then
        perform set_config('request.jwt.claims',
                           json_build_object('sub', v_sup::text, 'role', 'authenticated')::text, true);
        perform set_config('request.jwt.claim.sub', v_sup::text, true);
        set local role authenticated;

        begin
          select count(*) into v_n from storage.objects
           where bucket_id = 'documentation'
             and name = v_corg::text || '/' || v_cert::text || '/test-260.txt';
          if v_n = 1 then v_l_cert := 'OK (ser fila)';
          else v_l_cert := 'FEIL - leverandoren ser ikke fila paa beviset'; end if;
        exception when others then
          v_l_cert := 'KUNNE IKKE PROVES FRA SQL: ' || sqlerrm;
        end;

        if v_l_cert like 'OK%' then
          select count(*) into v_n from storage.objects
           where bucket_id = 'documentation' and name = v_corg::text || '/test-260/lev.txt';
          v_l_org := case when v_n = 0 then 'OK (ser den ikke)'
                          else 'FEIL - leverandoren ser en fil som ikke horer til et bevis' end;
        end if;
      end if;
    end if;

    -- Med vilje: ruller tilbake alt i denne blokka.
    raise exception using errcode = 'T0260', message = '260: test ferdig, ruller tilbake';
  exception
    when sqlstate 'T0260' then null;
    when others then v_uventet := sqlerrm;
  end;

  if v_lagt <> 'OK' then
    insert into _resultat_260 (del, navn, verdi) values ('TEST', 'testfiler lagt inn', v_lagt);
  end if;

  if v_user is not null then
    insert into _resultat_260 (del, navn, verdi) values
      ('TEST', 'bruker i A leser fil i documentation/<A>/',            v_a_own),
      ('TEST', 'bruker i A leser fil i documentation/<B>/',            v_a_oth),
      ('TEST', 'bruker i A leser fil i documentation/claims/<ukjent>/', v_a_clm),
      ('TEST', 'bruker i A leser fil i documentation/ukjent/',         v_a_ukj);
  end if;
  if v_cert is not null then
    insert into _resultat_260 (del, navn, verdi) values
      ('TEST', 'leverandor leser fil paa bevis med sine produkter',     v_l_cert),
      ('TEST', 'leverandor leser annen fil i installatorens mappe',     v_l_org);
  end if;

  if v_uventet is not null then
    insert into _resultat_260 (del, navn, verdi) values
      ('TEST', 'uventet feil i testen (alt er rullet tilbake)', v_uventet);
  end if;
end $$;

-- Skal alltid vaere 0: ingenting fra testen ligger igjen.
insert into _resultat_260 (del, navn, verdi)
select 'TEST', 'testrader som ligger igjen (skal vaere 0)',
       (select count(*) from storage.objects
         where bucket_id = 'documentation'
           and (name like '%/test-260/%' or name like '%/test-260.txt'))::text;


-- --- 5. RESULTAT (det du ser etter Run) --------------------------------------
-- Forventet:
--   FOR    storage.objects / SELECT / Authenticated read documentation   (forste gang)
--   ETTER  storage.objects / SELECT / documentation les med tilgang
--          og INGEN rad "ETTER ... Authenticated read documentation"
--   ingen rad med ADVARSEL
--   alle TEST-rader begynner med OK (siste rad: 0)
--   "KUNNE IKKE PROVES FRA SQL", "ikke provd" og "ikke kjort" er ikke feil i regelen:
--   prov da fra web og app i stedet (TIL-KENNETH.md steg 3).
select del, navn, verdi from _resultat_260 order by nr;
