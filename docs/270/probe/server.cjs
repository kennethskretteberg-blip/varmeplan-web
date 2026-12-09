// 270 (fra 265): prøvetjener for arbeidskopien (serve-varmeplan.js slik den er nå), på egen port.
//   node docs/270/probe/server.cjs 4091
// Én bryter, styrt av en fil i denne mappa, så ingenting i rota av repoet røres under en test:
//   .sw-av finnes → /sw-av.txt svarer med INNHOLDET i .sw-av (så både riktig og feil tekst kan prøves)
const fs = require('fs');
const path = require('path');
const ROT = path.join(__dirname, '..', '..', '..');
const SWAV = path.join(ROT, 'sw-av.txt');
const BRYTER = path.join(__dirname, '.sw-av');
const ekteLes = fs.readFile;
fs.readFile = function (fil, ...rest) {
  const cb = rest[rest.length - 1];
  if (fil === SWAV && fs.existsSync(BRYTER)) return cb(null, fs.readFileSync(BRYTER));
  return ekteLes.call(fs, fil, ...rest);
};
process.env.PORT = process.argv[2] || '4091';
require('../../../serve-varmeplan.js');
