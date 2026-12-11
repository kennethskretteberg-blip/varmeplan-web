# 289 · Folie i et hurtigprosjektert rom — formatet

Skrevet 11.12.2026 (web, løp 281, prompt 289). **For 290** (appen skriver folien i prosjektet).
Fasiten er koden i `index.html`, seksjonen «289 · FOLIE I HURTIG PROSJEKTERING» (`_listSetRoomFoil`).

## Kort

Folie i et hurtigrom lagres som kabel og matte allerede gjør: **ett «kun label»-element på
toppnivå, med `roomId`**. Folie ligger i `strips` (samme array som tegnet folie), ikke i
`cables`/`mats`.

## Elementet (i `data.strips`)

```json
{ "id": 1, "roomId": 3, "productId": 128, "labelOnly": true, "length_cm": 1250 }
```

| Felt | Type | Enhet | Regel |
|---|---|---|---|
| `id` | heltall | – | Fra `counters.nextStripId` (øk telleren). Aldri lavere enn høyeste `id` i `strips` + 1. |
| `roomId` | heltall | – | Rommets `id`. Rommet må ha `listMode: true`. |
| `productId` | heltall | – | `heating_products.id` for et **folieprodukt** (kategori med `module_type = 'foil'`, i appen kategori 1). Et kabel- eller matteprodukt her blir ignorert av web. |
| `labelOnly` | `true` | – | Alltid `true`. Det er dette som gjør at web teller elementet, men aldri tegner det. |
| `length_cm` | heltall | **cm** | Samlet foliemengde i rommet. Montøren taster meter → `Math.round(m * 100)`. > 0. |

**Ikke skriv** `direction`, `pos_cm`, `start_cm` eller andre geometrifelt. Elementet har ingen
plassering; web hopper over `labelOnly` i tegning, treff, regelsjekk og minikart.

**Bredden** lagres ikke. Den leses fra katalogen (`netto_width_mm`, ellers `width_mm`), som for
tegnet folie. **Effekten** lagres ikke: `watt_per_lm × length_cm / 100` (ellers W/m² × nettobredde ×
lengde) — `_foilItemW`.

**Ett element per rom.** Har montøren flere lengder av samme produkt, legg dem sammen.
Web lager og redigerer bare ett folie-element per hurtigrom (ett produkt).

## Rommet (i `data.rooms`)

Som `quickProject.ts` skriver i dag, med disse verdiene for et folierom:

| Felt | Verdi |
|---|---|
| `listModType` | `'foil'` (i dag skriver appen `'cable'` eller `'mat'`) |
| `listFamily` | `famKey(item)` = `` `${product_family || name}|${voltage || 230}` `` (samme som i dag) |
| `listFamilyBy` | `'user'` (samme som i dag) |
| `listCount` | `1` |
| `listMix` | `null` |
| `listFoilProductId` | valgfri. Samme `productId` som elementet. |
| `listFoilLenM` | valgfri. Lengden i **meter** (tall, f.eks. `12.5`). |

`listFoilProductId` og `listFoilLenM` er bare web-skjemaets minne når et produkt er valgt, men
lengden ikke er skrevet ennå (da finnes ikke elementet). **Elementet er fasiten:** finnes det,
leser web produkt og lengde derfra. Appen trenger ikke skrive de to feltene.

## Teller

`counters.nextStripId` = høyeste `strips[].id` + 1. Bruk samme `nextId`-regel som for
`nextCableId`/`nextMatId` i `quickProject.ts` (aldri lavere enn det som finnes).
`mergeRoomsInto` må ta med `['strips', 'nextStripId']` i lista over elementtyper, ellers mister
fletting (274) folien.

## Hva web gjør med det

Målt i `_hurtigFolieRegressionTest289`:

- Lista (Hurtig prosjektering): Type «Folie», produktet, og lengden i kolonnen «CC / str. / lengde».
- Romstatistikk: effekt og foliareal (dekning = nettobredde × lengde).
- Materiallista (`_collectMaterialItems`), Visma-lim og GBAO10: én folielinje i meter (rundet opp
  til hele meter for bestilling, som tegnet folie, `_foilOrderQtyM`).
- PDF og Excel leser de samme kildene (`_roomProductRows`, `_collectMaterialItems`, `S.strips`),
  men er **ikke** kjørt i testen.
- Folietilbehør (`_computeFoilContext`): elementet teller som én foliebredde.
- Rommet regnes som «kalkyle» (`_listRoomDrawnState` = `'label'`), med «K»-merke i sidepanelet.
- «Fjern kalkyle» og bytte av Type til Kabel/Matte fjerner folie-elementet.

## Grenser

- Bare hurtigrom (`listMode: true`). Et tegnet rom kan ikke få folie fra lista; der tegnes folien.
- Rom med **både** kabel/matte og folie fra appen: web viser og teller alt, men når raden redigeres i
  web (Type, produkt, antall), erstattes alle lista-produkter i rommet med det nye valget — som for
  kabel + matte i dag.
- Eldre prosjekter uten folie åpnes som før (ingen nye felt på rommene, `strips` tom).
