(async () => {
  try { await _loadProducts(); } catch (e) {}
  const t = await _wm2OverWarnTest();
  return "ok=" + t.ok + " " + t.results.length + "\n" + t.results.filter(x => !x.ok).map(x => x.name + " => " + JSON.stringify(x.got) + " (ventet " + JSON.stringify(x.expected) + ")").join("\n");
})()
