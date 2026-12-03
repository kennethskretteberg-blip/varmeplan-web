(async () => {
  const t0 = performance.now();
  const t = _multiCableSeamCcRegressionTest257();
  const fail = t.results.filter(x => !x.ok).map(x => "ROD " + x.name + " => " + JSON.stringify(x.got));
  return "ok=" + t.ok + " " + t.results.filter(x => x.ok).length + "/" + t.results.length + " ms=" + Math.round(performance.now() - t0) + "\n" + fail.join("\n") + "\n"
    + t.tabell.map(r => r.rom + "\n   FOR   " + JSON.stringify(r["før"]) + "\n   ETTER " + JSON.stringify(r.etter)).join("\n");
})()
