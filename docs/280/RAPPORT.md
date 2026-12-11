# 280 – Prosjektlista: bredere i den installerte appen, og smalere «Prosjektert av»

11.12.2026 · `main` · ikke pushet · ingen SQL · arbeidskopien var ren ved start.

## Hva som er gjort

**1. Bredere i den installerte appen.** Dashbordet er 1800 px bredt i appen og 1280 px i en nettleserfane, som før.
Tallet står ett sted: `--dash-max-w-app` i CSS-blokken «280 · BREDERE DASHBORD I DEN INSTALLERTE APPEN».
- Ren CSS: `@media (display-mode: standalone), (display-mode: window-controls-overlay)` – virker fra første
  tegning, uten blink. For iOS setter et lite skript nederst i `<head>` klassen `vp-ios-app` på `<html>`.
- Kundens flater (`?present=`, `?kunde=`, `?forslag=`, `?invite=`) og innebygd visning (`?embed=app`,
  `body.app-embed`) får aldri den brede grensen (klassen `vp-smal-flate`, satt av samme skript).
- På en skjerm smalere enn 1800 px fyller dashbordet bredden, uten rulling sidelengs (målt på 1440 px).
- **Toppen:** hele dashbordet følger samme grense. Logo, knapper, Nøkkeltall/Snarveier/Verktøy og fanene er
  midtstilt og ser ut som før; søkefeltet og streken under fanene er like brede som tabellen.
- Ekstra plass går til Firma og Prosjekt. Av, Type, Status, Oppdatert og ikonene beholder bredden.

**2. «Av» i stedet for «Prosjektert av» – overalt.** Overskriften viser «Av», med «Prosjektert av» når du holder
over. Kolonnen er 44 px (før 121 px). Håndtaket og dobbeltklikk virker som før, og en bredde som alt er lagret
på kolonnen, beholdes. Prosjektinfo, PDF og kundesider er ikke rørt.

## Målt på den ekte lista (213 prosjekter, innlogget, bare lesing)

| | Tabell | Firma | Prosjekt | Av | Type | Status | Oppdatert |
|---|---|---|---|---|---|---|---|
| Fane 1920 px, før | 1267 (35 px for bred) | 295 | 314 | 121 | 47 | 109 | 150 |
| Fane 1920 px, etter | 1232 (går opp) | 314 | 334 | 44 | 47 | 109 | 150 |
| App 2560 px, etter | 1752 | 566 | 602 | 44 | 47 | 109 | 150 |
| App 1440 px, etter | 1387 | 389 | 414 | 44 | 47 | 109 | 150 |

Bivirkning i fanen: før var tabellen 35 px bredere enn plassen, så datoen i «Oppdatert» lå delvis bak ikonene
(`foer-fane-1920-lys-liste.png`). Nå går den akkurat opp.


## Kontroll

- Ny test `_dashWidthRegressionTest280`: **27/27**. Mutasjonsprøven (`docs/280/probe/mutasjon.mjs`) fanger 13 av 13.
- `_projectListColumnsRegressionTest277`: 62/62.
- Hele suiten uten innlogging: **128 tester og 9 røde før, 129 og 8 røde etter. Ingen nye røde.**
  De 8 er røde også før: `_prosjektlaasRegressionTest`, `_kundeforslagRegressionTest`, fem `_geo*` og
  `_takRegressionTest216` (13/16 før, 56/58 etter; kjørt alene gir den 56/58 med de samme to røde også på koden
  fra før). Den niende før, `_vendorRegressionTest264` E3, er grønn etter (rød bare på tjeneren som serverer en
  gammel commit).
- Første etter-kjøring ble forkastet: bildeskriptet mitt hadde logget inn på samme port, så suiten gikk innlogget
  og kunne ikke sammenlignes. Økta ble fjernet og hele suiten kjørt på nytt.
- Skjermbilder i `docs/280/`: `foer-…` og `etter-…` for fane 1920, app 2560 og app 1440, lys og mørk, hele
  skjermen og et utsnitt av lista (`…-liste.png`).

## Ikke prøvd

- **En ekte installert app.** Headless Chrome kan ikke settes i app-modus. Bildene merket «app» og testen bruker
  iOS-klassen, som har nøyaktig samme regel som `@media`-blokken (testen sjekker at de er like). Selve treffet
  på `display-mode` må ses i appen.
- iPhone/iPad, Windows, og ekte mus på håndtaket.

## Prøv selv

1. Åpne den installerte appen på den store skjermen: lista skal være 1800 px bred.
2. Åpne varmeplan.no i en vanlig fane: 1280 px som før, og kolonnen heter «Av».
3. Hold over «Av»: «Prosjektert av».
4. Har du dratt i kolonnene før, står de som du satte dem. «Tilbakestill kolonner» i Verktøy gir det nye oppsettet.

## Annet

- Write/Edit var sperret i denne økta. Alt er skrevet med patchverktøyene i `docs/195/probe/` (som i tidligere
  løp); patchene ligger i `docs/280/probe/` (`p1`–`p4`, `t1`, `c1`).
- Valg og spørsmål: `docs/280/SPØRSMÅL.md` (viktigst 1 om toppen, 4 om lagrede bredder, 7 om ekte app).
