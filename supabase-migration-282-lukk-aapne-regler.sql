-- ============================================================================
-- 282 - LUKK AAPNE REGLER: produktene og den gamle tabellen "projects"
-- ============================================================================
-- Kjores for haand i Supabase SQL Editor. Lim inn HELE fila og trykk Run.
-- Kan kjores flere ganger uten skade. Kan kjores FOR ELLER ETTER 255 og 260.
-- Sletter ingen rader og ingen tabeller. Endrer bare regler (policyer).
--
-- HVORFOR (pg_policies i produksjon, 11.12.2026 10:25)
--   heating_products:  "Service insert/update/delete products" gjelder {public} med "true"
--                      -> hvem som helst paa nettet, ogsaa uten innlogging, kan legge til,
--                         endre og slette produkter. Anon-nokkelen staar i index.html.
--   projects:          "Public access" for {public} med "true" -> aapen for alle (0 rader).
--
-- ETTER DENNE FILA
--   1) heating_products - skrive:
--        superadmin: alt ("Superadmin full tilgang produkter", som for).
--        eier/admin i en LEVERANDOR-bedrift: legge til og endre produkter der "supplier"
--          er deres egen leverandor. Ikke slette. (Web: Administrer -> Produktimport.)
--        servernokkelen (service_role): alt. Den gaar forbi reglene og trenger ingen.
--        alle andre: ingenting.
--      heating_products - LESE: ikke endret.
--   2) projects: RLS paa, ingen regler. Ingen kommer til, heller ikke superadmin fra
--      appen. (SQL Editor og servernokkelen kommer til.) Tabellen og radene staar.
--
-- URORT: *_anon_read paa heating_products, product_categories og suppliers (kundesidene),
--        "Produkttilgang via leverandor-grant", "weather_by_postcode read", alle andre tabeller.
--
-- RESULTATET etter kjoring er en tabell. Forste rad (OPPSUMMERING) sier om alt er i orden.
--   TEST       - skal begynne med OK
--   ADVARSEL   - en regel som fortsatt er for aapen (paa en hvilken som helst tabell)
--   OPPLYSNING - bare til orientering
--   FOR/ETTER  - reglene slik de var, og slik de er naa
--   TILBAKE    - de gamle reglene som ferdige kommandoer. TA VARE PAA resultatet fra
--                FORSTE kjoring: de tre projects_*_company-reglene finnes ikke noe annet sted.
--
-- ----------------------------------------------------------------------------
-- TILBAKERULLING (setter de gamle, AAPNE reglene tilbake - fjern "--" og kjor)
-- ----------------------------------------------------------------------------
--   drop policy if exists "Leverandor legger til egne produkter" on public.heating_products;
--   drop policy if exists "Leverandor endrer egne produkter" on public.heating_products;
--   create policy "Service insert products" on public.heating_products
--     for insert to public with check (true);
--   create policy "Service update products" on public.heating_products
--     for update to public using (true);
--   create policy "Service delete products" on public.heating_products
--     for delete to public using (true);
--   create policy "Public access" on public.projects
--     for all to public using (true) with check (true);
--   -- projects_insert_company / _select_company / _update_company: definisjonen var ikke
--   -- kjent da fila ble skrevet. Kopier TILBAKE-radene fra resultatet av forste kjoring.
-- ============================================================================


-- --- 0. RESULTATTABELL + "FOR"-BILDET ----------------------------------------
drop table if exists pg_temp._resultat_282;
create temp table _resultat_282 (
  nr      serial primary key,
  del     text,
  navn    text,
  verdi   text
);

drop table if exists pg_temp._hvem_282;
create temp table _hvem_282 (nokkel text primary key, verdi text);

insert into _resultat_282 (del, navn, verdi)
select 'FOR',
       tablename || ' / ' || cmd || ' / ' || policyname,
       'GJELDER: ' || array_to_string(roles, ', ')
         || '   USING: ' || coalesce(qual, '-') || '   CHECK: ' || coalesce(with_check, '-')
from pg_policies
where schemaname = 'public' and tablename in ('heating_products', 'projects')
order by tablename, cmd, policyname;

