// 276: prøvetjener for FØR-bildene. Som docs/270/probe/server.cjs (serve-varmeplan.js slik den er nå, med
// dev-innloggingen), men index.html leveres fra en commit (git show <ref>:index.html).
//   node -e ' require("./docs/276/probe/server-foer.cjs") ' x <port> <ref>
const fs = require("fs"), path = require("path"), cp = require("child_process");
const ROT = path.join(__dirname, "..", "..", "..");
const REF = process.argv[3] || "HEAD";
if (!/^[0-9a-zA-Z._\/-]+$/.test(REF)) { console.error("ugyldig ref"); process.exit(1); }
const INDEX = path.join(ROT, "index.html");
const gammel = cp.execFileSync("git", ["show", REF + ":index.html"], { cwd: ROT, maxBuffer: 1 << 28 });
const ekteLes = fs.readFile;
fs.readFile = function (fil, ...rest) {
  const cb = rest[rest.length - 1];
  if (fil === INDEX) return cb(null, gammel);
  return ekteLes.call(fs, fil, ...rest);
};
process.env.PORT = process.argv[2] || "4278";
require("../../../serve-varmeplan.js");
