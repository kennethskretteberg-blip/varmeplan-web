// ============================================================================
// send-garantibevis · logikken (291, løp 281)
// ----------------------------------------------------------------------------
// Ren funksjon uten Supabase, Deno eller nett. Alt den trenger fra omverdenen kommer inn
// som `Lager`. index.ts lager et ekte `Lager`; logikk.test.mjs lager et falskt. Fila bruker
// bare TypeScript som kan strykes rett av (typer), så Node kjører den direkte:
//   node --test supabase/functions/send-garantibevis/logikk.test.mjs
//
// Reglene, i denne rekkefølgen:
//  1. Innlogget: brukeren kommer fra JWT-en og fra ingenting annet (401).
//  2. Inndata: certificateId er en uuid; `to` er én adresse eller en liste med 1–3 gyldige
//     adresser (like adresser telles én gang); copyToMe er true/false (400).
//  3. Tilgang: beviset leses med BRUKERENS EGEN tilgang (RLS). Ser brukeren det ikke, er svaret
//     det samme som når det ikke finnes (404) — funksjonen forteller ikke at et bevis finnes.
//  4. Bare signerte bevis (status 'signed') kan sendes (409).
//  5. Høyst MAKS_PER_DOGN sendinger per bevis siste 24 timer (429). Tallet leses fra loggen med
//     brukerens tilgang; kan det ikke leses (migrasjon 291 ikke kjørt), stopper det ikke sendingen.
//  6. Først NÅ hentes PDF-en (index.ts: service_role, bare her). Ingen PDF → 404.
//  7. E-posten sendes (svar-til = montørens e-post; kopi til montøren som bcc når copyToMe).
//     Feiler sendingen → 502, ingenting logges.
//  8. Sendingen logges (tid, bevis, antall mottakere — aldri adressene) med brukerens tilgang.
//     Feiler loggen, er svaret likevel ok (e-posten ER sendt): `logget: false`.
//  9. Ingenting her logger e-postadresser eller navn. `logg` får bare faste ord og tall.
// ============================================================================

export const MAKS_MOTTAKERE = 3;
export const MAKS_PER_DOGN = 10;

export const MELDING = {
  ikkeInnlogget: "Du må være logget inn for å sende garantibeviset.",
  ugyldigBevis: "Fant ikke garantibeviset.",
  ingenMottaker: "Skriv inn e-postadressen til kunden.",
  ugyldigAdresse: (a: string) => `«${a}» er ikke en gyldig e-postadresse.`,
  forMange: `Du kan sende til høyst ${MAKS_MOTTAKERE} adresser.`,
  ikkeTilgang: "Fant ikke garantibeviset, eller du har ikke tilgang til det.",
  ikkeSignert: "Garantibeviset må være signert før det kan sendes.",
  forOfte: "Garantibeviset er sendt mange ganger i dag. Prøv igjen i morgen.",
  ingenPdf: "Fant ingen PDF for dette garantibeviset. Åpne beviset og lag PDF-en på nytt.",
  ingenEgenEpost: "Fant ikke e-postadressen din. Logg inn på nytt og prøv igjen.",
  sendingFeilet: "E-posten kunne ikke sendes. Prøv igjen senere.",
  feil: "Noe gikk galt. Prøv igjen senere.",
};

export type Bruker = { id: string; epost: string | null };

/** Bevisraden slik brukeren selv kan lese den (RLS). */
export type Bevis = {
  id: string;
  org_id: string;
  status: string | null;
  project_address?: string | null;
  customer_address?: string | null;
  customer_name?: string | null;
  room_name?: string | null;
  installer_company?: string | null;
  signed_at?: string | null;
};

export type Pdf = { filnavn: string; base64: string };

export type Epost = {
  to: string[];
  bcc: string[];
  replyTo: string;
  subject: string;
  text: string;
  html: string;
  vedlegg: Pdf;
};

export type LoggRad = {
  certificate_id: string;
  org_id: string;
  sent_by: string;
  recipient_count: number;
  copy_to_me: boolean;
};

export interface Lager {
  /** Brukeren JWT-en tilhører, eller null når den ikke er gyldig. */
  hentBruker(jwt: string): Promise<Bruker | null>;
  /** Beviset med brukerens egen tilgang. null = finnes ikke ELLER ingen tilgang. */
  hentBevis(jwt: string, certificateId: string): Promise<Bevis | null>;
  /** Antall sendinger av beviset etter `siden` (ISO), med brukerens tilgang. Kan kaste. */
  tellSendinger(jwt: string, certificateId: string, siden: string): Promise<number>;
  /** PDF-en i mappa `<org>/<bevis>/` (den nyeste). null = ingen. KUN etter tilgangssjekken. */
  hentPdf(orgId: string, certificateId: string): Promise<Pdf | null>;
  /** Sender e-posten. Kaster når det ikke går. */
  send(epost: Epost): Promise<void>;
  /** Skriver sendingen i loggen, med brukerens tilgang. Kaster når det ikke går. */
  loggSending(jwt: string, rad: LoggRad): Promise<void>;
  /** Klokka (kan settes i testen). */
  naa(): Date;
}

