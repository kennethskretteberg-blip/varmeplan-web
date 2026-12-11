# 279 – Neste prosjekt åpner i Liste-visning etter at forrige ble lukket i Liste

Kenneth 11.12.2026: «Når jeg avslutter et prosjekt fra LISTE-visning, så åpner neste prosjekt seg i LISTE.»

## STEG 0 – årsaken (skrevet før koden ble endret)

Gjenskapt i headless Chrome mot koden i `a1e5b65`, med to prosjekter laget i fanen og en liksom-server
(`docs/279/probe/repro.mjs`, tallene i `docs/279/probe/repro-foer.json`, bildet `docs/279/foer-B-etter-A-i-liste.png`).
Ekte `_openCloudProject`, `_restoreProject`, `_enterPart` og `showQuitDialog`. Ingenting er skrevet til databasen.

| Steg | `S.ui.partView` | `_partViewMode()` | `#list-module` | Chip |
|---|---|---|---|---|
| A åpnet | `{}` | canvas | finnes ikke | Lerret |
| A, trykk Liste | `{1:list}` | list | block | Liste |
| A lukket (prosjektlista) | `{1:list}` | – | **block** | Liste |
| **B åpnet** (aldri Liste) | `{}` | canvas | **block, med A sin rad** | Lerret |
| Nytt prosjekt etter A i Liste | **`{1:list}`** | **list** | block | Liste |

Det er altså tre hull, ikke ett. Alle kommer av at bare `_enterPart` la visningen på skjermen:

1. **Feilen Kenneth så.** Et prosjekt åpnes med `_restoreProject`, og den går ikke gjennom `_enterPart`.
   Den viste `#app` og tegnet lerretet, men rørte aldri `#list-module`. Tabellen fra A ble stående over B.
   Dataene til B var riktige (`partView` tom, chipen sa «Lerret»), men skjermen viste Liste, med rommene fra A.
   `_resetProjectState` (lukkingen) skjulte heller ikke tabellen.
2. **Samme hull, motsatt vei.** I en fersk fane åpnet et prosjekt lagret i Liste i lerretet, mens chipen sa
   «Liste». Det samme gjaldt en ren listedel (Hurtig prosjektering) som første del: lerretet vistes uten tabell
   (`docs/279/probe/fersk.mjs`). At A «husket» Liste i prøven over, var bare fordi tabellen sto igjen fra før.
3. **Nytt prosjekt arvet valget.** `_resetProjectState` nullstilte ikke `S.ui.partView`. Del-id-er begynner
   på 1 i hvert prosjekt, så «Nytt prosjekt» etter A i Liste fikk `{1:list}`, åpnet i Liste og **lagret det**.

Mistankene i prompten:

- `#list-module` skjules ikke ved lukking, og åpningen går ikke gjennom `_enterPart`: **bekreftet** (hull 1 og 2).
- `S.ui.partView` nullstilles ikke før B lastes: `_restoreProject` setter den riktig fra B sine data, så for
  åpning er den ikke årsaken. For **nytt** prosjekt er den det (hull 3).
- Like del-id-er i A og B: bekreftet som medvirkende i hull 3, ikke ved åpning.
- Offline-kopien og localStorage: **avkreftet**. Kopien åpnes med samme `_restoreProject`, og ingenting om
  visningen ligger i localStorage. Kopien hadde derfor samme feil som åpning fra skyen, av samme grunn.

## Rettelsen

Én funksjon legger visningen på skjermen, fra det åpne prosjektets egne data:

```js
function _partViewApply(){
  if(_partViewMode()==='list') _showListModule(); else _hideListModule();
  _updatePartViewChips();
}
```

Den kalles tre steder i `index.html`:

- `_enterPart` – en del åpnes eller byttes (erstatter de to linjene som sto der fra 059).
- `_restoreProject` – et prosjekt åpnes: sky, kopi på maskinen, fil, versjon.
- `_resetProjectState` – et prosjekt lukkes eller et nytt startes. Her tømmes også `S.ui.partView`.

Listetabellen er ikke endret. Lagringsformatet er ikke endret (`_format` urørt, ingen ny nøkkel). Ingen SQL.

## Kontroll

Samme prøve etter rettelsen (`docs/279/probe/repro-etter.json`, bildet `docs/279/etter-B-etter-A-i-liste.png`):

| Steg | `S.ui.partView` | `_partViewMode()` | `#list-module` | Chip |
|---|---|---|---|---|
| A lukket (prosjektlista) | `{}` | – | none | Lerret |
| B åpnet (aldri Liste) | `{}` | canvas | none | Lerret |
| A åpnet igjen | `{1:list}` | list | block | Liste |
| Nytt prosjekt etter A i Liste | `{}` | canvas | none | Lerret |

- **Ny test `_partViewResetRegressionTest279`: 28/28.** Den dekker de seks punktene i prompten, og i tillegg
  åpning fra kopien på maskinen (`_offAapneKopi` med et liksom-lager). Prosjektene lages i testen.
- **Mutasjonsprøven** (`docs/279/probe/mutasjon.mjs`) tar bort én del av rettelsen om gangen. Testen blir rød
  for 7 av 7.
- **Hele suiten uten innlogging:** 127 tester og 9 røde før, 128 og 8 røde etter (ingen nye; den niende, vendor 264 E3, var rød bare på tjeneren som serverte den gamle koden)
  (`docs/270/probe/alle-279-foer.json` og `alle-279-etter.json`). Eneste nye er 279-testen.
  `_vendorRegressionTest264` E3 er rød i før-kjøringen og grønn etter; forskjellen er tjeneren som serverte
  den gamle committen, ikke koden.
- Første utgave av testen gjorde `_sourceKeepRegressionTest278` A7 rød (den teller steder `_projSource`
  settes, og testen min satte den tilbake i oppryddingen). Linja er fjernet; `_restoreProject` leser merket
  inn igjen uansett.

## Ikke prøvd

- Innlogget mot ekte database, med Kenneths egne prosjekter.
- Ekte flymodus og ekte kopi i IndexedDB.
- Gjenoppretting fra versjonshistorikken og «Importer fra fil» hver for seg (begge går gjennom `_restoreProject`).

Valg og spørsmål står i `docs/279/SPØRSMÅL.md`. Viktigst: prosjekter lagret i Liste åpner nå faktisk i Liste,
og prosjekter som fikk valget lagret ved feilen, er ikke rettet.
