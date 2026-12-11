# Project: Varmeplan (Room Designer)

A browser-based engineering tool for designing electric heating systems in buildings.
Built for electricians and heating professionals. Internal/historical codename: Romtegner
(the app file was named `romtegner.html` until the 07.09.2026 rename to `index.html`).

---

# Git Workflow

- **NEVER create worktrees.** Always work directly in the main repo on the `main` branch.
- Do not create feature branches unless explicitly requested.
- Commit and push only when the user asks.

---

# Current Codebase

The entire application lives in a single HTML file:
- **App:** `index.html` (HTML + CSS + JS, all-in-one) — renamed from `romtegner.html` 07.09.2026
  so the app is served from `/`, not `/romtegner.html` (see `vercel.json` for the redirect).
- **Server:** `serve-varmeplan.js` (minimal Node.js static server, port 4000)
- **Backend:** Supabase (product catalog, project storage)
- **Karttjeneste:** `~/Code/varmeplan-roof` (FastAPI) — Kartverket-data. Klientlaget er `_roofApi`;
  **aldri direkte Kartverket-kall fra nettleseren** (nøkkel, CORS, caching og høflighetsgrenser
  bor i tjenesten). Kjøres lokalt på port 4100. Se `docs/kart-lag.md`.
- **Kartbakgrunn:** et vanlig `S.bgs`-objekt med `bg.geo` — altså ingen egen rendering-vei.
  **Kalibrer, roter, speilvend eller skaler aldri en geo-bakgrunn**: målestokken kommer fra
  georeferansen, og endres den, blir alle koordinater feil uten at noe ser galt ut
  (`_bgIsGeo(bg)` er sjekken).
- **No build step.** No npm, no bundler. Pure HTML/JS/CSS.
- **Launch config:** `.claude/launch.json` — start with preview server name `varmeplan`
- **Backup:** Claude config files are backed up in `docs/claude/` in the repo.

When modifying code, respect that this is a single-file architecture.
Do not split into multiple files unless explicitly requested.

Ny hurtigtast → ny rad i `_SHORTCUTS` (hurtigtast-panelet, `?`-tasten). Panelet er en manuell
liste, ikke lest fra tastehåndtererne selv — det finnes ingen automatisk sjekk som fanger en
glemt rad.

---

# Bibliotekene i vendor/ (264) — ingenting hentes fra andre nettsteder

supabase-js, xlsx, jspdf, clipper-lib, pdf.js, three og skriftene ligger i `vendor/` og serveres fra
samme adresse som appen. **Ny kode skal aldri laste skript, stilark eller skrifter fra jsDelivr, unpkg,
Google Fonts eller en annen CDN** — `_vendorRegressionTest264` og D9 i `_personvernRegressionTest251`
blir røde, og personvernerklæringen stemmer ikke lenger. `vendor/LES-MEG.md` har tabellen over hva som
ligger der og hvorfor.

- Versjonen står i **mappenavnet** (`vendor/jspdf-2.5.2/`). `vercel.json` gir `vendor/` ett års cache
  (`immutable`). **Endre derfor aldri en fil under `vendor/` — ny versjon er alltid en ny mappe.**
- `vendor/INNHOLD.json` har kilde, størrelse og sha256 for hver fil. Testen sammenligner.
- supabase-js er låst til en eksakt versjon (2.120.0). Skriv aldri `@2` eller «nyeste».
- Det er fortsatt ikke noe byggesteg. Filene er kopiert inn og byttes for hånd.

**Oppgradere et bibliotek for hånd** (eksempel: jspdf 2.5.2 → 2.6.0):
1. Les endringsloggen til biblioteket. Oppgrader ett bibliotek om gangen.
2. I `docs/264/probe/hent.mjs`: endre versjonen i `LISTA`, både i adressen og i mappenavnet
   (`jspdf-2.6.0/…`). For supabase-js: konstanten `SUPABASE`. For skriftene: ny mappe `fonts-2/`.
3. Kjør `node docs/264/probe/hent.mjs`. Den henter **alt** på nytt og skriver `vendor/INNHOLD.json`.
   `git status` skal bare vise den nye mappa og `INNHOLD.json` — er en annen fil endret, har kilden
   byttet innhold under samme versjon; stopp og finn ut hvorfor.
4. Bytt stien alle steder den står. Søk på det gamle mappenavnet (`grep -rn "jspdf-2.5.2" --include=*.html
   --include=*.js --include=*.md .`): `<script>`/`<link>` i `index.html` og `admin.html`, konstanten i
   koden (`_CBL_CLIPPER_URL`, `_loadBgPdf`, `THREE_VERSJON` i `varmeplan-3d.js`), lista `FILER` og
   versjonssjekkene i `_vendorRegressionTest264`, tabellen i `vendor/LES-MEG.md`, og fra 265: fillista i `sw.js`.
5. Slett den gamle mappa (`git rm -r vendor/jspdf-2.5.2`).
6. Kjør `_vendorRegressionTest264` og hele suiten. For jspdf, xlsx og pdf.js: lag PDF, Excel og legg inn en
   PDF som plantegning, og sammenlign med før (`docs/264/probe/maal.mjs` gjør alt dette og skriver hash).
7. three: OrbitControls må komme fra **samme** versjon som three (`hent.mjs` skriver om import-linja).
   pdf.js: `pdf.min.js` og `pdf.worker.min.js` må ha samme versjon.

Dev-tjeneren (`serve-varmeplan.js`) serverer `/vendor/` som filer eller 404, aldri `index.html`. En tjener
startet før 264 kjenner ikke `.woff2` og må startes på nytt (skriftene faller ellers tilbake på systemskrift).

---

# Core Design Philosophy

The system follows a deterministic, object-based CAD-like architecture.
All geometry is stored as objects in a world coordinate system (centimeters).
Rendering is always derived from state — no graphical data is stored as pixels.

---

# World Coordinate System

All geometry exists in world coordinates (cm).
Rendering to screen uses the transform function `w2s()` (world-to-screen).
Screen coordinates must never be stored in state.

---

# State Object (S)

The central state object `S` holds all project data. Key properties:

```
S.rooms        — array of room objects (polygon points, metadata)
S.strips       — array of heating foil strip objects
S.varmefolie   — foil placement settings (direction, startCorner, gapCm)
S.ui           — UI state (selections, mode, hover, etc.)
S.counters     — auto-increment IDs (nextStripId, etc.)
S.project      — project metadata (name, description)
```

All rendering and calculations derive from `S`. Push to undo stack with `pushUndo()` before mutations.

---

# Object Model — Heating Foil Strips

Heating foil strips are stored in `S.strips`.

Structure:
```
{
  id,            // unique auto-increment ID
  roomId,        // reference to parent room
  productId,     // reference to product in HEATING_PRODUCTS
  direction,     // 'v' (vertical) or 'h' (horizontal)
  pos_cm,        // position across the room (cm)
  start_cm,      // start position along the strip (cm)
  length_cm      // length of the strip (cm)
}
```

Product data (via `productId`) contains:
- width (mm / netto mm)
- power (W/m²)
- article number and name
- `min_gap_mm` — supplier-specific minimum gap between strips
- `min_wall_margin_mm` — supplier-specific minimum distance from walls