export type Svar = {
  status: number;
  body:
    | { ok: true; sentAt: string; mottakere: number; kopiTilMeg: boolean; logget: boolean }
    | { ok: false; melding: string };
};

const avslag = (status: number, melding: string): Svar => ({ status, body: { ok: false, melding } });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Gyldig e-postadresse: én @, en punktum i domenet, ingen mellomrom, komma, semikolon,
 * vinkelparenteser, anførselstegn eller linjeskift (ingen vei til å legge inn ekstra mottakere
 * eller hoder). Høyst 254 tegn.
 */
export function gyldigEpost(a: unknown): boolean {
  if (typeof a !== "string") return false;
  const s = a.trim();
  if (s.length < 6 || s.length > 254) return false;
  return /^[^\s@<>()\[\],;:"\\]+@[^\s@<>()\[\],;:"\\]+\.[^\s@<>()\[\],;:"\\.]{2,}$/.test(s) &&
    !/\.\./.test(s) && !s.split("@")[1].startsWith(".");
}

export const normEpost = (e: unknown) => String(e ?? "").trim().toLowerCase();

/** `to` → liste uten like adresser, eller en feilmelding. */
export function lesMottakere(to: unknown): { liste: string[] } | { melding: string } {
  const ra = Array.isArray(to) ? to : (to == null ? [] : [to]);
  const liste: string[] = [];
  for (const a of ra) {
    if (typeof a === "string" && a.trim() === "") continue;
    if (!gyldigEpost(a)) return { melding: MELDING.ugyldigAdresse(String(a ?? "").trim().slice(0, 80)) };
    const s = String(a).trim();
    if (!liste.some((x) => normEpost(x) === normEpost(s))) liste.push(s);
  }
  if (liste.length === 0) return { melding: MELDING.ingenMottaker };
  if (liste.length > MAKS_MOTTAKERE) return { melding: MELDING.forMange };
  return { liste };
}

/** dd.mm.åååå i norsk tid. */
export function norskDato(iso: string | null | undefined, reserve: Date): string {
  const d = iso ? new Date(iso) : reserve;
  const t = Number.isNaN(d.getTime()) ? reserve : d;
  const del = new Intl.DateTimeFormat("nb-NO", {
    timeZone: "Europe/Oslo", day: "2-digit", month: "2-digit", year: "numeric",
  }).formatToParts(t);
  const f = (typ: string) => del.find((p) => p.type === typ)?.value ?? "";
  return `${f("day")}.${f("month")}.${f("year")}`;
}

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

/** Én linje: ingen linjeskift (emnet er et e-posthode). */
const enLinje = (s: unknown) => String(s ?? "").replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();

/** Anleggsadressen: sluttkundens adresse (der varmen er montert), ellers prosjektets. */
export function anleggsadresse(b: Bevis): string {
  return enLinje(b.customer_address) || enLinje(b.project_address);
}

/**
 * Emne og tekst. Ingen leverandørnavn: bare bedriften som monterte (installer_company),
 * datoen, rommet og adressen.
 */
export function lagEpost(b: Bevis, naa: Date): { subject: string; text: string; html: string } {
  const adresse = anleggsadresse(b);
  const bedrift = enLinje(b.installer_company) || "Installatøren";
  const dato = norskDato(b.signed_at, naa);
  const rom = enLinje(b.room_name);
  const navn = enLinje(b.customer_name);

  const subject = adresse ? `Garantibevis – ${adresse}` : "Garantibevis";
  const hvor = [rom, adresse].filter(Boolean).join(", ");

  const linjer = [
    navn ? `Hei ${navn},` : "Hei,",
    "",
    `${bedrift} har montert elektrisk varme${hvor ? ` (${hvor})` : ""}. Garantibeviset er signert ${dato} og ligger ved som PDF.`,
    "",
    "Ta vare på garantibeviset. Du trenger det hvis det blir feil på anlegget, og det bør følge boligen hvis den selges.",
    "",
    `Har du spørsmål, kan du svare på denne e-posten. Svaret går til ${bedrift}.`,
    "",
    "Hilsen",
    bedrift,
  ];
  const text = linjer.join("\n");

  const html = `<!doctype html><meta charset="utf-8">
<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#16324F;max-width:560px">
<p>${navn ? `Hei ${esc(navn)},` : "Hei,"}</p>
<p>${esc(bedrift)} har montert elektrisk varme${hvor ? ` (${esc(hvor)})` : ""}. Garantibeviset er signert ${esc(dato)} og ligger ved som PDF.</p>
<p><b>Ta vare på garantibeviset.</b> Du trenger det hvis det blir feil på anlegget, og det bør følge boligen hvis den selges.</p>
<p>Har du spørsmål, kan du svare på denne e-posten. Svaret går til ${esc(bedrift)}.</p>
<p>Hilsen<br>${esc(bedrift)}</p>
</div>`;
  return { subject, text, html };
}

export async function sendGarantibevis(
  jwt: string,
  inn: unknown,
  lager: Lager,
  logg: (ord: string) => void = () => {},
): Promise<Svar> {
  // 1. Innlogget
  if (!jwt) return avslag(401, MELDING.ikkeInnlogget);
  let bruker: Bruker | null = null;
  try { bruker = await lager.hentBruker(jwt); } catch { bruker = null; }
  if (!bruker || !bruker.id) return avslag(401, MELDING.ikkeInnlogget);

  // 2. Inndata
  const body = (inn && typeof inn === "object" ? inn : {}) as Record<string, unknown>;
  const certificateId = typeof body.certificateId === "string" ? body.certificateId.trim() : "";
  if (!UUID.test(certificateId)) return avslag(400, MELDING.ugyldigBevis);
  const m = lesMottakere(body.to);
  if ("melding" in m) { logg("avvist: mottakere"); return avslag(400, m.melding); }
  if (body.copyToMe != null && typeof body.copyToMe !== "boolean") return avslag(400, MELDING.feil);
  const kopiTilMeg = body.copyToMe === true;

  const egen = normEpost(bruker.epost);
  if (!gyldigEpost(egen)) { logg("avvist: brukeren mangler e-post"); return avslag(400, MELDING.ingenEgenEpost); }

  // 3. Tilgang — med brukerens egen tilgang
  let bevis: Bevis | null = null;
  try { bevis = await lager.hentBevis(jwt, certificateId); } catch {
    logg("feil: beviset kunne ikke leses");
    return avslag(500, MELDING.feil);
  }
  if (!bevis || bevis.id !== certificateId || !bevis.org_id) {
    logg("avvist: ingen tilgang");
    return avslag(404, MELDING.ikkeTilgang);
  }

  // 4. Bare signerte
  if (String(bevis.status || "").toLowerCase() !== "signed") {
    logg("avvist: ikke signert");
    return avslag(409, MELDING.ikkeSignert);
  }

  // 5. Ikke for ofte
  const naa = lager.naa();
  try {
    const siden = new Date(naa.getTime() - 24 * 3600 * 1000).toISOString();
    const antall = await lager.tellSendinger(jwt, certificateId, siden);
    if (antall >= MAKS_PER_DOGN) { logg("avvist: for ofte"); return avslag(429, MELDING.forOfte); }
  } catch {
    logg("loggen kunne ikke leses (telles ikke)");
  }

  // 6. PDF-en — først nå
  let pdf: Pdf | null = null;
  try { pdf = await lager.hentPdf(bevis.org_id, bevis.id); } catch {
    logg("feil: PDF kunne ikke hentes");
    return avslag(500, MELDING.feil);
  }
  if (!pdf || !pdf.base64) { logg("avvist: ingen PDF"); return avslag(404, MELDING.ingenPdf); }

  // 7. Send
  const { subject, text, html } = lagEpost(bevis, naa);
  const kopi = kopiTilMeg && !m.liste.some((a) => normEpost(a) === egen) ? [egen] : [];
  try {
    await lager.send({ to: m.liste, bcc: kopi, replyTo: egen, subject, text, html, vedlegg: pdf });
  } catch {
    logg("feil: e-posten ble ikke sendt");
    return avslag(502, MELDING.sendingFeilet);
  }

  // 8. Logg
  let logget = true;
  try {
    await lager.loggSending(jwt, {
      certificate_id: bevis.id,
      org_id: bevis.org_id,
      sent_by: bruker.id,
      recipient_count: m.liste.length,
      copy_to_me: kopiTilMeg,
    });
  } catch {
    logget = false;
    logg("sendt, men loggen feilet");
  }

  logg(`sendt: ${m.liste.length} mottaker(e)${kopiTilMeg ? " + kopi" : ""}`);
  return {
    status: 200,
    body: { ok: true, sentAt: naa.toISOString(), mottakere: m.liste.length, kopiTilMeg, logget },
  };
}