insert into _resultat_282 (del, navn, verdi)
select 'FOR', c.relname || ' / RLS',
       case when c.relrowsecurity then 'paa' else 'AV (reglene gjelder ikke!)' end
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in ('heating_products', 'projects')
order by c.relname;

-- Reglene som fjernes, som ferdige kommandoer.
insert into _resultat_282 (del, navn, verdi)
select 'TILBAKE', tablename || ' / ' || policyname,
       format('create policy %I on %I.%I as %s for %s to %s', policyname, schemaname, tablename,
              permissive, cmd, array_to_string(roles, ', '))
         || coalesce(' using (' || qual || ')', '')
         || coalesce(' with check (' || with_check || ')', '') || ';'
from pg_policies
where schemaname = 'public'
  and (   (tablename = 'heating_products' and policyname in ('Service insert products',
              'Service update products', 'Service delete products'))
       or (tablename = 'projects' and policyname in ('Public access', 'projects_insert_company',
              'projects_select_company', 'projects_update_company')))
order by tablename, policyname;


-- --- 1. PROVEREDSKAP ---------------------------------------------------------
-- Later som noen er innlogget (rolle + JWT-krav), kjorer EN ting og ruller ALLTID tilbake:
-- blokka avsluttes med en feil med vilje. Bare svaret kommer ut.
--   p_tell = true:  p_sql gir ett tall (select count(*) ...)
--   p_saa:          kjores forst, som den som kjorer fila (legger inn en rad aa prove paa)
create or replace function pg_temp._prov_282(
  p_rolle text, p_krav text, p_sql text, p_tell boolean default false, p_saa text default null)
returns text
language plpgsql
as $f$
declare
  v_n    bigint;
  v_svar text;
begin
  begin
    if p_saa is not null then
      begin
        execute p_saa;
      exception when others then
        return 'ikke provd: ' || sqlerrm;
      end;
    end if;
    perform set_config('request.jwt.claims', p_krav, true);
    perform set_config('request.jwt.claim.sub', coalesce(p_krav::jsonb ->> 'sub', ''), true);
    execute format('set local role %I', p_rolle);
    if p_tell then
      execute p_sql into v_n;
    else
      execute p_sql;
      get diagnostics v_n = row_count;
    end if;
    raise exception using errcode = 'T0282', message = coalesce(v_n, 0)::text;
  exception
    when sqlstate 'T0282' then v_svar := 'rader ' || sqlerrm;
    when insufficient_privilege then v_svar := 'nektet';
    when others then v_svar := 'feil: ' || sqlerrm;
  end;
  return v_svar;
end
$f$;

-- Skriver en TEST-rad. p_vent: 'nektes' eller 'gaar'.
create or replace function pg_temp._dom_282(p_navn text, p_vent text, p_svar text)
returns void
language sql
as $f$
  insert into _resultat_282 (del, navn, verdi)
  values ('TEST', p_navn,
    case
      when p_svar like 'ikke provd%' then 'KUNNE IKKE PROVES: ' || p_svar
      when p_vent = 'nektes' and p_svar in ('nektet', 'rader 0') then 'OK (nektet)'
      when p_vent = 'nektes' then 'FEIL - skulle vaert nektet: ' || p_svar
      when p_svar like 'rader %' and p_svar <> 'rader 0' then 'OK (gikk)'
      when p_svar like 'feil: %' then 'KUNNE IKKE PROVES (en annen feil enn tilgang): ' || p_svar
      else 'FEIL - skulle gaatt: ' || p_svar
    end)
$f$;


-- --- 2. HVEM VI PROVER SOM, OG HVA DE SER FOR ENDRINGEN ----------------------
do $$
declare
  v_kunde uuid;   -- vanlig bruker, helst kunde med leverandor-grant (ser produkter)
  v_lev   uuid;   -- eier/admin i en leverandor-bedrift
  v_navn  text;   -- leverandorens navn (organizations.supplier_name)
  v_grant boolean;