This enables automatic calculation of installed power, covered area, and material lists.

---

# Interactive Objects

Strips support full interaction:
- selection (stored in `S.ui.selectedStripIds`)
- hover
- move and resize
- grouping

Objects remain editable after placement.

---

# Rule System — Supplier-Aware Installation Rules

Installation rules are **supplier-specific** and defined per product.
Each product in the database can have:
- `min_gap_mm` — minimum gap between strips (e.g., 10mm for Cenika)
- `min_wall_margin_mm` — minimum distance from walls/obstacles (e.g., 25mm for Cenika)

Default values (applied at load time if missing from DB):
- `min_gap_mm = 10` (Cenika default)
- `min_wall_margin_mm = 25` (Cenika default)

**Central helper functions** (defined near `MARGIN_CM`):
- `_productMinGapCm(productId)` — supplier's minimum gap in cm
- `_productMinMarginCm(productId)` — supplier's minimum margin in cm
- `_effectiveGapCm(productId)` — `max(user preference, supplier min)`
- `_effectiveGapCmPair(prodId1, prodId2)` — strictest gap between two different products
- `_effectiveMarginCm(productId)` — supplier's margin for a product
- `_roomMaxMarginCm(roomId, direction?)` — strictest margin across all products in a room

**Rules:**
- User can set gap via ctxbar (`S.varmefolie.gapCm`), but it cannot go below supplier minimum
- When two strips from different suppliers/products are adjacent, the strictest rule applies
- Wall margin is always determined by the product's supplier rules
- `MARGIN_CM = 2.5` remains as a **fallback constant** when no product context is available

Rules may be overridden by the user, but the system must always show warnings.

---

# Cable Layout Rules — LOCKED

These rules are **permanent** and must not be changed without explicit user request.

## U-turn arcs (LOCKED)
- U-turns are always **half-circles** with radius = CC/2
- U-turn length = `π × (spacing_cm / 2)`
- Drawing: half-circle arc between adjacent run endpoints
- **Never** change to hairpin, elliptical, or any other shape

## Sweep margin (LOCKED)
- `sweepMargin = margin + CC/2` (margin from product rules + U-turn radius)
- The U-turn arc extends CC/2 beyond the segment endpoint toward the wall
- **Never** use bend radius or any other value for sweep margin

## Equal-length runs (LOCKED)
- **All cable runs must be exactly the same length (MANDATORY equalization)**
- After generating polygon-clipped runs, find the shortest common sweep range and clip ALL runs to match
- This equalization is NEVER optional — it prevents Y-splits
- When overshoot trimming (cable longer than target): shorten ALL runs equally by increasing sweep margin symmetrically from both ends — never trim only the last run
- Cable must use exactly the specified product length (no more, no less)
- For irregular rooms (L/T-shapes), equalization means some areas won't be covered — this is acceptable
- The auto-direction selector picks the direction that maximizes the common sweep range (best coverage)

## No Y-splits (LOCKED)
- **Y-splits (branching/forking) are absolutely forbidden**
- A cable has exactly ONE start and ONE end — no branches, no T-junctions
- The cable path must be a clean sinusoidal (serpentine) pattern from start to end
- **Extension lines between runs of different heights ARE Y-splits** — this is NOT allowed
- ALL runs must have identical sweep range after equalization
- **Never** draw extension lines between runs of different heights — this creates visual branches
- The ONLY way to avoid Y-splits is mandatory equalization of all runs to the common overlap range

## W/m² sync with room type (LOCKED)
- When user selects a room type, the W/m² field (Flateeffekt) must update to match the room type's default value
- Product suggestions must recalculate based on the new W/m²
- Priority: User override > Org override > Global default

---

# Rooms

Rooms are the primary container for all objects.
Creation methods:
- rectangle (length + width)
- L-shape
- polygon drawing
- wall-by-wall input

Room geometry uses room-local coordinates.

**Fundamental rule — interior dimensions:**
All rooms are drawn according to interior (innvendig) dimensions.
`room.points` defines the **interior boundary** of the room.
`room.area` IS the usable interior floor area.
Wall thickness extends **outward** from `room.points`, never inward.
`computeWallOutline()` builds walls outward using perpendicular normal vectors.
`_calcNetArea(room)` returns interior area minus obstacle areas only — wall thickness is never subtracted.
This rule must be respected by all current and future code that touches room geometry or area calculations.

---

# Background Drawings

Rooms may use background drawings (PDF, JPG, PNG) as visual references.
Background files are loaded per project.
If a background file is replaced with the same filename, the system reloads it automatically, preserving scale and placement.

**Plantegningen er låst til etasjen (162).** `S.bgs`/`S.bgRefs` er nøklet per etasje; `'__global__'` finnes
**bare** i prosjekter uten etasjer (tegnefilteret `_bgKeyOnActiveFloor` håndhever det). Hver import bærer en
import-kontekst (`_bgImportCtx`, blokken «162 · IMPORT-KONTEKST») som **parameter** gjennom hele kjeden —
målretasjen bindes synkront når fila velges/slippes. **Ny importvei: aldri les `S.ui.activeFloorId` etter en
await, og aldri en global «målretasje»-variabel** — lag en kontekst ved start og send den videre. Etter await:
`_bgCtxResolveFloor(ctx)` (null = etasjen er slettet → `_bgCtxAbort`). Gamle `__global__`-nøkler ryddes ved
åpning (`_bgMigrateGlobalKeys`). Regresjon: `_bgFloorRegressionTest()`.

---

# Rendering Layers

Rendering follows a layer-based approach (bottom to top):
1. Background drawing
2. Walls
3. Rooms
4. Obstacles
5. Heating elements
6. Labels
7. UI overlays

---

# Performance Principles

Avoid heavy recalculations during rendering.
Preferred techniques:
- cached calculations
- bounding boxes
- incremental updates

Rendering must remain smooth even with many heating elements.

---

# Engine Architecture (established patterns)

The system already follows a structured CAD engine design.
Do not refactor these patterns — extend them.

## Scene Hierarchy (in place)

```
S (state)
 ├─ floors[]
 │    └─ rooms[] (via floorId)
 │         ├─ walls[]
 │         ├─ points[] (polygon)
 │         ├─ strips[] (via roomId, in S.strips)
 │         └─ obstacles[] (hindrings, via roomId)
 └─ view {zoom, panX, panY}
```

Room is the primary container. All objects reference their room via `roomId`.

## Hit Detection Order (in place)

Priority from top to bottom:
1. UI gizmos (strip arrows, group handles)
2. Strip end-handles
3. Strip bodies
4. Hindring walls / vertices
5. Walls
6. Room bodies
7. Annotations / dimension lines

Functions: `hitStripGizmo()`, `hitStripEndArrow()`, `hitStrip()`, `hitTest()`, `hitAnnotation()`

## Collision & Snapping (in place)

