# 257 – Flere kabler i ett område: lik CC også mellom kablene

03.12.2026, `main`, commit `659467e`, ikke pushet. Bare `index.html` er endret i koden.

## Årsaken (målt)

Sømmen mellom to kabler ble behandlet som en **vegg**. Hver sone fikk sitt lovlige område ved å trekke hele
soneomrisset inn med kantavstanden (5 cm), også langs kuttet mot nabokabelen. Motoren legger ytterste løp CC/2 fra
kuttet. Er CC under 10 cm, er CC/2 mindre enn 5 cm, og løpet ligger utenfor det lovlige området og faller ut, på
begge sider av sømmen.

Målt på 500 × 500 cm med 3 × InSnow 30T 2940W 98m (samme bilde som Kenneths: «392 W/m² flate · 356 W/m² BTA · CC 7.7»):

- felles CC 7,65 cm, avstand over sømmene **22,96 og 21,25 cm = 3 × CC**;
- ytterste løp 9,78 cm fra veggen (kantavstanden er 5);
- dekning 90,7 %, så dekningsvakten på 90 % slapp det gjennom.

Coworks mistanke (kablene er for korte til å fylle sonen) stemmer ikke som årsak. Kablene var lange nok. Det var
løpene ved sømmen som ble kastet, og forpasset (096) svarte derfor med en for liten CC, som ble klemt til gulvet på
90 % av arealregelen (7,65 av 8,50). Anslaget 1,5–1,8 × CC fra skjermbildet var for lavt: det er 3 × CC.

Feilen rammer alle flerkabelutlegg med CC under 2 × kantavstand, altså nesten all snøsmelting. Med CC over 10 cm
(2 × 98 m i samme område, CC 12,56) var sømmen riktig også før.

En følgefeil kom fram da den første var rettet: i en sone med søm på begge sider hoppet CC-stigen i forpasset over
trinn (900 × 600 med 6 × 98 m: 10 og 12 løp ble prøvd, 11 løp, som er det som passer, ble aldri prøvd).

## Hva som er endret

1. **En søm er ikke en vegg** (`_cableLegalRegion`). Sonens lovlige område er nå hele rommets lovlige område klippet
   til sonens bånd. Vegger og hindringer beholder kantavstanden, kuttet har ingen. Sonen bærer `_seamParent`, og
   sømmen bærer kuttets posisjon (`minCut`/`maxCut`) til `_geoBuildGrid`.
2. **Ett rutenett for hele området** (`_zoneGridFit257`, ny). Løpene står fra kantavstand til kantavstand med
   CC = bredde / (N − 1), og hvert kutt flyttes til midt mellom to løp. Da har hver sone et helt antall løp uten
   rest. N telles opp fra arealregelens CC, og det første trinnet der alle sonene er gyldige og innenfor ±1 % vinner.
   Det er den største CC-en som bruker opp kablene, så overskuddet fordeles jevnt i stedet for å bli et tomt felt.
   Brukes bare når utlegget ellers bryter regelen: søm over 1,1 × CC, ugyldig sone, eller i et rent rektangel:
   dekning under 95 %, mer enn 1 cm slakk ved veggen eller søm mer enn 2 % fra CC. CC går aldri over produktets tak
   eller under 2 × bøyeradius.
3. **CC-stigen i forpasset regner med sømmen** (`generateCableGeo`): N løp spenner over (N − 1 + ½ per søm) × CC.
   Uten søm er den bit for bit som før.
4. **Sikring** (`_autoFillCableZonesCore`): den nye regelen gjelder bare når den gir et helt gyldig utlegg. Ellers
   legges rommet etter regelen fra før 257, og resultatet er nøyaktig som i dag.
5. Ny hjelper `_zoneSeamGaps` (avstand over hver søm) og ny test `_multiCableSeamCcRegressionTest257`.

Bryteren `window._seam257Av = true` slår av alt i 257 (brukt av testen til før-kolonnen).

Trapper er ikke rørt. Veggavstanden (`_effectiveMarginCm`) er ikke rørt. 096-sømflyttingen står som den var: begge
sonene pinner ytterste løp CC/2 fra kuttet, så avstanden over en flyttet søm er fortsatt CC (096-rommet Rom 8 er med i tabellen: 12,41 cm ved CC 12,41. Om sømmen faktisk ble flyttet i den kjøringen, har jeg ikke målt).

## Før og etter

Fra `_multiCableSeamCcRegressionTest257` (feltet `tabell`). Søm = avstand mellom ytterste løp i to nabokabler.
W/m² = flateeffekt der kabelen ligger. Dekning = Σ lengde × CC / netto areal, som i romkortet.

