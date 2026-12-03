-- ============================================================================
-- 252 - SLETT KONTO: koblinger til brukeren blir "set null"
-- ============================================================================
-- Lop 246 (montorappen klar for App Store). Kjores FOR Edge Function slett-konto deployes.
-- Kjores for haand i Supabase SQL Editor. Kan kjores flere ganger uten skade.
-- Sletter INGEN rader. Endrer bare hva som skjer med en kobling NAAR en bruker slettes.
--
-- HVORFOR
-- Kenneths beslutning 02.12.2026: innlogging, profil og medlemskap slettes. Garantibevis,
-- bilder, signatur og prosjekter blir hos bedriften (fel paragraf 13, minst 5 aar).
--
-- Maalt i .sql-filene 03.12.2026 (ikke i databasen - den kan ikke ses fra lopet):
--
--   STOPPER slettingen i dag (fremmednokkel uten "on delete", altsaa NO ACTION):
--     romtegner_projects.user_id        -> auth.users   (alle som har laget et prosjekt)
--     warranty_certificates.created_by  -> auth.users   (alle som har laget et garantibevis)
--     claims.created_by / approved_by   -> auth.users
--     feedback.user_id                  -> auth.users
--     org_invitations.invited_by        -> auth.users
--     profiles.approved_by              -> auth.users   (den som har godkjent andre brukere)
--   Disse blir SET NULL her. Raden blir staaende, koblingen til brukeren blir tom.
--
--   SKAL slettes sammen med brukeren (CASCADE, urort her):
--     profiles.id                       -> auth.users
--     organization_members.user_id      -> auth.users
--     room_type_defaults.user_id        -> auth.users   (brukerens egne W/m2-valg)
--
--   Ingen fremmednokkel (bare en uuid, ingenting skjer, urort her):
--     kundelenker.created_by, project_shares.created_by, project_org_status.updated_by,
--     organization_supplier_access.granted_by, organizations.created_by_user,
--     organizations.customer_request_decided_by, romtegner_projects.locked_by
--
-- SLIK VIRKER DEN
-- Gaar gjennom ALLE fremmednokler i skjemaet public som peker paa auth.users eller
-- public.profiles (ogsaa slike som ikke staar i noen fil), og:
--   * NO ACTION / RESTRICT  -> SET NULL   (ellers stopper den slettingen)
--   * CASCADE paa en tabell bedriften skal beholde -> SET NULL (ellers slettes raden)
--   * de tre som skal vaere CASCADE (lista over) rores ikke
--   * annen CASCADE: rores ikke, bare meldt (NOTICE)
--   * kolonne som er NOT NULL: kan ikke bli SET NULL. Rores ikke, meldt som ADVARSEL.
-- Navnet paa fremmednokkelen beholdes.
--
-- ROLLBACK (bare hvis noe maa tilbake; setter NO ACTION som for):
--   alter table romtegner_projects drop constraint romtegner_projects_user_id_fkey,
--     add constraint romtegner_projects_user_id_fkey foreign key (user_id) references auth.users(id);
--   (samme monster for de andre; navnene staar i NOTICE-linjene og i kontrollsporringen nederst)
-- ============================================================================

do $$
declare
  c record;
  -- Skal slettes sammen med brukeren:
  v_cascade_ok text[] := array[
    'profiles.id',
    'organization_members.user_id',
    'room_type_defaults.user_id'
  ];
  -- Skal bli hos bedriften, uansett hva fremmednokkelen sier i dag:
  v_behold text[] := array[
    'romtegner_projects', 'project_versions',
    'warranty_certificates', 'certificate_products', 'measurements', 'certificate_photos',
    'claims', 'claim_events', 'claim_photos',
    'customers', 'contacts', 'erp_customers',
    'kundelenker', 'project_shares', 'project_org_status',
    'organizations', 'org_invitations', 'feedback'
  ];
  v_endret int := 0;
