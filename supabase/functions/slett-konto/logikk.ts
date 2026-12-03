// ============================================================================
// slett-konto · logikken (252)
// ----------------------------------------------------------------------------
// Ren funksjon uten Supabase, Deno eller nett. Alt den trenger fra omverdenen
// kommer inn som `Lager`. index.ts lager et ekte `Lager` (service-role);
// logikk.test.mjs lager et falskt. Fila bruker bare TypeScript som kan strykes
// rett av (typer), så Node kjører den direkte:
//   node --test supabase/functions/slett-konto/logikk.test.mjs
//
// Reglene:
//  1. Bare den innloggede brukeren slettes. Funksjonen tar ingen bruker-id inn;
//     id-en kommer fra JWT-en, og fra ingenting annet.
//  2. En superadmin slettes ikke her (se SPORSMAL 34 i lop 246).
//  3. Er brukeren eneste administrator (owner/admin) i en bedrift med andre
//     medlemmer, avvises slettingen. Er brukeren alene i bedriften, slettes kontoen;
//     bedriften og alt den eier blir staaende.
//  4. Auth-brukeren slettes FORST. Databasen fjerner da profil og medlemskap i
//     samme transaksjon (on delete cascade). Stopper databasen slettingen (en
//     fremmednokkel uten "set null", migrasjon 252 ikke kjort), er INGENTING endret,
//     og brukeren har fortsatt en konto som virker. Medlemskap og profil fjernes
//     saa en gang til for sikkerhets skyld (gjor ingenting naar cascade alt har tatt dem).
//  5. (258) Invitasjoner til brukerens e-post (org_invitations) slettes etter at brukeren
//     er borte. E-posten sammenlignes uten forskjell paa store og smaa bokstaver og uten
//     mellomrom foran/bak (`sammeEpost`). Lageret henter kandidater; HVILKE som slettes,
//     avgjores her. Feiler det, er svaret fortsatt ok (kontoen er slettet).
//  6. Ingenting her logger e-post eller navn. `logg` faar bare faste ord.
// ============================================================================

export const ADMIN_ROLLER = ["owner", "admin"];

export const MELDING = {
  ikkeInnlogget: "Du må være logget inn for å slette kontoen.",
  superadmin: "Denne kontoen kan ikke slettes her. Skriv til post@varmeplan.no.",
  feil: "Kontoen kunne ikke slettes. Prøv igjen senere, eller skriv til post@varmeplan.no.",
  enesteAdmin: (bedrift: string) =>
    `Du er eneste administrator i ${bedrift}. Gi en annen administratorrollen først, eller skriv til post@varmeplan.no.`,
};

export type Bruker = { id: string; superadmin: boolean; epost?: string | null };
export type Invitasjon = { id: string; email: string | null };
export type Medlemskap = { org_id: string; role: string };
export type Medlem = { user_id: string; role: string };

export interface Lager {
  /** Brukeren JWT-en tilhorer, eller null naar den ikke er gyldig. */
  hentBruker(jwt: string): Promise<Bruker | null>;
  /** Brukerens egne medlemskap. */
  hentMedlemskap(userId: string): Promise<Medlemskap[]>;
  /** Alle medlemmer i en bedrift (ogsaa brukeren selv). */
  hentMedlemmer(orgId: string): Promise<Medlem[]>;
  hentOrgNavn(orgId: string): Promise<string | null>;
  /** Sletter brukeren i Auth. Kaster naar det ikke gaar. */
  slettAuthBruker(userId: string): Promise<void>;
  /** Etter slettingen. Hver kan kaste; det stopper ikke svaret. */
  fjernMedlemskap(userId: string): Promise<void>;
  fjernProfil(userId: string): Promise<void>;
  slippLaaser(userId: string): Promise<void>;
  /** (258) Invitasjoner som KAN vaere til e-posten (gjerne for mange; logikken siler). */
  hentInvitasjoner(epost: string): Promise<Invitasjon[]>;
  /** (258) Sletter invitasjonene med disse id-ene, og ingen andre. */
  slettInvitasjoner(ider: string[]): Promise<void>;
}

