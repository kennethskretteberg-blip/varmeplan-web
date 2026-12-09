-- ============================================================================
-- 263 - LAGRING SOM IKKE KAN SKRIVE OVER ANDRES ARBEID (revisjonsnummer paa prosjektet)
-- ============================================================================
-- Lop 263 (Varmeplan uten internett), plan-steg 2. Kjores for haand i Supabase SQL
-- Editor (eller med kjor-sql-263.sh). Lim inn HELE fila og trykk Run.
-- Kan kjores flere ganger uten skade. Sletter ingen rader. Bare tillegg:
--   fem nye kolonner, to funksjoner og en trigger. Ingen regel (RLS) er endret.
--
-- HVORFOR
--   Lagringen bytter hele `data` paa prosjektraden. For 263 fantes det ingen sjekk av om
--   en annen hadde lagret siden prosjektet ble aapnet. Bare prosjektlaasen (060) hindret
--   at to skrev over hverandre, og den sover etter 3 minutter uten hjerteslag.
--   `updated_at` kan ikke brukes: den flyttes av statusendringer og annet (maalt i 262:
--   269 av 438 prosjekter).
--
-- ETTER DENNE FILA
--   1) romtegner_projects faar:
--        data_rev            bigint not null default 0   - oker med 1 hver gang `data` skrives
--        data_saved_by       uuid                        - hvem som lagret sist (auth.uid())
--        data_saved_by_name  text                        - navnet (profiles.full_name)
--        data_saved_at       timestamptz                 - naar
--        data_save_id        text                        - klientens id for lagringen
--   2) Triggeren romtegner_projects_rev_guard_trg (before update of data):
--        - AVVISER skrivingen (FORMAT_FOR_GAMMELT) naar nytt data._format er lavere enn
--          det som ligger der. Mangler _format, regnes det som 0. Da kan dagens kode og
--          montorappen fortsatt lagre prosjekter som ikke er stemplet, mens gammel kode
--          aldri kan skrive over data fra nyere kode.
--        - oker data_rev med 1 og fyller de fire andre feltene. Klienten kan ikke glemme
--          det, og gammel kode og montorappen faar det med uten aa vaere endret.
--        - data_save_id: beholdes naar klienten sendte en ny, ellers nulles den. En gammel
--          id kan altsaa aldri bli staaende og se ut som "min lagring kom fram".
--   3) Web (263) lagrer med: update ... where id = X and data_rev = <revisjonen jeg aapnet>.
--      Har en annen lagret i mellomtiden, treffer oppdateringen 0 rader, og ingenting
--      skrives over.
--
-- REKKEFOLGEN MOT LAASETRIGGEREN (060)
--   Begge er "before update of data ... for each row". Postgres kjorer slike i
--   alfabetisk rekkefolge etter navnet:
--        romtegner_projects_lock_guard_trg     (060)  - forst
--        romtegner_projects_rev_guard_trg      (263)  - etterpaa
--   Laasen avgjor altsaa forst (PROJECT_LOCKED), slik web og montorappen alt haandterer.
--   Den nye triggeren endrer bare NEW-raden og kaster bare ved formatfeil. Laasens egne
--   funksjoner (ta, hjerteslag, frigi) skriver ikke `data`, saa de oker ikke revisjonen.
--   Det gjor heller ikke statusendringer, kundelenke eller prosjektnummer.
--   En betinget lagring som treffer 0 rader, kjorer ingen av triggerne.
--
-- URORT: INSERT (nye prosjekter starter paa data_rev 0), alle regler (RLS), alle andre
--   tabeller, project_versions (kolonnen version_type er fri tekst; se opplysningen
--   nederst i resultatet).
--
-- RESULTATET du ser etter kjoring er en tabell med tre deler:
--   FOR    - kolonner og triggere slik de var for fila ble kjort
--   ETTER  - slik de er naa (+ ADVARSEL hvis rekkefolgen mot laasen ikke er som ventet)
--   TEST   - et ekte prosjekt lagres noen ganger i en blokk som ALLTID rulles tilbake.
--            Alt skal vaere OK. Ingenting blir liggende igjen.
--
-- ----------------------------------------------------------------------------
-- KONTROLLSPORRINGER (kan kjores alene, naar som helst - bare lesing)
-- ----------------------------------------------------------------------------
--   -- Kolonnene (skal gi 5 rader etter 263):
--   select column_name, data_type, column_default from information_schema.columns
--    where table_schema = 'public' and table_name = 'romtegner_projects'
--      and column_name in ('data_rev','data_saved_by','data_saved_by_name','data_saved_at','data_save_id');
--
--   -- Triggerne paa tabellen, i den rekkefolgen Postgres kjorer dem:
--   select tgname from pg_trigger
--    where tgrelid = 'public.romtegner_projects'::regclass and not tgisinternal order by tgname;
--
--   -- Hvem lagret sist, og hvor mange ganger er `data` skrevet siden 263:
--   select project_no, name, data_rev, data_saved_by_name, data_saved_at, data -> '_format' as format
--     from romtegner_projects order by data_saved_at desc nulls last limit 20;
--
--   -- Versjoner lagt i historikken fordi en lagring ble stoppet:
--   select project_id, label, created_at from project_versions
--    where version_type = 'konflikt' order by created_at desc limit 20;
--
-- ----------------------------------------------------------------------------
-- TILBAKERULLING (fjern "--" og kjor). Web lagrer da som for 263 (uten sjekk).
-- ----------------------------------------------------------------------------
--   drop trigger if exists romtegner_projects_rev_guard_trg on public.romtegner_projects;
--   drop function if exists public.romtegner_projects_rev_guard();
--   drop function if exists public.romtegner_data_format(jsonb);
--   -- Kolonnene kan staa (de brukes ikke uten triggeren). Vil du fjerne dem likevel:
--   -- alter table public.romtegner_projects
--   --   drop column if exists data_rev, drop column if exists data_saved_by,
--   --   drop column if exists data_saved_by_name, drop column if exists data_saved_at,
--   --   drop column if exists data_save_id;
--   -- NB: fjernes kolonnene mens web er aapen i en fane, faller den fanen tilbake til
--   -- lagring uten sjekk ved neste lagring (fail-open), den stopper ikke.
-- ============================================================================


