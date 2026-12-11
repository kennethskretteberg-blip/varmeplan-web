// 276: faste tekstbytter i testene (antall treff kontrolleres). Kjøres én gang.
const fs = require("fs");
let s = fs.readFileSync("index.html", "utf8");
const B = [
  ["_OM_MASKIN", "'vp_offline_maskin'", null],
  ["_offRowBtn(", "_offMenyPunkt(", null],
  [", omAv: _omDisabled };", " };", 1],
  ["omAv: _omDisabled, omIndex: _omIndex, ", "", 1],
  ["_omDisabled = false; _omIndex = new Map(); ", "", 1],
  ["_omDisabled = keep.omAv; _omIndex = keep.omIndex; ", "", 1],
  [" omAv: _omDisabled,", "", null],
  ["_omDisabled = keep.omAv; ", "", null],
  [" _omDisabled = keep.omAv;", "", null],
  ["/Ikke synket/.test(merkeE)", "/Ikke sendt/.test(merkeE)", 1],
  ["s.indexOf('_offRyddAndreBrukere()') < s.indexOf('_omAvstem()') && ", "", 1],
  ["flagg === true && srv.marks().length === 1, { f2", "flagg === true && srv.marks().length === 0, { f2", 1],
];
for (const [fra, til, n] of B) {
  const ant = s.split(fra).length - 1;
  if ((n != null && ant !== n) || ant === 0) { console.error("FEIL antall (" + ant + ") for: " + fra); process.exit(1); }
  s = s.split(fra).join(til);
  console.log(ant, "×", fra);
}
fs.writeFileSync("index.html", s);