begin
  for c in
    select con.conname                         as navn,
           con.conrelid::regclass::text        as tabell,
           rel.relname::text                   as tabellnavn,
           att.attname::text                   as kolonne,
           att.attnotnull                      as ikke_null,
           con.confdeltype::text               as ved_sletting,
           con.confrelid::regclass::text       as peker_paa,
           fatt.attname::text                  as peker_kolonne
    from pg_constraint con
    join pg_class      rel  on rel.oid = con.conrelid
    join pg_namespace  ns   on ns.oid = rel.relnamespace
    join pg_attribute  att  on att.attrelid = con.conrelid  and att.attnum = con.conkey[1]
    join pg_attribute  fatt on fatt.attrelid = con.confrelid and fatt.attnum = con.confkey[1]
    where con.contype = 'f'
      and ns.nspname = 'public'
      and array_length(con.conkey, 1) = 1
      and (con.confrelid = 'auth.users'::regclass
           or con.confrelid = to_regclass('public.profiles'))
    order by rel.relname, att.attname
  loop
    -- Skal vaere cascade: urort.
    if (c.tabellnavn || '.' || c.kolonne) = any (v_cascade_ok) then
      continue;
    end if;

    -- Er alt set null: ingenting aa gjore (andre kjoring ender her).
    if c.ved_sletting = 'n' then
      continue;
    end if;

    -- Cascade paa en tabell vi ikke kjenner: ikke gjett. Meld fra.
    if c.ved_sletting = 'c' and not (c.tabellnavn = any (v_behold)) then
      raise notice '252: %.% er CASCADE (raden slettes med brukeren). Urort. Sjekk om det er riktig.',
        c.tabell, c.kolonne;
      continue;
    end if;

    -- NOT NULL kan ikke bli set null.
    if c.ikke_null then
      raise warning '252: %.% er NOT NULL og %. Urort. Denne maa loses for haand.',
        c.tabell, c.kolonne,
        case c.ved_sletting when 'c' then 'CASCADE (raden slettes med brukeren)'
                            else 'stopper sletting av brukeren' end;
      continue;
    end if;

    execute format('alter table %s drop constraint %I', c.tabell, c.navn);
    execute format('alter table %s add constraint %I foreign key (%I) references %s (%I) on delete set null',
                   c.tabell, c.navn, c.kolonne, c.peker_paa, c.peker_kolonne);
    v_endret := v_endret + 1;
    raise notice '252: %.% (%) -> ON DELETE SET NULL', c.tabell, c.kolonne, c.navn;
  end loop;

  raise notice '252: % fremmednokler endret.', v_endret;
end $$;


-- ============================================================================
-- KONTROLL (les resultatet etter kjoring)
-- ----------------------------------------------------------------------------
-- Alle fremmednokler som peker paa auth.users eller public.profiles, ogsaa utenfor
-- public (f.eks. storage.objects). Forventet:
--   * de tre i "SKAL slettes"-lista: cascade
--   * alt annet i public: set null
--   * INGEN rad med "STOPPER sletting". Staar det en slik rad i et annet skjema
--     (eldre Supabase-prosjekter hadde storage.objects.owner -> auth.users), kan en
--     bruker som har lastet opp filer ikke slettes for den er lost. Si fra, ikke
--     endre storage-skjemaet for haand.
-- ============================================================================
select ns.nspname                        as skjema,
       rel.relname                       as tabell,
       att.attname                       as kolonne,
       con.conname                       as fremmednokkel,
       con.confrelid::regclass::text     as peker_paa,
       case con.confdeltype
         when 'a' then 'no action - STOPPER sletting'
         when 'r' then 'restrict - STOPPER sletting'
         when 'c' then 'cascade - raden slettes'
         when 'n' then 'set null'
         when 'd' then 'set default'
       end                               as ved_sletting
from pg_constraint con
join pg_class      rel on rel.oid = con.conrelid
join pg_namespace  ns  on ns.oid = rel.relnamespace
join pg_attribute  att on att.attrelid = con.conrelid and att.attnum = con.conkey[1]
where con.contype = 'f'
  and ns.nspname <> 'auth'
  and (con.confrelid = 'auth.users'::regclass
       or con.confrelid = to_regclass('public.profiles'))
order by 1, 2, 3;