-- --- 0. RESULTATTABELL + "FOR"-BILDET ----------------------------------------
drop table if exists pg_temp._resultat_263;
create temp table _resultat_263 (
  nr      serial primary key,
  del     text,
  navn    text,
  verdi   text
);

insert into _resultat_263 (del, navn, verdi)
select 'FOR', 'kolonne ' || column_name,
       data_type || coalesce('  default ' || column_default, '')
from information_schema.columns
where table_schema = 'public' and table_name = 'romtegner_projects'
  and column_name in ('data_rev','data_saved_by','data_saved_by_name','data_saved_at','data_save_id')
order by column_name;

insert into _resultat_263 (del, navn, verdi)
select 'FOR', 'kolonner fra 263', 'ingen (forste kjoring)'
where not exists (select 1 from information_schema.columns
                   where table_schema = 'public' and table_name = 'romtegner_projects'
                     and column_name = 'data_rev');

insert into _resultat_263 (del, navn, verdi)
select 'FOR', 'trigger ' || t.tgname, pg_get_triggerdef(t.oid)
from pg_trigger t
where t.tgrelid = 'public.romtegner_projects'::regclass and not t.tgisinternal
order by t.tgname;


-- --- 1. KOLONNER ---------------------------------------------------------------
-- `default 0` paa en ny kolonne skriver ikke om tabellen (Postgres 11+): alle
-- eksisterende prosjekter faar data_rev 0 uten at radene rores (updated_at staar).
alter table public.romtegner_projects
  add column if not exists data_rev           bigint not null default 0,
  add column if not exists data_saved_by      uuid,
  add column if not exists data_saved_by_name text,
  add column if not exists data_saved_at      timestamptz,
  add column if not exists data_save_id       text;

comment on column public.romtegner_projects.data_rev is
  '263: oker med 1 hver gang data skrives (trigger). Web lagrer bare naar revisjonen er den prosjektet ble aapnet med.';
