// ============================================================================
// Supabase Edge Function: send-garantibevis   (291, løp 281 — montørappen etter TestFlight)
// ----------------------------------------------------------------------------
// Montøren sender det signerte garantibeviset (PDF) til sluttkunden fra appen (292).
// Kjent svakhet 12 i lop-246-app-store/TIL-KENNETH.md.
//
// Kall:  POST, Authorization: Bearer <brukerens JWT>
//        { certificateId: "<uuid>", to: "kunde@eksempel.no" | ["a@x.no", "b@y.no"], copyToMe: true }
// Svar:  200 { ok: true, sentAt, mottakere, kopiTilMeg, logget }
//            logget: false = e-posten ER sendt, men loggen (migrasjon 291) kunne ikke skrives.
//        400 { ok: false, melding }   ugyldig bevis-id, ingen/ugyldig adresse, mer enn 3 mottakere
//        401 { ok: false, melding }   ikke innlogget
//        404 { ok: false, melding }   finnes ikke / ingen tilgang (samme svar), eller ingen PDF
//        409 { ok: false, melding }   beviset er ikke signert
//        429 { ok: false, melding }   sendt 10 ganger siste døgn
//        500 / 502 { ok: false, melding }  feil / e-posten ble ikke sendt
//        `melding` er alltid norsk og kan vises rett til brukeren.
//        supabase-js: ved 4xx/5xx ligger svaret i `error.context` → `await error.context.json()`.
//
// TILGANG (viktig):
//   * Beviset leses med BRUKERENS egen tilgang (anon-nøkkel + brukerens JWT → RLS). Det er
//     reglene på warranty_certificates som avgjør om brukeren får sende.
//   * service_role brukes BARE i `hentPdf`, til å liste mappa og laste ned PDF-en fra bøtta
//     `documentation` — og bare etter at tilgangen og signaturen er sjekket (logikk.ts).
//   * Loggen (certificate_sends) skrives og leses med brukerens tilgang (RLS i migrasjon 291).
//   * Authorization leses eksplisitt: `verify_jwt` er ikke et vern, fordi anon-nøkkelen er en
//     gyldig JWT. Brukeren verifiseres med auth.getUser(jwt).
//
// Deploy:  supabase functions deploy send-garantibevis --project-ref nhzhffertfqdeslhzyxx
// Secrets: RESEND_API_KEY, FROM_EMAIL (finnes, bekreftet 03.11.2026). SUPABASE_URL,
//          SUPABASE_ANON_KEY og SUPABASE_SERVICE_ROLE_KEY er innebygd i kjøretiden.
// FØR deploy (anbefalt): supabase-migration-291-sendt-garantibevis.sql. Uten den sendes e-posten
//          likevel, men svaret har `logget: false` og «Sendt til kunden» kan ikke vises.
//
// Reglene og rekkefølgen står i logikk.ts (testet i logikk.test.mjs). Denne fila er bare
// koblingen til Supabase og Resend.
// ⚠ Logger aldri e-postadresser eller navn. Loggen får bare faste ord, tall og feilkoder.
// ============================================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { type Lager, type Pdf, MELDING, sendGarantibevis } from "./logikk.ts";

const BOTTE = "documentation";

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

function kast(hva: string, err: { code?: string; status?: number; statusCode?: string } | null) {
  if (!err) return;
  console.error("send-garantibevis:", hva, "status", err.status ?? err.statusCode ?? "-", "kode", err.code ?? "-");
  throw new Error(hva);
}

function tilBase64(bytes: Uint8Array): string {
  let s = "";
  const bit = 0x8000;
  for (let i = 0; i < bytes.length; i += bit) {
    s += String.fromCharCode(...bytes.subarray(i, i + bit));
  }
  return btoa(s);
}

const URL_ = () => Deno.env.get("SUPABASE_URL")!;

