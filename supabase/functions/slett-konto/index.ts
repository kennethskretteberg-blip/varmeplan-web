// ============================================================================
// Supabase Edge Function: slett-konto   (252, løp 246 — montørappen klar for App Store)
// ----------------------------------------------------------------------------
// Brukeren sletter sin egen konto. Kalles fra montørappen (253): Mer → Profil → Slett konto.
//
// Kenneths beslutning 02.12.2026: innlogging, profil og medlemskap slettes. Garantibevis,
// bilder, signatur og prosjekter BLIR hos bedriften (fel § 13: installatøren oppbevarer
// dokumentasjonen i minst 5 år). Navnet på et signert bevis blir stående.
// 03.12.2026 (258, spørsmål 36 i løp 246): invitasjoner til e-posten (org_invitations) slettes også.
//
// Kall:  POST, Authorization: Bearer <brukerens JWT>. Ingen body. Funksjonen tar ALDRI imot
//        en bruker-id — den sletter den JWT-en tilhører, og ingen andre.
// Svar:  200 { ok: true }
//        401 { ok: false, melding }   ikke innlogget
//        403 { ok: false, melding }   superadmin slettes ikke her
//        409 { ok: false, melding }   eneste administrator i en bedrift med andre medlemmer
//        500 { ok: false, melding }   databasen eller Auth sa nei — ingenting er endret
//        `melding` er alltid norsk og kan vises rett til brukeren.
//        supabase-js: ved 4xx/5xx ligger svaret i `error.context` → `await error.context.json()`.
//
// Deploy:  supabase functions deploy slett-konto
// Secrets: INGEN egne. SUPABASE_URL og SUPABASE_SERVICE_ROLE_KEY er innebygd i kjøretiden.
// FØR deploy: kjør supabase-migration-252-slett-konto.sql. Uten den stopper databasen
//        slettingen for alle som har laget et prosjekt eller et garantibevis (500, ingenting endret).
//
// Reglene og rekkefølgen står i logikk.ts (testet i logikk.test.mjs). Denne fila er bare
// koblingen til Supabase.
//
// ⚠ Authorization leses eksplisitt (samme grunn som opprett-kundebruker): `verify_jwt` er ikke
//   et vern, fordi anon-nøkkelen er en gyldig JWT. Brukeren verifiseres med auth.getUser(jwt).
// ⚠ Logger aldri e-post eller navn. Loggen får bare faste ord, statuskode og feilkode.
// ============================================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { type Lager, slettKonto, MELDING } from "./logikk.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status, headers: { ...cors, "Content-Type": "application/json" },
  });
}

// Feil fra databasen/Auth: bare kode og status i loggen, aldri meldingsteksten.
function kast(hva: string, err: { code?: string; status?: number } | null) {
  if (!err) return;
  console.error("slett-konto:", hva, "status", err.status ?? "-", "kode", err.code ?? "-");
  throw new Error(hva);
}

// deno-lint-ignore no-explicit-any
function lagLager(db: any): Lager {
  return {
    async hentBruker(jwt) {
      const { data } = await db.auth.getUser(jwt);
      const u = data?.user;
      if (!u) return null;
      const meta = u.app_metadata as Record<string, unknown> | undefined;
      return { id: u.id, superadmin: meta?.is_superadmin === true, epost: u.email ?? null };
    },
    async hentMedlemskap(userId) {
      const { data, error } = await db.from("organization_members")
        .select("org_id, role").eq("user_id", userId);
      kast("les medlemskap", error);
      return data || [];
    },
    async hentMedlemmer(orgId) {
      const { data, error } = await db.from("organization_members")
        .select("user_id, role").eq("org_id", orgId);
      kast("les medlemmer", error);
      return data || [];
    },
    async hentOrgNavn(orgId) {
      const { data } = await db.from("organizations").select("name").eq("id", orgId).maybeSingle();
      return data?.name ?? null;
    },
    async slettAuthBruker(userId) {
      const { error } = await db.auth.admin.deleteUser(userId);
      kast("slett i Auth", error);
    },
    async fjernMedlemskap(userId) {
      const { error } = await db.from("organization_members").delete().eq("user_id", userId);
      kast("fjern medlemskap", error);
    },
    async fjernProfil(userId) {
      const { error } = await db.from("profiles").delete().eq("id", userId);
      kast("fjern profil", error);
    },
    // Prosjektlåsen (060) har ingen fremmednøkkel, og locked_by_name er et navn. Slipp den.
    async slippLaaser(userId) {
      const { error } = await db.from("romtegner_projects")
        .update({ locked_by: null, locked_by_name: null, locked_at: null, lock_seen_at: null, lock_session: null })
        .eq("locked_by", userId);
      kast("slipp låser", error);
    },
    // (258) Invitasjoner til e-posten. Databasen leter romslig (ilike med % rundt, så rader
    // med store bokstaver eller mellomrom foran/bak kommer med); logikk.ts avgjør hvilke som
    // er NØYAKTIG samme e-post, og bare de slettes — på id.
    async hentInvitasjoner(epost) {
      const monster = "%" + epost.replace(/[\\%_]/g, (t: string) => "\\" + t) + "%";
      const { data, error } = await db.from("org_invitations")
        .select("id, email").ilike("email", monster);
      kast("les invitasjoner", error);
      return data || [];
    },
    async slettInvitasjoner(ider) {
      if (!ider.length) return;
      const { error } = await db.from("org_invitations").delete().in("id", ider);
      kast("slett invitasjoner", error);
    },
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ ok: false, melding: "POST kreves." }, 405);

  try {
    const db = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );
    const auth = req.headers.get("Authorization") || "";
    const jwt = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";

    const svar = await slettKonto(jwt, lagLager(db), (ord) => console.log("slett-konto:", ord));
    return json(svar.body, svar.status);
  } catch (_err) {
    console.error("slett-konto: uventet feil");
    return json({ ok: false, melding: MELDING.feil }, 500);
  }
});