- `_stripOverlapsAny(strip)` — supplier-aware gap-based overlap detection
- `_clampStripToRoom(strip, origPos)` — room bounds + supplier-aware neighbor collision avoidance
- `_snapStripToNearest(strip)` — magnetic snap to nearest neighbor with supplier-aware gap
- `_stripRoomBounds(strip)` — bounding box for room of a strip
- `_effectiveGapCmPair(prodId1, prodId2)` — strictest gap rule between two products
- `_effectiveMarginCm(productId)` — supplier-aware wall margin for a product

## Scalability Guidelines (for future growth)

When the project grows beyond ~50 rooms / 200 heating objects:

1. **Viewport culling**: Only render objects whose bounding box intersects the visible viewport. Check `w2s()` bounds against canvas dimensions before drawing.

2. **Spatial indexing**: If linear hit-testing becomes slow, add a simple grid index (not quadtree — overkill for 2D axis-aligned rooms). Partition world space into cells, bucket objects by cell.

3. **Dirty rendering**: Add a `_dirty` flag. Only call `render()` when state actually changes. Avoid redundant renders from mousemove when nothing moves.

4. **Per-room rendering**: Room-scoped operations (collision, rendering, validation) should filter by `roomId` first — never scan all objects globally when the room is known.

These optimizations should be added **only when needed**, not preemptively.
Current performance is fine for the expected project sizes (1-20 rooms, 10-100 strips).

---

# Code Style Guidelines

When modifying code:
- prefer small, incremental changes
- do not rewrite large parts of the system
- explain architectural changes before implementing
- maintain backward compatibility
- prioritize clarity over cleverness
- always test changes visually via the preview server

---

# Dialoger (216) — felles modal-struktur

Alle dialoger, modaler og popup-paneler med knapper nederst bruker den felles strukturen i `index.html`
(blokken «216 · FELLES DIALOGOPPSETT» i CSS-en): boksen får `class="vp-modal"`, innholdet ligger i
`.vp-modal__body` og knappene i `.vp-modal__foot` (tittel + × i `.vp-modal__head`, valgfritt). De ni
faste dialogene i `#modal-ov` bruker samme mønster med `.modal` / `.modal-body` / `.modal-footer`.

Reglene: (1) en dialog er **aldri høyere enn vinduet** — klassen setter `max-height` mot `100dvh − 32px`;
sett derfor **ikke** `max-height`/`overflow` inline på boksen; (2) topp og bunn står fast, **bare
innholdet scroller**; (3) knappene ligger i bunnlinja over hele dialogens bredde — **aldri inne i en
kolonne som scroller**; (4) flere kolonner scroller hver for seg inne i innholdsdelen
(`.vp-modal__body--split`), bunnlinja ligger under begge; (5) `min-height:0` på flex-barn som skal scrolle.

Ny dialog → bruk klassene, og legg til en rad i `_DIALOG_TEST_216` (regresjonen `_dialogRegressionTest216`
sjekker at knappene er innenfor vinduet og klikkbare uten scrolling). Lista er manuell, som `_SHORTCUTS`.

---

# Prosjektlista: kolonnebredder (277)

Seksjonen «277 · PROSJEKTLISTA: JUSTERBARE KOLONNEBREDDER» i `index.html` (CSS-blokken med samme navn).

- `_plColW` er `null` (standard: tabellen legger seg ut selv, som før 277) eller ett tall i px per kolonne i
  `_PL_COLS`. Med bredder får tabellen `.pl-cols-on` (fast oppsett, `<colgroup id="pl-colgroup">`), og lang
  tekst kortes med «…» på én linje. **Ny celle med lang tekst → `title` med hele teksten.**
- **Ny kolonne i prosjektlista → rad i `_PL_COLS` (med minstebredde), `<col data-col>` og `data-col` +
  `.pl-col-grip` på overskriften.** Lagrede oppsett uten den nye nøkkelen leses som standard (`_plColRens`).
- Avkrysning og handlinger kan ikke endres. Handlingskolonnen har ingen bredde og tar plassen som er til overs.
- Lagres per bruker i `profiles.prefs.plCols` og i localStorage (`varmeplan_pl_cols`, merket med `userId` og
  `venter`). `venter: true` = ikke sendt (uten nett / feil): den lokale verdien vinner og sendes av
  `_plColSend` når nettet er tilbake. Ellers vinner profilen. Skriv aldri `prefs` uten å spre inn de gamle nøklene.
- Under 900 px og på berøringsskjerm (`_plColAktiv`) er håndtakene skjult og breddene brukes ikke.
- Regresjon: `_projectListColumnsRegressionTest277`. Skjermbilder:
  `node -e ' import("./docs/277/probe/bilder.mjs") ' x <adresse> etter`.

---

# Dashbordets bredde (280) — 1280 i en fane, 1800 i den installerte appen

CSS-blokken «280 · BREDERE DASHBORD I DEN INSTALLERTE APPEN» i `index.html`, og et lite skript nederst i `<head>`.

- Alt på dashbordet følger `--dash-max-w` (1280 px). I den installerte appen (`display-mode: standalone` /
  `window-controls-overlay`; på iOS klassen `vp-ios-app` på `<html>`) settes den til `--dash-max-w-app` (1800 px).
  **Tallet endres ett sted: `--dash-max-w-app`.** Ny dashbord-del → `max-width:var(--dash-max-w)`, aldri et eget tall.
- Kundens flater (`?present=`, `?kunde=`, `?forslag=`, `?invite=`, `?embed=app` → klassen `vp-smal-flate` på
  `<html>`, satt av skriptet i `<head>`) og `body.app-embed` får aldri den brede grensen. **Ny kundeflate med egen
  nøkkel i adressen → legg nøkkelen inn i skriptet.**
- I standardoppsettet (ikke `.pl-cols-on`) er kolonnene Av, Type, Status og Oppdatert låst til innholdet
  (`width:1px`), så plass som er til overs går til Firma og Prosjekt. **Ny smal kolonne → inn i samme regel.**
- Overskriften «Av» har `title="Prosjektert av"`. Kolonnen er 44 px = minstebredden for `resp` i `_PL_COLS`
  (endres den ene, endres den andre).
- **Justering (281):** overskrift og celle i samme kolonne har alltid samme `text-align` (Av, Type, Status og
  Oppdatert midtstilt; Firma og Prosjekt venstrestilt), i CSS-blokken «281», låst til `#pl-table`. Ny kolonne → inn
  der og i `_plAlignRegressionTest281`.
- Headless Chrome kan ikke settes i `display-mode: standalone`. Testen leser `@media`-regelen fra stilarket og
  prøver virkningen med `vp-ios-app`, som har samme regel.
- Regresjon: `_dashWidthRegressionTest280`. Skjermbilder:
  `node -e ' import("./docs/280/probe/bilder.mjs") ' x <adresse> etter`.

---

# Documentation, Warranty & Claims Module (implemented — Fase 1–3)

A separate, mobile-first module on the same login, built on top of existing
project/room/product/auth. Entered via dashboard tabs **Dokumentasjon** (project/room
picker) and **Garantiportal** (role-gated to `org_type='supplier'`), plus a
**Dokumentér** shortcut in the room right-click menu (`_docFromRoom`).