comment on column public.romtegner_projects.data_save_id is
  '263: klientens tilfeldige id for siste lagring. Brukes til aa kjenne igjen en lagring som kom fram selv om svaret gikk tapt.';


-- --- 2. FORMATNUMMERET I data -------------------------------------------------
-- data._format som tall. Mangler det, eller er det ikke et tall: 0.
create or replace function public.romtegner_data_format(d jsonb)
  returns numeric
  language sql
  immutable
as $$
  select case when jsonb_typeof(d -> '_format') = 'number'
              then (d ->> '_format')::numeric
              else 0 end
$$;


-- --- 3. TRIGGEREN --------------------------------------------------------------
-- `before update of data`: kjorer BARE naar `data` er med i UPDATE-ens kolonneliste.
-- Endrer bare NEW-raden (ingen ny UPDATE, ingen rekursjon). Kaster bare ved formatfeil.
-- `security invoker` (standard): navnet leses fra brukerens egen profil-rad, som i
-- project_lock_acquire. auth.users leses aldri.
create or replace function public.romtegner_projects_rev_guard()
  returns trigger
  language plpgsql
as $$
declare
  v_old  numeric;
  v_new  numeric;
  v_uid  uuid;
  v_name text;
begin
  v_old := public.romtegner_data_format(old.data);
  v_new := public.romtegner_data_format(new.data);
  if v_new < v_old then
    raise exception 'FORMAT_FOR_GAMMELT'
      using detail = 'data._format ' || v_new::text || ' er lavere enn ' || v_old::text || ' som ligger lagret.',
            hint   = 'Prosjektet er lagret med en nyere versjon av Varmeplan. Last inn siden paa nytt.';
  end if;

  -- Revisjonen bestemmes HER, aldri av klienten: OLD + 1 uansett hva som ble sendt.
  new.data_rev      := coalesce(old.data_rev, 0) + 1;
  new.data_saved_at := now();

  v_uid := auth.uid();
  new.data_saved_by := v_uid;
  v_name := null;
  if v_uid is not null then
    begin
      v_name := nullif(trim((select full_name from public.profiles where id = v_uid)), '');
    exception when others then
      v_name := null;   -- navnet er pynt; en lagring skal aldri stoppe paa det
    end;
    if v_name is null then
      v_name := nullif(split_part(coalesce(auth.jwt() ->> 'email', ''), '@', 1), '');
    end if;
  end if;
  new.data_saved_by_name := v_name;

  -- Sendte klienten ingen ny id (gammel kode, montorappen), skal den forrige ikke bli staaende.
  if new.data_save_id is not distinct from old.data_save_id then
    new.data_save_id := null;
  end if;

  return new;
end $$;

drop trigger if exists romtegner_projects_rev_guard_trg on public.romtegner_projects;
create trigger romtegner_projects_rev_guard_trg
  before update of data on public.romtegner_projects
  for each row execute function public.romtegner_projects_rev_guard();


-- --- 4. "ETTER"-BILDET + ADVARSLER -------------------------------------------
insert into _resultat_263 (del, navn, verdi)
select 'ETTER', 'kolonne ' || column_name,
       data_type || coalesce('  default ' || column_default, '')
from information_schema.columns
where table_schema = 'public' and table_name = 'romtegner_projects'
  and column_name in ('data_rev','data_saved_by','data_saved_by_name','data_saved_at','data_save_id')
order by column_name;

insert into _resultat_263 (del, navn, verdi)
select 'ETTER', 'trigger ' || t.tgname, pg_get_triggerdef(t.oid)
from pg_trigger t
where t.tgrelid = 'public.romtegner_projects'::regclass and not t.tgisinternal
order by t.tgname;

-- Rekkefolgen: laasen (060) skal kjore for 263.
insert into _resultat_263 (del, navn, verdi)
select 'ETTER', 'rekkefolge mot laasen (060)',
       case when exists (select 1 from pg_trigger
                          where tgrelid = 'public.romtegner_projects'::regclass
                            and tgname = 'romtegner_projects_lock_guard_trg' and not tgisinternal)
            then 'OK - romtegner_projects_lock_guard_trg kjorer for romtegner_projects_rev_guard_trg (alfabetisk)'
            else 'OPPLYSNING - laasetriggeren fra 060 finnes ikke i denne databasen. 263 virker alene.' end;

