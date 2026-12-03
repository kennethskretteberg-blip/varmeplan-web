(async () => {
  try { await _loadProducts(); } catch (e) {}
  const ut = [];
  for (const n of ["_takRegressionTest212", "_multiCableSeamCcRegressionTest257", "_cableZoneRegressionTest"]) {
    const t = await window[n]();
    ut.push(n + " " + t.results.filter(x => x.ok).length + "/" + t.results.length + " " + t.results.filter(x => !x.ok).map(x => x.name).join(" | "));
  }
  return ut.join("\n");
})()