begin
  select u.id,
         exists (select 1 from public.organization_members om
                 join public.organization_supplier_access a on a.org_id = om.org_id and a.enabled
                 where om.user_id = u.id)
    into v_kunde, v_grant
  from auth.users u
  where coalesce(u.raw_app_meta_data ->> 'is_superadmin', '') <> 'true'
    and not exists (select 1 from public.organization_members om
                    join public.organizations o on o.id = om.org_id
                    where om.user_id = u.id and o.org_type = 'supplier')
  order by 2 desc
  limit 1;

  select om.user_id, o.supplier_name
    into v_lev, v_navn
  from public.organization_members om
  join public.organizations o on o.id = om.org_id
  where o.org_type = 'supplier' and o.supplier_name is not null
    and om.role in ('owner', 'admin')
  order by exists (select 1 from public.heating_products h where h.supplier = o.supplier_name) desc
  limit 1;

  insert into _hvem_282 values
    ('kunde', v_kunde::text), ('kunde_grant', v_grant::text),
    ('lev', v_lev::text), ('lev_navn', v_navn);

  insert into _hvem_282 values
    ('anon_for', pg_temp._prov_282('anon', '{"role":"anon"}',
       'select count(*) from public.heating_products', true));
  if v_kunde is not null then
    insert into _hvem_282 values
      ('kunde_for', pg_temp._prov_282('authenticated',
         json_build_object('sub', v_kunde, 'role', 'authenticated')::text,
         'select count(*) from public.heating_products', true));
  end if;
  if v_lev is not null then
    insert into _hvem_282 values
      ('lev_for', pg_temp._prov_282('authenticated',
         json_build_object('sub', v_lev, 'role', 'authenticated')::text,
         'select count(*) from public.heating_products', true));
  end if;
end $$;


-- --- 3. PRODUKTENE -----------------------------------------------------------
alter table public.heating_products enable row level security;

-- De tre aapne reglene bort. service_role gaar forbi RLS og trenger ingen regel.
drop policy if exists "Service insert products" on public.heating_products;
drop policy if exists "Service update products" on public.heating_products;
drop policy if exists "Service delete products" on public.heating_products;

-- Superadmin-regelen (supabase-migration-auth.sql) maa finnes, ellers kan ingen i appen
-- skrive produkter. Lages bare hvis den mangler - en som finnes, rores ikke.
do $$
begin
  if not exists (select 1 from pg_policies
                 where schemaname = 'public' and tablename = 'heating_products'
                   and policyname = 'Superadmin full tilgang produkter') then
    create policy "Superadmin full tilgang produkter" on public.heating_products
      for all using (is_superadmin());
    insert into _resultat_282 (del, navn, verdi) values
      ('OPPLYSNING', 'heating_products', 'Regelen "Superadmin full tilgang produkter" manglet og er lagt inn.');
  end if;
end $$;

-- Leverandoren: bare eier/admin (samme som menyen i web), bare egne produkter.
-- Koblingen er den samme som i supabase-migration-org-supplier-access.sql:
-- organizations.supplier_name = heating_products.supplier. Er supplier_id satt, maa den
-- peke paa samme leverandor (ellers kunne et produkt vises som en annens).
-- Ingen DELETE-regel: web sletter aldri produkter.
drop policy if exists "Leverandor legger til egne produkter" on public.heating_products;
create policy "Leverandor legger til egne produkter" on public.heating_products
  for insert to authenticated
  with check (
    exists (
      select 1 from public.organization_members om
      join public.organizations o on o.id = om.org_id
      where om.user_id = auth.uid()
        and om.role in ('owner', 'admin')
        and o.org_type = 'supplier'
        and o.supplier_name = heating_products.supplier
    )
    and (
      heating_products.supplier_id is null
      or exists (select 1 from public.suppliers s
                 where s.id = heating_products.supplier_id
                   and s.name = heating_products.supplier)
    )
  );