## Supplier as data (not branding)
The app stays neutrally "Varmeplan"-branded. Each supplier is a row in `suppliers`
(seeded with Cenika): name, display_name, color, garanti_id_prefix, recipient_email,
and measurement rules (`resistance_tolerance_pct` ±10 %, `insulation_min_mohm` >10,
`insulation_min_volt` 500). Adding ØS Varme later = one new row. `heating_products`
links via `supplier_id` (integer FK — `heating_products.id` is integer, not uuid).

## Data model (separate Supabase tables, NOT in project JSON)
Kept out of project JSON so the portal can search across projects.
- `warranty_certificates` — one per room; snapshot fields (project/room name) so the
  cert survives project edits; `share_token` for a future homeowner link; `status`
  draft|signed.
- `certificate_products` (1..n per cert) → `measurements` (3 stages: før installasjon /
  innstøping / tilkobling, R + isolasjon, `ok` snapshot) + `certificate_photos`.
- `claims` (reklamasjonssak, linked to a cert) → `claim_events` (timeline) + `claim_photos`.
- Private `documentation` storage bucket (photos, signature, generated PDF).

## RLS pattern (IMPORTANT)
Org members see their org's rows; supplier orgs see rows for their products
(`supplier_id` ↔ `organizations.supplier_name`). **Superadmin checks MUST read
`auth.jwt() -> 'app_metadata' ->> 'is_superadmin'`, NEVER `SELECT FROM auth.users`** —
the `authenticated` role lacks access to `auth.users` (→ 42501; and separate policies
don't short-circuit the way OR-conditions inside one policy do).

## Code map (all in `index.html`)
- `_doc*` — picker, 5-step mobile wizard (`#doc-screen`), prefill from drawing,
  nominal R=U²/P, live measurement validation, `_docBuildPDF` (jsPDF), save to cloud.
- `_portal*` — Garantiportal: KPI, filtered cert list, detail with color-coded
  measurement table, photos (signed URLs), open PDF; sub-nav to Reklamasjoner.
- `_claim*` — Meld feil form (`#claim-screen`, channel app+phone → same case),
  approval gate, timeline, cost, outcome; `_claimStatusView` is the installer's
  read-only status revisit.

## Conventions / gotchas
- Migrations are plain ASCII `.sql` files run manually in Supabase SQL Editor
  (`supabase-migration-documentation.sql`, `supabase-migration-claims.sql`); idempotent.
- Full-screen overlays `#doc-screen`/`#claim-screen` use z-index > 1001 (the dashboard
  `#project-list-screen` is z-index 1001); portal modal uses z-index 2000.
- Email (customer routine notice + supplier/installer copy) is intentionally deferred
  to a Supabase Edge Function — shown as info on the receipt; data is saved regardless.

---

# Prosjektlås (060) — én redigerende bruker per prosjekt

`S.ui.readOnly` er **ikke** en egenskap ved prosjektet, men ved dette vinduets forhold til
det. Den lagres aldri i `data`-blobben og settes aldri av `_restoreProject`.

**To lag, og begge må stå:**
1. UI-gaten i `index.html` (seksjonen «060 · PROSJEKTLÅS») — førstelinje, den brukeren ser.
2. Triggeren `romtegner_projects_lock_guard_trg` (`before update of data`) — sikringen,
   reiser `PROJECT_LOCKED`.

**Ny kode som skriver prosjektet til skyen MÅ gates på `S.ui.readOnly`**, på samme sted og
på samme måte som `S.ui.kundeMode` — én gate, to grunner. ⚠ `pushUndo` er en BAKSTOPP, ikke
garantien: alle 230 kallsteder kaller den som en bar setning og ser aldri returverdien.

Låsen er **fail-open**: finnes ikke RPC-ene (migrasjonen ikke kjørt), settes
`_lockDisabled` og appen oppfører seg nøyaktig som før 060. Ikke bygg om på dette —
en nettverksblipp skal ikke bli en arbeidsstans.

`?present=` og `?kunde=` tar **aldri** en lås, og feltappens opprettelse av prosjekter
(INSERT) er aldri låst. Se `docs/spec-prosjektlaas.md`.

---

# Lagring med revisjon (263) — en lagring skriver aldri over andres arbeid

`_saveToSupabase` lagrer **betinget**: «sett `data` der `id` = X **og** `data_rev` = revisjonen
prosjektet ble åpnet med» (`_dataRevBase`). Triggeren `romtegner_projects_rev_guard_trg`
(`supabase-migration-263-data-rev.sql`) øker `data_rev` ved hver `data`-skriving, også fra gammel
kode og montørappen. Seksjonen «263 · LAGRING SOM IKKE KAN SKRIVE OVER ANDRES ARBEID» i `index.html`.

- **0 rader oppdatert** → les raden: har den min `data_save_id`, kom forrige forsøk fram (tapt svar,
  regnes som lagret). Ellers har en annen lagret → **stopp**: min versjon til `project_versions`
  (type `konflikt`), vinduet skrivebeskyttet med `_roReason`, og dialogen «velg versjon» (267).
- **`S.ui.readOnly` har nå tre grunner:** en kollegas lås (060, `_roReason === null`), stoppet
  lagring (`kind: 'konflikt'`) og nyere format (`kind: 'format'`). Tekst som forklarer
  skrivebeskyttelsen må lese `_roReason` først.
- **Ny kode som skriver `data` på det ÅPNE prosjektet må gå gjennom `_saveToSupabase`.** En skriving
  utenom øker revisjonen uten at `_dataRevBase` følger med, og neste lagring stopper som konflikt
  med seg selv (unntaket `_convertToProsjektering` justerer `_dataRevBase` selv).
- **Ny kode som endrer `data` på et prosjekt som IKKE er åpent** (handlinger i prosjektlista) **bruker
  `_dataRevPatch(id, endre, ekstra)`** (270): les → endre → skriv betinget på revisjonen som ble lest, og
  les på nytt hvis en annen lagret imellom. Aldri «les raden og skriv hele `data` tilbake» uten betingelse.
  Regresjon: `_offlineHardeningRegressionTest270`.
- **`DATA_FORMAT`** stemples som `data._format`. Ny nøkkel i `_buildSaveData` som gammel kode ville
  mistet → øk tallet og legg nøkkellista inn i `_DATA_FORMAT_KEYS` under det nye tallet
  (`_dataRevRegressionTest263` blir rød ellers). Databasen avviser lavere format enn det som ligger
  der (`FORMAT_FOR_GAMMELT`); koden åpner høyere format skrivebeskyttet.
- **`data._source` følger prosjektet (278).** Montørappen merker prosjektene sine med `_source: 'feltapp'`
  og legger bare til rom i dem. Web **setter og endrer aldri** merket: `_restoreProject` leser det inn i
  `_projSource`, `_buildSaveData` skriver det uendret tilbake (nøkkelen finnes bare når prosjektet hadde den).
  Nøkkelen står i `_DATA_FORMAT_UTENFOR`, ikke i `_DATA_FORMAT_KEYS`, og øker ikke `DATA_FORMAT`.
  **Ny vei som lager et NYTT prosjekt av innholdet i et annet** (som «Dupliser» og «Importer fra fil») →
  `_projSourceFjern(data)`. Ny vei som legger annet innhold inn i det ÅPNE prosjektet (som en gammel
  versjon fra historikken) → `_projSourceBehold(() => _restoreProject(…))`. Regresjon:
  `_sourceKeepRegressionTest278` (biter: `docs/278/probe/mutasjon.mjs`).
- **Fail-open:** finnes ikke kolonnen `data_rev`, lagres det som før 263 (`_dataRevDisabled`), med
  én linje i konsollen.
- **`_pendingCloudSync`** = «lagret lokalt uten nett, ikke sendt». Det er den, ikke `_projectDirty`,
  som gjør at endringer sendes av seg selv når nettet er tilbake.
- **Gjenopprettingskopien** (`varmeplan_recovery`) slettes bare når skyen har nøyaktig samme
  innhold (`_recoveryDecide`). Aldri på grunn av `updated_at` eller klokker.

---

# Uten nett (265) — appen starter fra en kopi på maskinen, skrivebeskyttet

Seksjonen «265 · UTEN NETT» i `index.html` og hele `sw.js`. **Hovedkravet: på en maskin der ingen har
trykket «Ta med offline», er alt som før 265** — ingen cache, ingen IndexedDB, samme «Varmeplan trenger
internett»-side.

- **Bryteren** er at cachen `varmeplan-offline-v1` finnes (`sw.js`) og flagget `vp_offline_paa` i
  localStorage (appen). Begge settes av `_offTaMed` og fjernes av `_offSlaaAvHvisTomt` når siste prosjekt
  er fjernet. Service workeren lagrer **ingenting** uten bryteren, og aldri noe fra andre adresser
  (Supabase, karttjenesten, tolkemotoren, Kartverket går alltid rett på nettet).
- **`sw.js`: nettet først**, kopien bare når nettet mangler eller ikke svarer på 8 s. Lista `FILER` må ha
  alt `<head>` i `index.html` laster fra `vendor/` (`_pwaRegressionTest` sammenligner). Nytt bibliotek
  eller ny mappe i `vendor/` → oppdater `FILER`.
- **Nødbryter:** legg fila `/sw-av.txt` med teksten `VARMEPLAN-SW-AV` på nettstedet. Da sletter alle
  service workere programkopien og lagrer ikke på nytt før fila er borte. Prosjektkopiene røres ikke.
  Ende-til-ende: `node docs/270/probe/nodbryter.mjs <ledig port>` (270). Alle offline-prøvene etter
  hverandre: `node docs/270/probe/e2e-alle.mjs <første av seks ledige porter>`.
- **IndexedDB `varmeplan_offline`**: `prosjekter` (kopier), `katalog`, `identitet`, `konflikter` (tom til
  267). All tilgang går gjennom `_offDb`. **En kopi med `usynket: true` slettes eller overskrives aldri**
  av «Ta med», «Fjern», lagring, oppfrisking eller utlogging (ingen setter flagget før 267, men vernet
  står og er testet).
- **Oppstart uten nett** avgjøres FØR `getSession()` (`_offStartUtenNett`): flagg + bruker-id lest rett
  fra økta i localStorage + nettet svarer ikke + identitet for samme bruker. `getSession()` uten nett med
  utløpt nøkkel bruker ~20 s og gir ingen økt (målt, supabase-js 2.120.0) — derfor ventes det ikke på den.
- **Skrivebeskyttet uten nett** er en fjerde grunn for `S.ui.readOnly`: `_roReason = { kind: 'utenNett' }`.
- **Ny funksjon som trenger nett → én rad i `_KREV_NETT`** (funksjonsnavnet). Da blir knappen grå og
  svarer «Krever internett» uten nett, uten endring i funksjonen selv. Funksjoner som kalles fra kode
  (ikke fra en knapp) merkes `stille: true` med en returverdi. Hel gjennomgang kommer i 269.
- **«Ny versjon av Varmeplan er klar»** (`_nyv*`) sammenligner `ETag`/`Last-Modified` på `/` med det
  siden ble lastet med. Gjelder alle brukere. En tjener uten noen av hodene gir aldri meldingen.
- Kundebedrifter (`allowed_modules` er en liste) og delte prosjekter kan ikke tas med (beslutning 14).
- Regresjon: `_offlineStartRegressionTest265`, `_pwaRegressionTest`. Ende-til-ende med nettet av:
  `node docs/265/probe/e2e.mjs <ledig port>` (starter egen tjener, rører ikke 4000).

---

# Arbeide uten nett og synke (266) — endringer lagres på maskinen og sendes når nettet er tilbake

Seksjonen «266 · ARBEIDE UTEN NETT OG SYNKE» i `index.html`. Bygger på 263 (betinget lagring) og 265 (kopiene).
Avsnittet over (265) sier «skrivebeskyttet» og «ingen setter `usynket` før 267» — fra 266 gjelder dette:

- **Kan endres uten nett** bare når kopien har `baseRev` som tall (serveren har `data_rev`) og formatet ikke er
  nyere (`_offKanRedigere`), og 30-dagersgrensen (275; før 14) ikke er passert. Ellers skrivebeskyttet som i 265 (fail-open).
- **Lagring uten nett** går til kopien (`_offLagreLokalt`, valgt av `_offVelgLokalVei` øverst i
  `_saveToSupabase`): `usynket: true`, ny `lagreId`, uendret `baseRev`. Én ventende lagring per prosjekt.
  Feiler skrivingen → feilmelding, aldri grønn «Lagret».
- **Tre regler som aldri brytes:** (1) en kopi med `usynket: true` overskrives bare av en ny lokal lagring fra
  samme kjede (`_offVinduLagreId`) — aldri av «Ta med», «Fjern», oppfrisking, synk-svar eller utlogging
  (eneste unntak: brukerens eget valg i dialogen fra 267, etter at den andre versjonen ligger i historikken);
  (2) `baseRev` er alltid revisjonen kopiens `data` bygger på; (3) synken sender aldri uten
  `.eq('data_rev', baseRev)`.
- **All endring av en kopi går gjennom `_offDb.endre(lager, nøkkel, fn)`** (les og skriv i én transaksjon;
  `undefined` = ingen endring, `null` = slett). Aldri `get` + `put` — en annen fane kan ha skrevet imellom.
- **Synken** (`_offSynk`): nettet tilbake, oppstart, hvert minutt mens noe er usynket, «Synk nå». Ett prosjekt
  om gangen, én fane om gangen (Web Locks `varmeplan-offline-synk`). Utfall: lagret / tapt svar (kjenner igjen
  `lagreId` og `sendtIds`) / konflikt. Eier og bedrift sendes ikke.
- **Konflikt:** min versjon til `project_versions` (type `offline`) **først**, så merkes kopien `konflikt`.
  Kopien står usynket og urørt til brukeren har valgt i dialogen (267, avsnittet under). En annens våkne lås → ingen synk, versjon til
  historikken (høyst hvert 10. minutt), `venter`.
- **Det som går rett mot serveren** (status, kunde, tilbuds-/ordrenummer, deling, papirkurv) kan ikke endres
  uten nett. Ny slik funksjon → rad i `_KREV_NETT`.
- Regresjon: `_offlineSyncRegressionTest266` (liksom-serveren fra 263). Ende-til-ende:
  `node docs/266/probe/e2e.mjs <ledig port>`.

---

# Velg versjon (267) — merket «Tatt med offline av …» er fjernet i 276

Seksjonen «267 · VELG VERSJON, OG «TATT MED OFFLINE AV …»» i `index.html`. Avsnittene over sier «dialogen
kommer i 267» og at 263 viser valget «Last inn den nyeste versjonen» — fra 267 gjelder dette:

- **Én dialog for begge slags to versjoner** (`_kfVelg(id)` → `_kfDialog`): kopien fra offline som synken
  ikke fikk sendt (`kilde 'kopi'`), og lagringen med nett som 263 stoppet (`kilde 'nett'`, min versjon holdes
  i `_kfNett`). Valgene: «Bruk min versjon», «Bruk <navn>s versjon», «Se på dem først», «Avgjør senere».
  Den åpnes av seg selv (`_kfAuto`), fra merket «To versjoner – velg» i lista, linja øverst og banneret.
- **«Bruk min versjon» har fast rekkefølge:** les revisjonen på nytt → serverens versjon til
  `project_versions` (type `konflikt`, `data._erstattet = { eierId, eierNavn, avId, avNavn, tid, rev }`) →
  betinget lagring mot revisjonen jeg så (`_kfSkriv`, **alltid** `.eq('data_rev', rev)`; sender bare navn,
  beskrivelse, `data` og `data_save_id`). Går ikke historikken, skrives ingenting. Har en annen lagret
  igjen, kommer dialogen på nytt. Dette er det ENE unntaket fra regel 1 i 266: kopien bytter innhold eller
  blir synket fordi brukeren valgte det — og aldri før den andre versjonen ligger i historikken.
- **«Bruk <navn>s versjon»:** min versjon slik den er NÅ til historikken (type `offline`) først, så byttes
  kopien i én `_offDb.endre` — bare hvis `lagreId` er uendret (ellers dialogen på nytt).
- **«Se på dem først»** = `_roReason = { kind: 'toVersjoner', viser: 'min'|'annen' }`, skrivebeskyttet.
  `S.ui.readOnly` har altså fem grunner: lås (null), `konflikt`, `format`, `utenNett`, `toVersjoner`
  (`offlineMerke` ble fjernet i 276). Tekst og banner leser `_roReason` først (`_roReasonText`, `_lockBannerPaint`).
- **Beskjeden** «Kenneth valgte sin versjon 04.12. Din ligger i versjonshistorikken.» (`_kfBeskjedSjekk`)
  leses fra `_erstattet` i historikken når prosjektet åpnes og en ANNEN lagret sist. Vises én gang per
  maskin (`vp_erstattet_sett` i localStorage). Ingen ny tabell.
- **Versjonshistorikken:** typene i `_VH_BEHOLDES` (`offline`, `konflikt`) ryddes aldri (50-grensen gjelder
  bare `autosave`) og vises alltid, også bak mer enn 50 nyere autolagringer.
- **Merket «Tatt med offline av …» er FJERNET (276).** Alle `_om*`-funksjonene, varselet ved åpning og
  `offlineMerke` er borte. **Appen leser og skriver aldri `project_offline_marks`** — tabellen og radene står
  urørt i databasen (ingen SQL), og `supabase-migration-267-offline-merke.sql` ligger igjen som historikk.
  Ikke bygg dette inn igjen: vernet er prosjektlåsen (060) og versjonsvalget (266/267).
- Uten «Ta med offline» åpnes lageret aldri (`_kfKilde`).
- IndexedDB-lageret `konflikter` er fortsatt tomt: serverens versjon hentes fersk hver gang dialogen åpnes.
- Datoer i disse tekstene lages av `_kfDato` (for hånd: `toLocaleDateString` med `2-digit` gir «4.12.»).
- Regresjon: `_offlineConflictRegressionTest267`. Ende-til-ende med to vinduer:
  `node docs/267/probe/e2e.mjs <ledig port>`.

---

# Nye prosjekter uten nett (268)

Seksjonen «268 · NYE PROSJEKTER UTEN NETT» i `index.html`. Bygger på 265–267.

- **Et nytt prosjekt uten nett er en kopi med `ny: true`** i `prosjekter`-lageret: id fra
  `crypto.randomUUID()`, `usynket: true`, `baseRev: 0`, `rad.project_no: null`, eier = brukeren,
  bedrift = bedriften som var aktiv da det ble laget. Lages av `_offNyttLokalt` (nytt prosjekt, første
  lagring) og `_offDupliser`. Alle regler for usynkede kopier i 266 gjelder.
- **Bare når** `_offKanLageNytt()` er sann (noe er tatt med, en kopi kan redigeres, 30-dagersgrensen ikke
  passert) **og** nettet er borte (`_offNyVei`). Med nett opprettes prosjekter nøyaktig som før, uten
  klient-id. På en maskin uten «Ta med offline» er alt som før.
- **Synken sender et nytt prosjekt som INSERT med samme id** (`_offSynkNy`) — aldri update eller upsert.
  «Finnes fra før» (23505) = et tidligere forsøk kom fram: raden leses, og har den min `data_save_id`,
  er synken ferdig (ett prosjekt, ikke to). Nei fra serveren (42501/23503) → kopien merkes `avvist`, står
  urørt på maskinen, og dialogen «Prosjektet er ikke lagret i skyen» tilbyr «Lagre som fil»
  (`_offAvvistDialog`, `_offLagreSomFil`).
- **Prosjektnummeret kommer fra databasen ved synk** (triggeren fra prosjektnr-migrasjonen). Til da:
  lista viser «Nytt – ikke synket» (`_OFF_NY_NR_TEKST`), PDF-forsiden er uten nummerlinja, og
  eksportdialogen sier «Prosjektnummer kommer når prosjektet er synket.». Lag aldri et nummer på klienten.
- **Det som går rett mot serveren** (status, kunde, navn i lista, deling, papirkurv, Visma-nummer, «Ta med
  offline») er sperret for et prosjekt som ikke er sendt: lista `_OFF_NY_SPERRET`. Ny slik funksjon som
  tar en prosjekt-id → legg den i lista.
- **`_KREV_NETT` med `nytt: true`** = funksjonen lager et nytt prosjekt, og krever bare nett når
  `_offKanLageNytt()` er usann.
- Regresjon: `_offlineNewProjectRegressionTest268`. Ende-til-ende:
  `node docs/268/probe/e2e.mjs <ledig port>`.

---

# Grå knapper, panelet, tidsgrensen og utlogging (269)

Seksjonen «269 · ORDEN RUNDT: PANELET «PÅ DENNE MASKINEN», 30 DAGER, UTLOGGING OG BRUKERBYTTE» i `index.html`. Bygger på 265–268.

- **Tabellen i PLAN 4.8 er to lister som må stemme:** `_KREV_NETT` (hva som pakkes inn og blir grått) og
  `_KREV_NETT_48` (rad for rad fra planen: `graa`, `virker`, `nytt`). **Ny funksjon som trenger nett → rad i
  `_KREV_NETT` OG navnet i `graa` på riktig rad i `_KREV_NETT_48`.** Ny funksjon som skal virke uten nett
  og hører til en rad → `virker`. Testen blir rød hvis en funksjon står i den ene lista og ikke den andre.
  Innpakkingen gjelder fortsatt bare når appen er STARTET uten nett (som i 265).
- **Klokka:** alt som regner dager og timer for offline, bruker `_offNaa()` (ikke `Date.now()`), så testen kan
  sette `_offKlokke`. «Usendt siden» står på kopien som `usynketSiden` (første usendte lagring i kjeden;
  begynner på nytt etter en synk).
- **Panelet «På denne maskinen»** (`_offPanelAapne`, fra brukermenyen og linja øverst; fra 275 vises
  menyvalget for alle som kan bruke offline — `_offMenyVises` — men lageret åpnes ikke uten bryteren): `_offPanelData` → `_offPanelHtml` → `_offPanelVis`. Viser BARE brukerens egne kopier.
  **«Fjern fra denne maskinen» er sperret for en kopi som ikke er sendt** — også i panelet (regel 1 i 266).
  Varsel når noe har ligget usendt i mer enn ett døgn (`_offGamleUsynkede`, også i linja øverst og i merket).
- **30-dagersgrensen** (`_offGrense`; 14 dager fram til 275): varsel fra dag 25, skrivebeskyttet etter dag 30
  (`_roReason = { kind: 'utenNett', utlopt: true }`), og nye prosjekter kan ikke lages. Grensen gjelder når
  et prosjekt ÅPNES; den sletter aldri noe, og synken sender som vanlig når nettet er tilbake.
  «Vært på nett» = `_offKontaktNaa()` (nettet svarer OG økta er brukerens): ved oppstart med nett, når nettet
  kommer tilbake, og hver 6. time.
- **Utlogging** (`_authLogout` → `_offUtloggingSporsmaal`): har brukeren usendte kopier, kommer advarselen med
  «Synk først», «Lagre som fil» og «Logg ut likevel – endringene ligger igjen til du logger inn på nytt»
  (× = avbryt). Rekkefølgen er fast: spørsmålet → låsen → kopiene (`_offVedUtlogging`, sletter bare synkede)
  → gjenopprettingskopiene (`_recoveryVedUtlogging`) → `signOut`.
- **Gjenopprettingskopiene** (`varmeplan_recovery`) er merket med `userId` (`_recoveryEier`).
  `_checkForRecovery` hopper over en annen brukers (`_recoveryAnnens`). Ved utlogging slettes en kopi bare
  når skyen har nøyaktig samme innhold (`_recoveryDecide`), ellers blir den liggende, merket. **Ny kode som
  skriver til `_idb` → ta med `userId: _recoveryEier()`.**
- **Brukerbytte:** alt som leser kopiene, filtrerer på `userId` (lista, panelet, åpning, fil, dupliser,
  fjern, synk, utlogging). `_offRyddAndreBrukere` (oppstart med nett) sletter andre brukeres SYNKEDE kopier,
  identitet og kataloger for bedrifter brukeren ikke er med i. **En annens usendte kopi slettes aldri** —
  den venter til eieren logger inn igjen.
- `?kunde=`, `?present=`, `?forslag=`, `?embed=app` og `admin.html` får aldri offline (`_offStotte`, `sw.js`).
- Regresjon: `_offlineUiRegressionTest269`. Ende-til-ende (tar også skjermbildene i `docs/269/`):
  `node docs/269/probe/e2e.mjs <ledig port>`.

---

# Ta med alle (aktive) prosjekter, og 30 dager (275)

Seksjonen «275 · TA MED ALLE (AKTIVE) PROSJEKTER, OG 30 DAGER» i `index.html`. Bygger på 265–269. Ingen SQL.

- **Valget** står øverst i panelet «På denne maskinen»: «Bare valgte prosjekter» (standard), «Alle aktive
  prosjekter» (aktiv bedrift, ikke arkivert, ikke papirkurven) eller «Alle prosjekter» (også arkiverte).
  Lagres per bruker på maskinen i `localStorage['vp_offline_valg']` (`_offValg()`). Fra 276 settes «alle aktive»
  av seg selv ved første oppstart i den installerte appen (se 276 under).
  To trinn: `_offValgSpor` (anslaget vises) → `_offValgBekreft` → `_offValgSett`.
- **Kopier hentet på grunn av valget er merket `auto: true`** (`_offTaMed` fjerner `auto`). **Ny kode som
  teller «tatt med», må skille på `m.auto`.** Ellers er en `auto`-kopi en vanlig kopi: alle reglene i 266/267
  gjelder (usendt røres aldri).
- **Hentingen** (`_offAlleRunde` → `_offAlleInni`): én spørring gir radene i bedriften uten `data`
  (`_offAlleRader`), `_offAllePlan` sammenligner `data_rev` med speilet `_offTattMed` (leser ikke `data`),
  og bare nye og endrede hentes — ett om gangen. Ved oppstart med nett (`_offEtterOppstart` → `_offAlleStart`),
  hvert 15. minutt og når valget endres. Én fane om gangen (Web Locks `varmeplan-offline-alle`). Avbrutt
  henting fortsetter av seg selv: neste runde regner ut hva som mangler.
- **Ut av omfanget** (slettet, papirkurv, arkivert ved «alle aktive», tilgangen borte, valget byttet tilbake):
  kopien fjernes med `_offSlettHvisSynket` — **aldri en usendt**; den merkes `utenfor` og står i panelet.
  En tom liste fra serveren, eller ingen gyldig økt, fjerner ingenting.
- **Plass:** under `_OFF_ALLE_MIN_LEDIG` (200 MB) ledig stopper hentingen med melding i panelet (`_offPlass`).
  Anslaget før bekreftelsen bruker kjent størrelse for det som ligger her, og et snitt for resten
  (størrelsen på `data` kan ikke leses fra serveren uten SQL).
- **`_offOppfrisk` (265) gjelder bare de valgte kopiene**; `auto`-kopiene holdes ved like av hentingen.
- «Fjern fra denne maskinen» mens «alle (aktive)» står på, gjør kopien til `auto` i stedet
  for å slette den. `_offSlaaAvHvisTomt` slår ikke av offline så lenge valget står på (unntatt ved utlogging).
- Valget står etter utlogging; `_offEtterOppstart` slår bryteren på igjen og henter på nytt ved neste innlogging.
- **Tidsgrensen er 30 dager, varsel fra dag 25** (`_OFF_GRENSE_DAGER`, `_OFF_VARSEL_DAGER`).
- Regresjon: `_offlineAllRegressionTest275`. Ende-til-ende mot den ekte databasen (bare lesing; måler også
  tid og plass): `node docs/275/probe/e2e.mjs <ledig port>`. Biter testen: `docs/275/probe/mutasjon.mjs`.

---

# Stille status (276) — stille når alt er i orden, tydelig bare når noe må gjøres

Seksjonen «276 · STILLE STATUS: ÉN INDIKATOR VED BRUKERKNAPPEN» i `index.html`. Ingen SQL. Avsnittene over
(265–275) nevner merker på radene, knappen «Ta med offline» på raden og linja «Uten nett» — fra 276 gjelder dette:

- **Radene i prosjektlista viser bare unntak** (`_offBadge`): «Ikke sendt» (gul) og «To versjoner – velg» (rød).
  Aldri «Synket …», «På denne maskinen» eller noe annet når alt er sendt. **Ny status på raden → bare hvis
  brukeren må gjøre noe.**
- **«Ta med offline» / «Fjern fra denne maskinen» ligger i prosjektets meny** (⋯ og høyreklikk:
  `_plStatusMenu`, `_plRowCtx`, `_offMenyValg`, `_offMenyPunkt`) — og bare når valget er «Bare valgte prosjekter».
  `_offRowBtn` finnes ikke lenger.
- **Én indikator** (`_offIndTilstand` → `_offIndHtml` → `_offIndPaint`): sky ved brukerknappen. Grå uten tekst =
  alt lagret; blå «Henter prosjekter … 120 av 247» (bare når minst `_OFF_IND_MIN_HENT` skal hentes); gul «Uten
  nett – N endringer venter» / «N endringer venter» / «Lite plass»; rød «N prosjekter trenger et valg». Klikk
  åpner panelet. I verktøylinja i et åpent prosjekt står den bare når noe trenger oppmerksomhet (bare ikonet).
  **Ny tilstand som brukeren må vite om → inn i `_offIndTilstand`, ikke en ny linje øverst.**
- **Linja øverst i prosjektlista** (`_vpLinjerPaint`) viser ikke lenger «Uten nett» eller antall usendte; bare
  30-dagersvarselet. I et åpent prosjekt er linjene som før (der skal det synes at en er uten nett).
- **Standard i den installerte appen** (`_offStandardAlle`, `_offStandardSett`, kalt først i `_offEtterOppstart`):
  intern bruker (`_offBrukerKan`) + `_pwaStandalone()` + ikke noe lagret valg → «alle aktive» lagres som et
  vanlig valg og hentingen starter uten spørsmål. Aldri i en nettleserfane, aldri for kundebrukere. Har brukeren
  valgt selv (også «Bare valgte», `_offValgHarValgt`), røres valget aldri. Valget er felles for appen og fanene
  på samme maskin (samme lager) — det er med vilje lagret, ikke regnet ut ved hver oppstart.
- **Lagreindikatoren** sier «Lagret» med nett; «Lagret på denne maskinen – ikke synket» bare uten nett eller når
  sendingen feiler.
- Regresjon: `_offlineQuietRegressionTest276`. Skjermbilder: `node -e ' import("./docs/276/probe/bilder.mjs") ' x <adresse> etter`.

---

# Lerret / Liste per del (059, 279)

`S.ui.partView[delId]` (`'list'` | `'canvas'`) lagres med prosjektet. En ren listedel (`moduleType === 'list'`)
er alltid Liste og lagrer ikke noe valg.

- **Én funksjon legger visningen på skjermen: `_partViewApply()`** — `#list-module` og chipene følger
  `_partViewMode()` for den aktive delen. Den kalles fra `_enterPart` (del åpnes/byttes), `_restoreProject`
  (prosjekt åpnes: sky, kopi på maskinen, fil, versjon) og `_resetProjectState` (prosjekt lukkes / nytt startes).
- **Ny vei som åpner eller bytter prosjekt eller del → kall `_partViewApply()`**, ikke `_showListModule()` /
  `_hideListModule()` direkte. `_restoreProject` går IKKE gjennom `_enterPart`.
- `_resetProjectState` tømmer `S.ui.partView`: del-id-er begynner på 1 i hvert prosjekt, så et valg som henger
  igjen, blir neste prosjekts valg — og lagres i det.
- Regresjon: `_partViewResetRegressionTest279` (biter: `docs/279/probe/mutasjon.mjs`).

---

# Logo og ikoner (271) — Standard 01

`logo/` (SVG, og én PNG til PDF) og `icons/` er kopiert **uendret** fra designpakka
(`~/Documents/Claude Cowork/Romtegner/Romtegner/Design/`, les `LES-MEG.md` der). Endre aldri filene for hånd —
ny utgave kopieres inn på nytt med `docs/271/probe/kopier.mjs` (lager også de to heldekkende PNG-ene).

- **Lys logo på lyst tema, mørk på mørkt:** begge `<img>` står i HTML-en (`.vp-logo--light` / `.vp-logo--dark`),
  og CSS-blokken «271 · LOGO» velger. Aldri bare den ene.
- **Minste bredde:** 180 px uten undertekst, 320 px med. Logofilene har friplassen innebygd.
- **Verktøylinja:** `_VP_LOGO_LINJE_HTML` (samme markup som i `#topbar`; `_applyAppBranding` setter bedriftens
  logo foran). Under 1360 px vindusbredde vises ikonet alene.
- **Turkis (`--accent`) er UI-fargen og er ikke logofarge lenger.** Mørkeblå #16324F er merkevaren, oransje
  #F2A541 brukes bare i merket.
- **Ikonene brukes fra `icons/v2/` (283).** Chrome og Edge kjenner et app-ikon på adressen. **Nytt bilde → ny mappe
  (`icons/v3/`), aldri nytt innhold på en adresse som er i bruk.** Bytt i manifestet, `index.html`, `admin.html`,
  `personvern/index.html`, `FILER` i `sw.js` og `_IKON_MAPPE`. Filene rett i `icons/` ligger der bare for gamle lenker.
  Endre aldri `id` eller `start_url` i manifestet (da blir det en ny app). Regresjon: `_iconUrlRegressionTest283`.
- **Ny logofil som siden bruker → også i `FILER` i `sw.js`** (ellers mangler den uten nett; testen sammenligner).
  «Trenger internett»-siden i `sw.js` har logoen innebygd som SVG, fordi den vises når ingenting kan hentes.
- **PDF-forsiden:** `_vpLogoPdfPreload` laster PNG-en før PDF-en bygges (som produktbildene i 245). Lastes den
  ikke, står teksten «VARMEPLAN» som før.
- Regresjon: `_logoRegressionTest271`. Skjermbilder før/etter: `docs/271/probe/bilder.mjs`.

---

# Future (not yet implemented)

The following features are planned but do not exist in the codebase yet.
Do not build infrastructure for these unless explicitly requested.

## Additional Heating Modules
- Heating Cable
- Heating Mats
- Outdoor Snow Melting

Each future module will use the same architecture: object-based geometry, product references, rule validation, and power calculations.

## Email delivery (Edge Function)
Routine email to customer on claim creation + warranty-certificate copy to installer/
supplier. Scaffolded in `supabase/functions/` — needs deploy + secrets to activate.

## Project Export (PDF)
Export functionality for:
- room drawings with heating layouts
- installed power and equipment lists
- product information
- suitable for customer delivery and project documentation

## Long-Term Vision
Professional engineering tool for electric heating design with:
- automatic heating layout
- power optimization
- installation validation
- full project documentation
- integration with supplier product databases

---

## Status for prosjektoversikten
På slutten av hver økt: oppdater `STATUS.md` (Fase, Sist oppdatert, Sist gjort, Neste steg, Blokkert av, Live). Behold formatet på feltlinjene nøyaktig.
