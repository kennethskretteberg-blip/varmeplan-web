// 265: prøvetjener for arbeidskopien (serve-varmeplan.js slik den er nå), på egen port.
//   node docs/265/probe/server.cjs 4066
// To brytere, styrt av filer i denne mappa, så ingenting i rota av repoet røres under en test:
//   .endret  finnes → index.html serveres med en ekstra kommentar til slutt («en ny versjon er lagt ut»)
//   .sw-av   finnes → /sw-av.txt svarer med nødbryter-merket
const fs = require('fs');
const path = require('path');
const ROT = path.join(__dirname, '..', '..', '..');
const INDEX = path.join(ROT, 'index.html');
const SWAV = path.join(ROT, 'sw-av.txt');
const ekteLes = fs.readFile;
fs.readFile = function (fil, ...rest) {
  const cb = rest[rest.length - 1];
  if (fil === SWAV && fs.existsSync(path.join(__dirname, '.sw-av'))) return cb(null, Buffer.from('VARMEPLAN-SW-AV\n'));
  if (fil === INDEX && fs.existsSync(path.join(__dirname, '.endret'))) {
    return ekteLes.call(fs, fil, (err, data) => cb(err, err ? data : Buffer.concat([data, Buffer.from('\n<!-- 265-proeve: endret ' + fs.readFileSync(path.join(__dirname, '.endret'), 'utf8').trim() + ' -->\n')])));
  }
  return ekteLes.call(fs, fil, ...rest);
};
process.env.PORT = process.argv[2] || '4066';
require('../../../serve-varmeplan.js');