drop policy if exists "Leverandor endrer egne produkter" on public.heating_products;
create policy "Leverandor endrer egne produkter" on public.heating_products
  for update to authenticated
  using (
    exists (
      select 1 from public.organization_members om
      join public.organizations o on o.id = om.org_id
      where om.user_id = auth.uid()
        and om.role in ('owner', 'admin')
        and o.org_type = 'supplier'
        and o.supplier_name = heating_products.supplier
    )
  )
  with check (
    exists (
      select 1 from public.organization_members om
      join public.organizations o on o.id = om.org_id
      where om.user_id = auth.uid()
        and om.role in ('owner', 'admin')
        and o.org_type = 'supplier'
        and o.supplier_name = heating_products.supplier
    )
    and (
      heating_products.supplier_id is null
      or exists (select 1 from public.suppliers s
                 where s.id = heating_products.supplier_id
                   and s.name = heating_products.supplier)
    )
  );


-- --- 4. DEN GAMLE TABELLEN "projects" ----------------------------------------
-- Ikke brukt av web, admin, Edge Functions, skript eller montorappen (docs/282/RAPPORT.md).
-- RLS paa + ingen regler = ingen kommer til. Tabellen slettes ikke.
alter table if exists public.projects enable row level security;
drop policy if exists "Public access" on public.projects;
drop policy if exists "projects_insert_company" on public.projects;
drop policy if exists "projects_select_company" on public.projects;
drop policy if exists "projects_update_company" on public.projects;


-- --- 5. "ETTER"-BILDET, OPPLYSNINGER OG ADVARSLER ----------------------------
insert into _resultat_282 (del, navn, verdi)
select 'ETTER',
       tablename || ' / ' || cmd || ' / ' || policyname,
       'GJELDER: ' || array_to_string(roles, ', ')
         || '   USING: ' || coalesce(qual, '-') || '   CHECK: ' || coalesce(with_check, '-')
from pg_policies
where schemaname = 'public' and tablename in ('heating_products', 'projects')
order by tablename, cmd, policyname;

insert into _resultat_282 (del, navn, verdi)
select 'ETTER', c.relname || ' / RLS',
       case when c.relrowsecurity then 'paa' else 'AV (reglene gjelder ikke!)' end
         || case when c.relname = 'projects' then
              ', ' || (select count(*) from pg_policies p
                        where p.schemaname = 'public' and p.tablename = 'projects')::text
                   || ' regler (skal vaere 0)'
            else '' end
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in ('heating_products', 'projects')
order by c.relname;

-- Er "projects" tom, og er det noe i databasen som peker paa den?
do $$
declare v_n bigint;
begin
  if to_regclass('public.projects') is null then
    insert into _resultat_282 (del, navn, verdi) values ('OPPLYSNING', 'projects', 'Tabellen finnes ikke.');
    return;
  end if;
  execute 'select count(*) from public.projects' into v_n;
  insert into _resultat_282 (del, navn, verdi) values
    (case when v_n = 0 then 'OPPLYSNING' else 'ADVARSEL' end, 'projects / rader',
     v_n::text || case when v_n = 0 then ' (tom, som ventet)'
                       else ' - tabellen var ventet tom. Noen bruker den kanskje. Ingen kommer til den naa.' end);
end $$;

insert into _resultat_282 (del, navn, verdi)
select 'OPPLYSNING', 'projects / brukes kanskje av ' || x.slag, x.navn
from (
  select 'fremmednokkel' as slag, k.conrelid::regclass::text || ' (' || k.conname || ')' as navn
    from pg_constraint k
   where k.contype = 'f' and k.confrelid = to_regclass('public.projects')
  union all
  select 'funksjon', p.oid::regprocedure::text
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prosrc ~* '(from|join|into|update)\s+(public\.)?projects\M'
  union all
  select 'view', v.schemaname || '.' || v.viewname
    from pg_views v
   where v.schemaname = 'public' and v.definition ~* '(from|join)\s+\(*(public\.)?projects\M'
) x;

