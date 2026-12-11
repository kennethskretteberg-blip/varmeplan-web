-- ============================================================================
-- 291 - SENDT GARANTIBEVIS: logg over sendinger til kunden (certificate_sends)
-- ============================================================================
-- Kjores for haand i Supabase SQL Editor. Lim inn HELE fila og trykk Run.
-- Kan kjores flere ganger uten skade. ADDITIV: ny tabell, ingen endring i andre tabeller,
-- sletter ingen rader.
--
-- HVORFOR
--   Edge Function send-garantibevis (291) sender det signerte garantibeviset (PDF) til
--   sluttkunden. Hver sending logges her, saa appen kan vise "Sendt til kunden 11.12.".
--   Loggen har tid, bevis, bedrift, hvem som sendte, ANTALL mottakere og om montoren fikk
--   kopi. Den har ALDRI e-postadressene.
--
-- TILGANG (RLS)
--   Lese:      den som kan lese beviset (samme regler som warranty_certificates: egen
--              bedrift, leverandor for egne produkter, superadmin). Sporringen inne i regelen
--              gaar gjennom RLS paa warranty_certificates.
--   Skrive:    bare en rad for et SIGNERT bevis brukeren kan lese, med sent_by = brukeren selv
--              og sent_at = naa (+/- 2 minutter). Funksjonen skriver med brukerens tilgang,
--              ikke med service_role.
--   Endre/slette: ingen regler -> ingen. Raden forsvinner naar beviset slettes (cascade).
--   sent_by -> auth.users er "on delete set null", saa loggen stopper aldri sletting av en
--   konto (252).
--
-- UTEN DENNE FILA sendes e-posten likevel; funksjonen svarer da "logget: false".
--
-- ----------------------------------------------------------------------------
-- TILBAKERULLING (fjern "--" og kjor). Sletter loggen.
-- ----------------------------------------------------------------------------
--   drop table if exists public.certificate_sends;
-- ============================================================================

create table if not exists public.certificate_sends (
  id              uuid primary key default gen_random_uuid(),
  certificate_id  uuid not null references public.warranty_certificates(id) on delete cascade,
  org_id          uuid not null references public.organizations(id) on delete cascade,
  sent_by         uuid references auth.users(id) on delete set null,
  sent_at         timestamptz not null default now(),
  recipient_count smallint not null check (recipient_count between 1 and 3),
  copy_to_me      boolean not null default false
);

comment on table public.certificate_sends is
  '291: garantibevis sendt til sluttkunden (Edge Function send-garantibevis). Ingen e-postadresser.';
comment on column public.certificate_sends.recipient_count is
  'Antall mottakere (1-3), uten kopien til montoren. Adressene lagres ikke.';

create index if not exists idx_certificate_sends_cert
  on public.certificate_sends (certificate_id, sent_at desc);

alter table public.certificate_sends enable row level security;

revoke all on public.certificate_sends from anon;
grant select, insert on public.certificate_sends to authenticated;

drop policy if exists "Les sendinger med tilgang til beviset" on public.certificate_sends;
create policy "Les sendinger med tilgang til beviset" on public.certificate_sends
  for select to authenticated
  using (
    exists (select 1 from public.warranty_certificates w where w.id = certificate_sends.certificate_id)
  );

drop policy if exists "Logg egen sending av signert bevis" on public.certificate_sends;
create policy "Logg egen sending av signert bevis" on public.certificate_sends
  for insert to authenticated
  with check (
    sent_by = auth.uid()
    and sent_at between now() - interval '2 minutes' and now() + interval '2 minutes'
    and exists (
      select 1 from public.warranty_certificates w
      where w.id = certificate_sends.certificate_id
        and w.org_id = certificate_sends.org_id
        and w.status = 'signed'
    )
  );

-- --- KONTROLL (resultatet etter Run) ----------------------------------------
-- Forventet: tabell = 1, rls = true, regler = 2, anon_kan_lese = false,
--            blokkerer_sletting_av_bruker = 0.
select
  (select count(*) from information_schema.tables
     where table_schema = 'public' and table_name = 'certificate_sends')            as tabell,
  (select relrowsecurity from pg_class where oid = 'public.certificate_sends'::regclass) as rls,
  (select count(*) from pg_policies
     where schemaname = 'public' and tablename = 'certificate_sends')               as regler,
  has_table_privilege('anon', 'public.certificate_sends', 'select')                as anon_kan_lese,
  (select count(*) from pg_constraint
     where conrelid = 'public.certificate_sends'::regclass and contype = 'f'
       and confrelid = 'auth.users'::regclass and confdeltype in ('a','r'))         as blokkerer_sletting_av_bruker;
