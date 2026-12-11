# 281 – Prosjektlista: innholdet rett under overskriften

11.12.2026 · `main` · ikke pushet · ingen SQL · arbeidskopien var ren ved start.

## Årsak
Alle overskriftene var venstrestilt, mens Type-ikonet var midtstilt i cella. De andre kolonnene var venstrestilt
begge steder, så det var bare Type som var feil.

## Hva som er gjort
- **Midtstilt i overskrift og celle:** Av, Type, Status og Oppdatert. I Status gjelder det merket (også teksten
  inni), tilbud-/ordrelinja og knappene under (⋯ og «Vi fikk jobben»).
- **Venstrestilt i begge:** Firma og Prosjekt, som før. Avkrysning og ikoner er ikke endret.
- Bare CSS (blokken «281»), låst til prosjektlista. Kunder og Garantiportalen er ikke endret. Kolonnebredder,
  håndtak og lagring er som før.

## Kontroll
- Ny test `_plAlignRegressionTest281`: **65/65**. Måler på skjermen ved 1280 og 1800 px tabell, med og uten
  lagrede bredder, for leverandør, installatør og papirkurven (±4 px). 11 av 11 mutasjoner fanges.
- `_projectListColumnsRegressionTest277`: 62/62.
- Hele suiten uten innlogging: **129 tester og 9 røde før, 130 og 8 røde etter. Ingen nye røde.** Den niende før
  (`_vendorRegressionTest264` E3) er rød bare på tjeneren som serverer en gammel commit.
- Skjermbilder i `docs/281/` (`foer-…` / `etter-…`): fane 1920 og app 2560, lys og mørk. `-bredder` er med brede,
  lagrede kolonner.

## Ikke prøvd
En ekte installert app (bildene bruker iOS-klassen fra 280) og Windows. Installatør og papirkurv er prøvd med
testprosjekter, ikke innlogget som en installatør.