-- Skriveregler med "true", "auth.uid() IS NOT NULL" e.l. paa en hvilken som helst tabell.
insert into _resultat_282 (del, navn, verdi)
select 'ADVARSEL',
       schemaname || '.' || tablename || ' / ' || cmd || ' / ' || policyname,
       case when q = 'true' or c = 'true' then 'AAPEN SKRIVING. '
            else 'SLIPPER KANSKJE INN ALLE INNLOGGEDE. ' end
         || case when (schemaname = 'public' and tablename = 'romtegner_projects' and cmd = 'INSERT')
                   or (schemaname = 'storage' and coalesce(qual, '') || coalesce(with_check, '') like '%documentation%')
                 then '(Lukkes av supabase-migration-255-stram-inn.sql.) ' else '' end
         || 'GJELDER: ' || array_to_string(roles, ', ')
         || '   USING: ' || coalesce(qual, '-') || '   CHECK: ' || coalesce(with_check, '-')
from (
  select *,
         lower(regexp_replace(coalesce(qual, ''),       '[[:space:]()]', '', 'g')) as q,
         lower(regexp_replace(coalesce(with_check, ''), '[[:space:]()]', '', 'g')) as c
  from pg_policies
) p
where schemaname in ('public', 'storage')
  and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')
  and permissive = 'PERMISSIVE'
  and roles && array['public', 'anon', 'authenticated']::name[]
  and (   q = 'true' or c = 'true'
       or (q || ' ' || c) ~ 'auth\.uid(asuid)?isnotnull'
       or (q || ' ' || c) ~ 'auth\.role(asrole)?=''(authenticated|anon)''')
order by schemaname, tablename, cmd, policyname;

-- RLS helt av: da gjelder ingen regler, og alle med anon-nokkelen kommer til.
insert into _resultat_282 (del, navn, verdi)
select 'ADVARSEL', 'public.' || c.relname || ' / RLS',
       'RLS ER AV, og rollen anon eller authenticated har lov til aa skrive. Tabellen er aapen.'
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity
  and (   has_table_privilege('anon', c.oid, 'INSERT, UPDATE, DELETE')
       or has_table_privilege('authenticated', c.oid, 'INSERT, UPDATE, DELETE'))
order by c.relname;

-- Ukjente regler paa de to tabellene.
insert into _resultat_282 (del, navn, verdi)
select 'ADVARSEL', tablename || ' / ' || cmd || ' / ' || policyname,
       'Ukjent regel som ogsaa gir tilgang. Se paa den: USING: '
         || coalesce(qual, '-') || '   CHECK: ' || coalesce(with_check, '-')
from pg_policies
where schemaname = 'public' and permissive = 'PERMISSIVE'
  and (   tablename = 'projects'
       or (tablename = 'heating_products' and cmd <> 'SELECT'
           and policyname not in ('Superadmin full tilgang produkter',
                                  'Leverandor legger til egne produkter',
                                  'Leverandor endrer egne produkter')));

-- Leverandor-regelen stoler paa organizations og organization_members. Kan en vanlig bruker
-- skrive der, kan brukeren kanskje gjore seg selv til leverandor. Repoet har ingen slik regel.
insert into _resultat_282 (del, navn, verdi)
select 'ADVARSEL', tablename || ' / ' || cmd || ' / ' || policyname,
       'Andre enn superadmin kan skrive her. Kan brukes til aa bli leverandor (org_type, '
         || 'supplier_name) eller medlem av en annen bedrift. Se paa den: USING: '
         || coalesce(qual, '-') || '   CHECK: ' || coalesce(with_check, '-')
from pg_policies
where schemaname = 'public' and permissive = 'PERMISSIVE'
  and tablename in ('organizations', 'organization_members')
  and cmd <> 'SELECT'
  and roles && array['public', 'anon', 'authenticated']::name[]
  and coalesce(qual, with_check, '') !~ '^\(*is_superadmin\(\)\)*$';

-- Produkter leverandoren ikke kan endre fordi navnet ikke stemmer med noen leverandor-bedrift.
insert into _resultat_282 (del, navn, verdi)
select 'OPPLYSNING', 'produkter fra ' || coalesce('"' || h.supplier || '"', '(ingen leverandor)'),
       count(*)::text || ' stk. '
         || case when exists (select 1 from public.organizations o
                               where o.org_type = 'supplier' and o.supplier_name = h.supplier)
                 then 'Leverandor-bedriften kan endre dem.'
                 else 'Ingen leverandor-bedrift har dette navnet: bare superadmin kan endre dem.' end