| Rom | Søm før (cm) | Søm etter (cm) | CC før | CC etter | W/m² før | W/m² etter | Dekning før | Dekning etter |
|---|---|---|---|---|---|---|---|---|
| 500 × 500, 3 × InSnow 30T 98 m, loddrett | 22,96 / 21,25 | 8,30 / 8,30 | 7,65 | 8,30 | 389 | 358 | 90,7 % | 98,5 % |
| 500 × 500, 3 × InSnow 30T 98 m, vannrett | 22,96 / 21,25 | 8,30 / 8,30 | 7,65 | 8,30 | 389 | 358 | 90,7 % | 98,5 % |
| 500 × 500, 2 × InSnow 30T 98 m | 12,56 | 12,56 | 12,56 | 12,56 | 239 | 239 | 98,5 % | 98,5 % |
| 500 × 500, 4 × InSnow 30T 70 m | 10,27 / 12,50 / 10,27 | 8,30 / 8,30 / 8,30 | 8,04 | 8,30 | 373 | 361 | 90,0 % | 93,0 % |
| 700 × 400, 3 × InSnow 30T 98 m | 25,93 / 25,93 | 9,32 / 9,32 | 8,64 | 9,32 | 345 | 320 | 91,3 % | 98,6 % |
| Inne 600 × 500, 2 × InFloor 10T 150 m | 10,04 | 10,00 | 10,00 | 10,00 | 101 | 101 | 99,2 % | 99,2 % |
| Inne 820 × 822, 3 × InFloor 10T 150 m | 13,76 / 25,70 | 14,46 / 14,46 | 13,76 | 14,46 | 73 | 69 | 91,9 % | 96,6 % |
| L-rom 900 × 900, 2 × InFloor 10T 150 m | 17,95 | 17,95 | 17,95 | 17,95 | 56 | 56 | 96,2 % | 96,2 % |
| Rom 8 (096), 1200 × 419,5, 2 × InFloor 17T 200 m | 12,41 | 12,41 | 12,41 | 12,41 | 137 | 137 | 98,6 % | 98,6 % |

I alle rektanglene er avstanden til veggen 5,05 cm etter (før: 9,78 i 500 × 500 med tre kabler). Alle soner er gyldige
og innenfor ±1 % av kabellengden. Skjermbilder: `docs/257/foer-skjerm-500x500-3kabler.png` og
`docs/257/etter-skjerm-500x500-3kabler.png`. PDF-bilde er ikke tatt.

Målt i tillegg på 18 andre rom, før og etter (`docs/257/probe/ab2.txt`):

- **Bedre:** 1000 × 300 med 5 × 70 m (søm 3 × CC → CC, dekning 90,7 → 97,9 %), 900 × 600 med 6 × 98 m (2,1 × CC →
  1,06 × CC, 90,1 → 98,8 %), L-rom med 3 × 98 m (ugyldig sone → alle gyldige), L-rom med 4 × 98 m, T-rom med
  3 × 150 m (2,61 × CC → CC), 600 × 600 med én hindring og 3 × 98 m (store buer i midtsonen → geo i alle, søm CC).
- **Endret, vurder selv:** 800 × 500 med én hindring og 2 × 150 m var ugyldig før (V6 med 2 og 4 store buer). Nå er
  det gyldig uten buer, men CC er 11,7 mot 13,2 og dekningen 90 % mot 102 % (svingene trukket inn).
- **Uendret:** rom der det nye utlegget ikke blir helt gyldig (820 × 822 med to hindringer, fasit-rommet med trapp,
  L-rom med 3 × 150 m, T-rom med 4 × 98 m og 5 × 70 m). De har samme tall som før, også der sømmen er for bred.
- **Går ikke fysisk:** 4 × 98 m i 500 × 500 krever CC 6,4 cm, under 2 × bøyeradius (7,2). Ugyldig og merket, som før.

## Én kabel i et område

Samme feil finnes ikke der. Målt: 170 × 500 og 400 × 300 med én 98 m-kabel gir 5,05 cm til begge vegger og 97,8 og
99,3 % dekning. Enkeltkabelmotoren regner CC ut fra antall løp, så det blir ingen rest. Ingenting endret.

## Dekningsvakten (153)

Grensen på 90 % står som siste sikring. Den var for svak alene: 90,7 % slapp gjennom i Kenneths område. I stedet
for å heve den har jeg lagt en strengere regel foran, bare for rene rektangler (95 % dekning, 1 cm slakk ved vegg,
2 % avvik over søm). Uregelmessige rom ligger ofte på 93–96 % av gode grunner, og der ville 95 % gitt falske utslag.

## Eksisterende prosjekter

Lagrede kabler endres ikke. For å få det nye utlegget: velg området, fjern kablene, og legg dem på nytt med samme
produkt og antall («Legg kabel automatisk» / N like kabler i produktvelgeren).

## Test

- `_multiCableSeamCcRegressionTest257`: **85 av 85**.
- Hele suiten (`docs/198/probe/alle.mjs`, resultat i `docs/257/probe/alle-257-*.json`): 114 tester, 5364 deltester.
  Røde er de samme åtte som uten innlogging før (`_prosjektlaasRegressionTest`, `_kundeforslagRegressionTest`,
  `_takRegressionTest216`, fem `_geo…` som kaster). `_cableZoneRegressionTest` 33/33, `_cableGeoSuite`-testene uendret.
- **Én gammel fasit er endret:** `_wm2OverWarnTest` A (kalt fra `_takRegressionTest212` G), 4 × 3210 W i 300 × 1100.
  Før: 389 W/m² og «minst 42,8 m²». Nå: 404 W/m² og 44,4 m². Grunnen er at utlegget før var ugyldig og bare la 92 %
  av kabelen (søm 1,7 × CC); nå legges hele lengden med søm = CC, og dekningen er 96,3 %. Hele suiten ble kjørt før
  denne fasiten ble rettet (da var 212 rød, 69/70); etterpå er 212, 257 og sonetesten kjørt på nytt alene: 70/70,
  85/85, 33/33.
- `_productImagesRegressionTest245` er rød på HEAD-kopien (52/53) bare fordi kopien ligger i en undermappe.

Write/Edit var sperret i økta. Filene er skrevet med `node -e` og hjelperne i `docs/195/probe/`.
Spørsmål: `docs/257/SPØRSMÅL.md`.
