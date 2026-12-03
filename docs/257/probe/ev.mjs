// 257: kjører et uttrykk (fil) i en ny fane og skriver svaret.
//   node -e ' import("./docs/257/probe/ev.mjs") ' <fil.js> [skjermbilde.png|-] [url|-] [ut.json]
import { openPage } from "../../245/probe/cdpklient.mjs";
import fs from "node:fs";
const a = process.argv.slice(process.argv.findIndex(x => /\.js$/.test(x) && !/ev\.mjs$/.test(x)));
const [fil, shot, url, ut] = a;
const p = await openPage(url && url !== "-" ? url : "http://localhost:4000/");
try {
  const r = await p.eval(fs.readFileSync(fil, "utf8"));
  const s = typeof r === "string" ? r : JSON.stringify(r, null, 1);
  console.log(s);
  if (ut) fs.writeFileSync(ut, s);
  if (shot && shot !== "-") await p.shot(shot);
} catch (e) { console.log("FEIL", e.message); }
await p.close(); process.exit(0);