from public.heating_products h
group by h.supplier
order by h.supplier;


-- --- 6. TEST -----------------------------------------------------------------
-- Alt rulles tilbake av _prov_282. (Produkt-id-ene kan faa et hull i nummerrekka. Det er uten
-- betydning.)
do $$
declare
  v_anon  text := '{"role":"anon"}';
  v_super text := '{"sub":"00000000-0000-0000-0000-000000000282","role":"authenticated","app_metadata":{"is_superadmin":true}}';
  v_bru   text;     -- krav for vanlig bruker
  v_lev   text;     -- krav for leverandor-admin
  v_navn  text;     -- leverandorens navn
  v_grant text;
  v_pid   text;     -- et produkt
  v_egen  text;     -- et av leverandorens produkter
  v_annen text;     -- et produkt fra en annen
  v_kat   text;     -- category_id aa laane
  v_sid   text;     -- en annen leverandors id
  v_ins   text;
  v_upd   text := 'update public.heating_products set name = name where id = %L';
  v_del   text := 'delete from public.heating_products where id = %L';
  v_saa   text := 'insert into public.projects default values';
  v_kol   text;
  r       record;
begin
  select id::text, category_id::text into v_pid, v_kat
    from public.heating_products order by (category_id is null), id limit 1;
  select json_build_object('sub', verdi, 'role', 'authenticated')::text into v_bru
    from _hvem_282 where nokkel = 'kunde' and verdi is not null;
  select json_build_object('sub', verdi, 'role', 'authenticated')::text into v_lev
    from _hvem_282 where nokkel = 'lev' and verdi is not null;
  select verdi into v_navn  from _hvem_282 where nokkel = 'lev_navn';
  select verdi into v_grant from _hvem_282 where nokkel = 'kunde_grant';

  if v_pid is null then
    insert into _resultat_282 (del, navn, verdi) values ('TEST', 'ikke kjort', 'KUNNE IKKE PROVES: ingen produkter i tabellen.');
    return;
  end if;

  -- %s = leverandor, artikkelnr, supplier_id
  v_ins := 'insert into public.heating_products (name, category_id, active, supplier, article_no, supplier_id) '
        || 'values (''TEST 282'', ' || coalesce(v_kat, 'null') || ', false, %L, %L, %L)';

  -- 6.1 Produkter: ikke innlogget, og vanlig innlogget bruker.
  for r in select * from (values ('ikke innlogget', 'anon', v_anon),
                                 ('vanlig bruker', 'authenticated', v_bru)) as t(hvem, rolle, krav)
  loop
    if r.krav is null then
      insert into _resultat_282 (del, navn, verdi) values
        ('TEST', r.hvem, 'KUNNE IKKE PROVES: fant ingen bruker som verken er superadmin eller hos en leverandor.');
      continue;
    end if;
    perform pg_temp._dom_282(r.hvem || ': legge til produkt', 'nektes',
      pg_temp._prov_282(r.rolle, r.krav, format(v_ins, coalesce(v_navn, 'TEST 282'), 'TEST-282-A', null)));
    perform pg_temp._dom_282(r.hvem || ': endre produkt', 'nektes',
      pg_temp._prov_282(r.rolle, r.krav, format(v_upd, v_pid)));
    perform pg_temp._dom_282(r.hvem || ': slette produkt', 'nektes',
      pg_temp._prov_282(r.rolle, r.krav, format(v_del, v_pid)));
  end loop;

  -- 6.2 Produkter: superadmin.
  perform pg_temp._dom_282('superadmin: legge til produkt', 'gaar',
    pg_temp._prov_282('authenticated', v_super, format(v_ins, 'TEST 282', 'TEST-282-B', null)));
  perform pg_temp._dom_282('superadmin: endre produkt', 'gaar',
    pg_temp._prov_282('authenticated', v_super, format(v_upd, v_pid)));
  perform pg_temp._dom_282('superadmin: slette produkt (et testprodukt)', 'gaar',
    pg_temp._prov_282('authenticated', v_super,
      'delete from public.heating_products where article_no = ''TEST-282-C''', false,
      format(v_ins, 'TEST 282', 'TEST-282-C', null)));

  -- 6.3 Produkter: eier/admin hos leverandor.
  if v_lev is null then
    insert into _resultat_282 (del, navn, verdi) values
      ('TEST', 'leverandor', 'KUNNE IKKE PROVES: fant ingen eier/admin i en leverandor-bedrift.');
  else
    select id::text into v_egen  from public.heating_products where supplier = v_navn order by id limit 1;
    select id::text into v_annen from public.heating_products where supplier is distinct from v_navn order by id limit 1;
    select id::text into v_sid   from public.suppliers where name <> v_navn limit 1;

    perform pg_temp._dom_282('leverandor: legge til eget produkt', 'gaar',
      pg_temp._prov_282('authenticated', v_lev, format(v_ins, v_navn, 'TEST-282-D', null)));
    -- Samme som Excel-importen i web: legg til, eller endre hvis artikkelnummeret finnes.
    perform pg_temp._dom_282('leverandor: importere eget produkt paa nytt (som Excel)', 'gaar',
      pg_temp._prov_282('authenticated', v_lev,
        format(v_ins, v_navn, 'TEST-282-E', null)
          || ' on conflict (article_no) do update set name = excluded.name, supplier = excluded.supplier',
        false, format(v_ins, v_navn, 'TEST-282-E', null)));
    perform pg_temp._dom_282('leverandor: ta over en annens artikkelnummer (som Excel)', 'nektes',
      pg_temp._prov_282('authenticated', v_lev,
        format(v_ins, v_navn, 'TEST-282-F', null)
          || ' on conflict (article_no) do update set name = excluded.name, supplier = excluded.supplier',
        false, format(v_ins, 'TEST 282 annen leverandor', 'TEST-282-F', null)));
    perform pg_temp._dom_282('leverandor: legge til produkt i en annens navn', 'nektes',
      pg_temp._prov_282('authenticated', v_lev, format(v_ins, 'TEST 282 annen leverandor', 'TEST-282-G', null)));
    perform pg_temp._dom_282('leverandor: legge til produkt uten leverandor', 'nektes',
      pg_temp._prov_282('authenticated', v_lev, format(v_ins, null, 'TEST-282-H', null)));
    if v_sid is not null then
      perform pg_temp._dom_282('leverandor: legge til produkt med en annens supplier_id', 'nektes',
        pg_temp._prov_282('authenticated', v_lev, format(v_ins, v_navn, 'TEST-282-I', v_sid)));
    end if;
    if v_egen is not null then
      perform pg_temp._dom_282('leverandor: endre eget produkt', 'gaar',
        pg_temp._prov_282('authenticated', v_lev, format(v_upd, v_egen)));
      perform pg_temp._dom_282('leverandor: gi eget produkt til en annen leverandor', 'nektes',
        pg_temp._prov_282('authenticated', v_lev,
          format('update public.heating_products set supplier = ''TEST 282 annen leverandor'' where id = %L', v_egen)));
      perform pg_temp._dom_282('leverandor: slette eget produkt', 'nektes',
        pg_temp._prov_282('authenticated', v_lev, format(v_del, v_egen)));
    end if;
    if v_annen is not null then
      perform pg_temp._dom_282('leverandor: endre en annens produkt', 'nektes',
        pg_temp._prov_282('authenticated', v_lev, format(v_upd, v_annen)));
    end if;
  end if;

  -- 6.4 Lesing av produkter: samme antall som for.
  for r in
    select h.nokkel, h.verdi as for_svar,
           case h.nokkel when 'anon_for' then 'anon' else 'authenticated' end as rolle,
           case h.nokkel when 'anon_for' then v_anon when 'kunde_for' then v_bru else v_lev end as krav,
           case h.nokkel when 'anon_for' then 'ikke innlogget (kundesidene): lese produkter'
                         when 'kunde_for' then 'vanlig bruker'
                              || case when v_grant = 'true' then ' (kunde med leverandor-grant)'
                                      else ' (fant ingen med leverandor-grant)' end || ': lese produkter'
                         else 'leverandor: lese produkter' end as navn
    from _hvem_282 h where h.nokkel in ('anon_for', 'kunde_for', 'lev_for')
  loop
    insert into _resultat_282 (del, navn, verdi)
    select 'TEST', r.navn,
           case when s.svar = r.for_svar and s.svar like 'rader %' then 'OK (uendret: ' || s.svar || ')'
                else 'FEIL - for: ' || r.for_svar || ', etter: ' || s.svar end
    from (select pg_temp._prov_282(r.rolle, r.krav, 'select count(*) from public.heating_products', true) as svar) s;
  end loop;

  -- 6.5 projects: ingen skal komme til, heller ikke superadmin. Tabellen er tom, saa det legges
  -- inn en rad aa prove paa (rulles tilbake). Gaar ikke det (pakrevde kolonner), proves bare insert.
  if to_regclass('public.projects') is not null then
    select quote_ident(attname) into v_kol from pg_attribute
     where attrelid = to_regclass('public.projects') and attnum > 0 and not attisdropped
       and attidentity = '' and attgenerated = ''
     order by attnum limit 1;
    for r in select * from (values ('ikke innlogget', 'anon', v_anon),
                                   ('vanlig bruker', 'authenticated', v_bru),
                                   ('superadmin', 'authenticated', v_super)) as t(hvem, rolle, krav)
    loop
      continue when r.krav is null;
      perform pg_temp._dom_282('projects, ' || r.hvem || ': legge til', 'nektes',
        pg_temp._prov_282(r.rolle, r.krav, v_saa));
      perform pg_temp._dom_282('projects, ' || r.hvem || ': lese', 'nektes',
        pg_temp._prov_282(r.rolle, r.krav, 'select count(*) from public.projects', true, v_saa));
      perform pg_temp._dom_282('projects, ' || r.hvem || ': endre', 'nektes',
        pg_temp._prov_282(r.rolle, r.krav, format('update public.projects set %s = %s', v_kol, v_kol), false, v_saa));
      perform pg_temp._dom_282('projects, ' || r.hvem || ': slette', 'nektes',
        pg_temp._prov_282(r.rolle, r.krav, 'delete from public.projects', false, v_saa));
    end loop;
  end if;