-- Andre "before update"-triggere som sorteres ETTER 263 og kan endre raden etterpaa.
insert into _resultat_263 (del, navn, verdi)
select 'ADVARSEL', 'trigger ' || t.tgname,
       'Kjorer etter 263 (navnet sorteres senere). Se paa den hvis den endrer data_rev eller data: '
         || pg_get_triggerdef(t.oid)
from pg_trigger t
where t.tgrelid = 'public.romtegner_projects'::regclass and not t.tgisinternal
  and (t.tgtype & 2) = 2      -- BEFORE
  and (t.tgtype & 16) = 16    -- UPDATE
  and t.tgname > 'romtegner_projects_rev_guard_trg';

-- project_versions.version_type: 263 legger inn verdien 'konflikt'. Finnes det en CHECK
-- som ikke slipper den inn, sier vi fra (web beholder da versjonen lokalt i stedet).
insert into _resultat_263 (del, navn, verdi)
select 'ADVARSEL', 'project_versions / ' || c.conname,
       'CHECK paa project_versions. Slipper den inn version_type = ''konflikt''? '
         || pg_get_constraintdef(c.oid)
from pg_constraint c
where to_regclass('public.project_versions') is not null
  and c.conrelid = to_regclass('public.project_versions')
  and c.contype = 'c'
  and pg_get_constraintdef(c.oid) like '%version_type%';


-- --- 5. TEST -------------------------------------------------------------------
-- Et ekte prosjekt uten laas lagres noen ganger. Alt ligger i en indre blokk som
-- avsluttes med en feil med vilje. Da ruller Postgres tilbake alt blokka gjorde.
-- Bare svarene (variablene) overlever, og skrives til resultattabellen.
do $$
declare
  v_id     uuid;
  v_uid    uuid;
  v_rev0   bigint;
  v_fmt    numeric;
  v_rev    bigint;
  v_n      bigint;
  v_txt    text;
  v_by     uuid;
  v_at     timestamptz;
  t_oker    text := 'ikke provd';
  t_felt    text := 'ikke provd';
  t_id      text := 'ikke provd';
  t_idnull  text := 'ikke provd';
  t_beting  text := 'ikke provd';
  t_riktig  text := 'ikke provd';
  t_annet   text := 'ikke provd';
  t_fmt_opp text := 'ikke provd';
  t_fmt_lik text := 'ikke provd';
  t_fmt_ned text := 'ikke provd';
  t_fmt_ute text := 'ikke provd';
  t_ustemp  text := 'ikke provd';
  t_bruker  text := 'ikke provd';
  t_klient  text := 'ikke provd';
  v_uventet text := null;
