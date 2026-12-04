// 262: én linje inn i STATUS.md (Sist oppdatert, Sist gjort, Neste steg) og én linje i PLAN 4.5.
import fs from "node:fs";
let s = fs.readFileSync("STATUS.md", "utf8");
const bytt = (fra, til) => { if (s.split(fra).length !== 2) throw new Error("treff != 1: " + fra); s = s.replace(fra, () => til); };
bytt("- **Sist oppdatert:** 03.12.2026", "- **Sist oppdatert:** 04.12.2026");
bytt("- **Sist gjort:** ", "- **Sist gjort:** 262 Varmeplan offline: kartlegging og plan (`main`, committet, ikke pushet, **ingen kode endret**): `docs/262/PLAN.md` (sju steg, tre med liten SQL) og `docs/262/SPØRSMÅL.md` (18 beslutninger med anbefaling). Målt på 438 prosjekter: median 6 kB, største 6,7 MB, plantegningene er 88 % av 107 MB. Funn i dagens kode: endringer sendes ikke av seg selv etter et nettbrudd, og gjenopprettingskopien kan slettes i stillhet. Montørappen kunne ikke leses. Før det: ");
bytt("- **Neste steg:** ", "- **Neste steg:** 262: Kenneth leser sammendraget øverst i `docs/262/PLAN.md` og svarer på `docs/262/SPØRSMÅL.md` (1–4 før steg 1; 18 om funnene skal rettes først). Deretter: ");
fs.writeFileSync("STATUS.md", s);
let p = fs.readFileSync("docs/262/PLAN.md", "utf8");
const f = "- Versjoner flettes ikke sammen. Valget gjelder hele prosjektet.";
if (p.split(f).length !== 2) throw new Error("PLAN: treff != 1");
p = p.replace(f, () => f + "\n- Den som fikk sin versjon erstattet, får beskjed neste gang prosjektet åpnes: «Kenneth valgte sin versjon 04.12. Din ligger i versjonshistorikken.» (spørsmål 7).");
fs.writeFileSync("docs/262/PLAN.md", p);
console.log("ok", s.split("\n").length, "linjer i STATUS,", p.length, "tegn i PLAN");