end $$;

-- Skal alltid vaere 0: ingenting fra testen ligger igjen.
insert into _resultat_282 (del, navn, verdi)
select 'TEST', 'testprodukter som ligger igjen',
       case when count(*) = 0 then 'OK (0)' else 'FEIL - ' || count(*)::text end
from public.heating_products where article_no like 'TEST-282-%';


-- --- 7. RESULTAT (det du ser etter Run) --------------------------------------
select del, navn, verdi
from (
  select 0 as nr, 'OPPSUMMERING' as del,
         case when f + a = 0 and t > 0 then 'ALT I ORDEN' else 'SE PAA RADENE UNDER' end as navn,
         t::text || ' tester: ' || o::text || ' OK, ' || f::text || ' FEIL, ' || k::text
           || ' kunne ikke proves. ' || a::text || ' ADVARSEL.' as verdi,
         0 as gruppe
  from (select count(*) filter (where del = 'TEST') as t,
               count(*) filter (where del = 'TEST' and verdi like 'OK%') as o,
               count(*) filter (where del = 'TEST' and verdi like 'FEIL%') as f,
               count(*) filter (where del = 'TEST' and verdi like 'KUNNE IKKE%') as k,
               count(*) filter (where del = 'ADVARSEL') as a
        from _resultat_282) s
  union all
  select nr, del, navn, verdi,
         case del when 'TEST' then case when verdi like 'OK%' then 3 else 1 end
                  when 'ADVARSEL' then 2 when 'OPPLYSNING' then 4 when 'ETTER' then 5
                  when 'FOR' then 6 else 7 end
  from _resultat_282
) alt
order by gruppe, nr;