/** Klient med BRUKERENS tilgang (RLS gjelder). */
function brukerKlient(jwt: string) {
  return createClient(URL_(), Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: `Bearer ${jwt}` } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/** service_role — brukes BARE i hentPdf. */
function filKlient() {
  return createClient(URL_(), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function lagLager(): Lager {
  // deno-lint-ignore no-explicit-any
  let bk: any = null;
  const bruker = (jwt: string) => (bk ??= brukerKlient(jwt));

  return {
    async hentBruker(jwt) {
      const { data } = await bruker(jwt).auth.getUser(jwt);
      const u = data?.user;
      return u ? { id: u.id, epost: u.email ?? null } : null;
    },
    async hentBevis(jwt, id) {
      const { data, error } = await bruker(jwt).from("warranty_certificates")
        .select("id, org_id, status, project_address, customer_address, customer_name, room_name, installer_company, signed_at")
        .eq("id", id).maybeSingle();
      kast("les bevis", error);
      return data ?? null;
    },
    async tellSendinger(jwt, id, siden) {
      const { count, error } = await bruker(jwt).from("certificate_sends")
        .select("id", { count: "exact", head: true })
        .eq("certificate_id", id).gte("sent_at", siden);
      kast("tell sendinger", error);
      return count ?? 0;
    },
    // Samme valg som appen (cloudFiles.ts, pdfPathFromListing): mappa <org>/<bevis>/, den nyeste
    // .pdf-fila. Appen og web gir PDF-en ulike navn, så mappa leses.
    async hentPdf(orgId, id): Promise<Pdf | null> {
      const fil = filKlient();
      const mappe = `${orgId}/${id}`;
      const { data: liste, error } = await fil.storage.from(BOTTE).list(mappe);
      kast("list mappe", error);
      const pdfer = (liste ?? []).filter((e: { name?: string }) =>
        typeof e?.name === "string" && e.name.toLowerCase().endsWith(".pdf"));
      if (!pdfer.length) return null;
      const tid = (e: { updated_at?: string; created_at?: string }) => {
        const t = Date.parse(e.updated_at ?? e.created_at ?? "");
        return Number.isNaN(t) ? 0 : t;
      };
      const nyest = [...pdfer].sort((a, b) => tid(b) - tid(a))[0];
      const { data: blob, error: le } = await fil.storage.from(BOTTE).download(`${mappe}/${nyest.name}`);
      kast("last ned PDF", le);
      if (!blob) return null;
      return { filnavn: nyest.name, base64: tilBase64(new Uint8Array(await blob.arrayBuffer())) };
    },
    async send(e) {
      const apiKey = Deno.env.get("RESEND_API_KEY");
      const from = Deno.env.get("FROM_EMAIL") ?? "Varmeplan <noreply@varmeplan.no>";
      if (!apiKey) throw new Error("RESEND_API_KEY mangler");
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({
          from,
          to: e.to,
          ...(e.bcc.length ? { bcc: e.bcc } : {}),
          reply_to: e.replyTo,
          subject: e.subject,
          text: e.text,
          html: e.html,
          attachments: [{ filename: e.vedlegg.filnavn, content: e.vedlegg.base64 }],
        }),
      });
      if (!res.ok) {
        console.error("send-garantibevis: Resend svarte", res.status);
        await res.body?.cancel();
        throw new Error("resend");
      }
      await res.body?.cancel();
    },
    async loggSending(jwt, rad) {
      const { error } = await bruker(jwt).from("certificate_sends").insert(rad);
      kast("skriv logg", error);
    },
    naa: () => new Date(),
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ ok: false, melding: "POST kreves." }, 405);

  try {
    const auth = req.headers.get("Authorization") || "";
    const jwt = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
    let inn: unknown = null;
    try { inn = await req.json(); } catch { inn = null; }

    const svar = await sendGarantibevis(jwt, inn, lagLager(), (ord) => console.log("send-garantibevis:", ord));
    return json(svar.body, svar.status);
  } catch (_err) {
    console.error("send-garantibevis: uventet feil");
    return json({ ok: false, melding: MELDING.feil }, 500);
  }
});