begin
  -- Et prosjekt uten laas (ellers ville laasetriggeren stoppe testen, med rette).
  select p.id, p.user_id into v_id, v_uid
  from public.romtegner_projects p
  where (to_jsonb(p) ->> 'locked_by') is null
    and p.data is not null
  order by p.created_at
  limit 1;

  if v_id is null then
    insert into _resultat_263 (del, navn, verdi) values
      ('TEST', 'ikke kjort', 'Fant ikke et prosjekt uten laas aa prove paa.');
    return;
  end if;

  begin
    select data_rev, public.romtegner_data_format(data) into v_rev0, v_fmt
      from public.romtegner_projects where id = v_id;

    -- 1) En vanlig lagring oker revisjonen med 1 og stempler tidspunktet.
    update public.romtegner_projects set data = data where id = v_id;
    select data_rev, data_saved_at into v_rev, v_at from public.romtegner_projects where id = v_id;
    t_oker := case when v_rev = v_rev0 + 1 then 'OK (' || v_rev0 || ' -> ' || v_rev || ')'
                   else 'FEIL - ventet ' || (v_rev0 + 1) || ', fikk ' || coalesce(v_rev::text, 'null') end;
    t_felt := case when v_at is not null then 'OK' else 'FEIL - data_saved_at er tom' end;

    -- 2) Samme format som ligger der (for et ustemplet prosjekt: dagens kode og montorappen).
    t_ustemp := case when v_rev = v_rev0 + 1 then 'OK (format ' || v_fmt || ' over format ' || v_fmt || ')' else 'FEIL' end;

    -- 3) data_save_id fra klienten beholdes ...
    update public.romtegner_projects set data = data, data_save_id = 'test-263-a' where id = v_id;
    select data_save_id into v_txt from public.romtegner_projects where id = v_id;
    t_id := case when v_txt = 'test-263-a' then 'OK' else 'FEIL - fikk ' || coalesce(v_txt, 'null') end;
    -- ... og nulles naar neste lagring ikke sender en ny.
    update public.romtegner_projects set data = data where id = v_id;
    select data_save_id into v_txt from public.romtegner_projects where id = v_id;
    t_idnull := case when v_txt is null then 'OK' else 'FEIL - gammel id ble staaende: ' || v_txt end;

    -- 4) Betinget lagring mot en GAMMEL revisjon treffer 0 rader (ingenting skrives over) ...
    select data_rev into v_rev from public.romtegner_projects where id = v_id;
    update public.romtegner_projects set data = data where id = v_id and data_rev = v_rev - 1;
    get diagnostics v_n = row_count;
    t_beting := case when v_n = 0 then 'OK (0 rader)' else 'FEIL - ' || v_n || ' rad(er) oppdatert' end;
    -- ... og mot RIKTIG revisjon treffer den 1 rad.
    update public.romtegner_projects set data = data where id = v_id and data_rev = v_rev;
    get diagnostics v_n = row_count;
    t_riktig := case when v_n = 1 then 'OK (1 rad)' else 'FEIL - ' || v_n || ' rad(er) oppdatert' end;

    -- 5) En klient kan ikke velge revisjonen selv i samme lagring.
    select data_rev into v_rev from public.romtegner_projects where id = v_id;
    update public.romtegner_projects set data = data, data_rev = 999999 where id = v_id;
    select data_rev into v_n from public.romtegner_projects where id = v_id;
    t_klient := case when v_n = v_rev + 1 then 'OK (ble ' || v_n || ', ikke 999999)'
                     else 'FEIL - ble ' || v_n end;

    -- 6) Andre kolonner (status, navn) oker IKKE revisjonen.
    select data_rev into v_rev from public.romtegner_projects where id = v_id;
    update public.romtegner_projects set name = name where id = v_id;
    select data_rev into v_n from public.romtegner_projects where id = v_id;
    t_annet := case when v_n = v_rev then 'OK (uendret)' else 'FEIL - revisjonen okte uten at data ble skrevet' end;

    -- 7) Format: hoyere gaar, likt gaar, lavere og manglende avvises.
    begin
      update public.romtegner_projects set data = data || jsonb_build_object('_format', v_fmt + 5) where id = v_id;
      t_fmt_opp := 'OK';
    exception when others then t_fmt_opp := 'FEIL - ' || sqlerrm; end;
    begin
      update public.romtegner_projects set data = data || jsonb_build_object('_format', v_fmt + 5) where id = v_id;
      t_fmt_lik := 'OK';
    exception when others then t_fmt_lik := 'FEIL - ' || sqlerrm; end;
    begin
      update public.romtegner_projects set data = data || jsonb_build_object('_format', v_fmt + 4) where id = v_id;
      t_fmt_ned := 'FEIL - lavere format ble tatt imot';
    exception when others then
      t_fmt_ned := case when sqlerrm like '%FORMAT_FOR_GAMMELT%' then 'OK (avvist: FORMAT_FOR_GAMMELT)'
                        else 'FEIL - annen feil: ' || sqlerrm end;
    end;
    begin
      update public.romtegner_projects set data = data - '_format' where id = v_id;
      t_fmt_ute := 'FEIL - data uten _format ble tatt imot over stemplet data';
    exception when others then
      t_fmt_ute := case when sqlerrm like '%FORMAT_FOR_GAMMELT%' then 'OK (avvist: FORMAT_FOR_GAMMELT)'
                        else 'FEIL - annen feil: ' || sqlerrm end;
    end;

    -- 8) Som en innlogget bruker (prosjektets eier): hvem som lagret, blir stemplet.
    if v_uid is not null then
      begin
        perform set_config('request.jwt.claims',
                           json_build_object('sub', v_uid::text, 'role', 'authenticated')::text, true);
        perform set_config('request.jwt.claim.sub', v_uid::text, true);
        update public.romtegner_projects set data = data where id = v_id;
        select data_saved_by, data_saved_by_name into v_by, v_txt
          from public.romtegner_projects where id = v_id;
        t_bruker := case when v_by = v_uid
                         then 'OK (navn: ' || coalesce(v_txt, 'tomt - brukeren har ikke navn i profilen') || ')'
                         else 'FEIL - data_saved_by ble ' || coalesce(v_by::text, 'null') end;
      exception when others then
        t_bruker := 'KUNNE IKKE PROVES FRA SQL: ' || sqlerrm;
      end;
    else
      t_bruker := 'ikke kjort (prosjektet har ingen eier)';
    end if;

    -- Med vilje: ruller tilbake alt i denne blokka.
    raise exception using errcode = 'T0263', message = '263: test ferdig, ruller tilbake';
  exception
    when sqlstate 'T0263' then null;
    when others then v_uventet := sqlerrm;
  end;

  insert into _resultat_263 (del, navn, verdi) values
    ('TEST', 'lagring oker data_rev med 1',                              t_oker),
    ('TEST', 'data_saved_at stemples',                                   t_felt),
    ('TEST', 'lagring med samme _format som ligger der',                 t_ustemp),
    ('TEST', 'data_save_id fra klienten beholdes',                       t_id),
    ('TEST', 'data_save_id nulles naar neste lagring ikke sender en ny', t_idnull),
    ('TEST', 'betinget lagring mot gammel revisjon',                     t_beting),
    ('TEST', 'betinget lagring mot riktig revisjon',                     t_riktig),
    ('TEST', 'klienten kan ikke sette data_rev selv',                    t_klient),
    ('TEST', 'endring av annen kolonne oker ikke data_rev',              t_annet),
    ('TEST', 'hoyere _format tas imot',                                  t_fmt_opp),
    ('TEST', 'likt _format tas imot',                                    t_fmt_lik),
    ('TEST', 'lavere _format avvises',                                   t_fmt_ned),
    ('TEST', 'manglende _format over stemplet data avvises',             t_fmt_ute),
    ('TEST', 'hvem som lagret, stemples (data_saved_by, navn)',          t_bruker);

  if v_uventet is not null then
    insert into _resultat_263 (del, navn, verdi) values
      ('TEST', 'uventet feil i testen (alt er rullet tilbake)', v_uventet);
  end if;

  -- Skal alltid vaere uendret: testen la ikke igjen noe.
  select data_rev into v_rev from public.romtegner_projects where id = v_id;
  insert into _resultat_263 (del, navn, verdi) values
    ('TEST', 'testprosjektets data_rev etter tilbakerulling (skal vaere uendret)',
     case when v_rev = v_rev0 then 'OK (' || v_rev || ')' else 'FEIL - var ' || v_rev0 || ', er ' || v_rev end);
end $$;

insert into _resultat_263 (del, navn, verdi)
select 'OPPLYSNING', 'prosjekter', count(*)::text || ' prosjekter, alle starter paa data_rev 0 (hoyeste naa: '
       || coalesce(max(data_rev), 0)::text || ')'
from public.romtegner_projects;


-- --- 6. RESULTAT (det du ser etter Run) ---------------------------------------
-- Forventet:
--   FOR    kolonner fra 263: ingen (forste kjoring), og triggerne som fantes
--   ETTER  fem kolonner, triggeren romtegner_projects_rev_guard_trg, rekkefolge OK
--   ingen rad med ADVARSEL
--   alle TEST-rader begynner med OK
--   "KUNNE IKKE PROVES FRA SQL", "ikke provd" og "ikke kjort" er ikke feil i triggeren:
--   prov da fra web i stedet (docs/263/RAPPORT.md, "Kenneth maa prove for haand").
select del, navn, verdi from _resultat_263 order by nr;