export type Svar = { status: number; body: { ok: true } | { ok: false; melding: string } };

const erAdmin = (rolle: string) => ADMIN_ROLLER.includes(String(rolle || "").toLowerCase());

/**
 * Bedriften som stopper slettingen: brukeren er administrator der, ingen andre er det,
 * og det finnes andre medlemmer. null = ingenting stopper.
 */
export function finnSperre(
  userId: string,
  medlemskap: Medlemskap[],
  medlemmerPerOrg: Record<string, Medlem[]>,
): string | null {
  for (const m of medlemskap) {
    if (!erAdmin(m.role)) continue;
    const andre = (medlemmerPerOrg[m.org_id] || []).filter((x) => x.user_id !== userId);
    if (andre.length === 0) continue;            // alene i bedriften
    if (andre.some((x) => erAdmin(x.role))) continue; // en annen administrator finnes
    return m.org_id;
  }
  return null;
}

/** E-post slik den sammenlignes: uten mellomrom foran/bak, smaa bokstaver. */
export const normEpost = (e: unknown) => String(e ?? "").trim().toLowerCase();
export const sammeEpost = (a: unknown, b: unknown) => normEpost(a) !== "" && normEpost(a) === normEpost(b);

const avslag = (status: number, melding: string): Svar => ({ status, body: { ok: false, melding } });

export async function slettKonto(
  jwt: string,
  lager: Lager,
  logg: (ord: string) => void = () => {},
): Promise<Svar> {
  if (!jwt) return avslag(401, MELDING.ikkeInnlogget);

  let bruker: Bruker | null = null;
  try { bruker = await lager.hentBruker(jwt); } catch { bruker = null; }
  if (!bruker || !bruker.id) return avslag(401, MELDING.ikkeInnlogget);

  if (bruker.superadmin) { logg("avvist: superadmin"); return avslag(403, MELDING.superadmin); }

  // Kan ikke medlemskapene leses, vet vi ikke om brukeren er eneste administrator. Da slettes ingenting.
  let sperretOrg: string | null = null;
  try {
    const medlemskap = await lager.hentMedlemskap(bruker.id);
    const perOrg: Record<string, Medlem[]> = {};
    for (const m of medlemskap) {
      if (erAdmin(m.role)) perOrg[m.org_id] = await lager.hentMedlemmer(m.org_id);
    }
    sperretOrg = finnSperre(bruker.id, medlemskap, perOrg);
  } catch {
    logg("feil: medlemskap kunne ikke leses");
    return avslag(500, MELDING.feil);
  }

  if (sperretOrg) {
    let navn: string | null = null;
    try { navn = await lager.hentOrgNavn(sperretOrg); } catch { navn = null; }
    logg("avvist: eneste administrator");
    return avslag(409, MELDING.enesteAdmin(String(navn || "").trim() || "bedriften"));
  }

  try {
    await lager.slettAuthBruker(bruker.id);
  } catch {
    logg("feil: Auth slettet ikke brukeren (ingenting er endret)");
    return avslag(500, MELDING.feil);
  }

  // Brukeren er borte. Resten er rydding; en feil her endrer ikke svaret.
  const rydd: [string, () => Promise<void>][] = [
    ["medlemskap", () => lager.fjernMedlemskap(bruker!.id)],
    ["profil", () => lager.fjernProfil(bruker!.id)],
    ["laaser", () => lager.slippLaaser(bruker!.id)],
    ["invitasjoner", async () => {
      const epost = normEpost(bruker!.epost);
      if (!epost) return;                          // uten e-post finnes ingenting aa lete etter
      const ider = (await lager.hentInvitasjoner(epost))
        .filter((i) => i && i.id && sammeEpost(i.email, epost)).map((i) => i.id);
      if (ider.length) await lager.slettInvitasjoner(ider);
    }],
  ];
  for (const [hva, gjor] of rydd) {
    try { await gjor(); } catch { logg("rydding feilet: " + hva); }
  }

  logg("slettet");
  return { status: 200, body: { ok: true } };
}
