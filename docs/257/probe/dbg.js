(async () => {
  try { await _loadProducts(); } catch (e) {}
  const pr = HEATING_PRODUCTS.find(p => p.name === "InSnow 30T 2940W 98m");
  const sr = S.rooms, sd = S.varmefolie.direction, se = S.varmefolie.dirExplicit;
  const pts = [{ x: 0, y: 0 }, { x: 900, y: 0 }, { x: 900, y: 600 }, { x: 0, y: 600 }];
  const room = { id: 995700, name: "T", floorId: null, partId: null, shape: "polygon", wallThicknessCm: 0, points: pts, walls: [], dims: [], area: 540000, roomType: null, targetWm2: null };
  const ut = [];
  try {
    S.rooms = [room]; S.varmefolie.direction = "h"; S.varmefolie.dirExplicit = true;
    const prods = Array(6).fill(pr);
    ut.push("felles " + _zoneSharedCcFromGeo(room, prods, "h"));
    const b = _equalAreaBandBounds(room, "h", 6);
    ut.push("bounds " + b.join(","));
    for (let i = 0; i < 6; i++) {
      const sub = _clipPolygonToSlab(room.points, "y", b[i], b[i + 1]);
      const seam = { min: i > 0, max: i < 5 };
      if (seam.min) seam.minCut = b[i]; if (seam.max) seam.maxCut = b[i + 1];
      const tr = { id: "tmpx" + i, name: "", floorId: null, partId: null, shape: "polygon", wallThicknessCm: 0, points: sub, walls: [], area: compArea(sub), dims: [], roomType: null, targetWm2: null, _cableSeam: seam,
        _seamParent: { roomId: room.id, axis: "y", lo: seam.min ? b[i] : null, hi: seam.max ? b[i + 1] : null } };
      S.rooms.push(tr);
      const trace = [];
      const g = generateCableGeo(tr.id, pr.id, { direction: "h", startCorner: "bl", seam, noCornerRound: true, trace });
      const lg = _cableLegalRegion(tr.id, pr.id);
      S.rooms = S.rooms.filter(r => r !== tr);
      ut.push("sone " + i + " ok=" + g.ok + " cc=" + g.spacing_cm + " len=" + g.totalLength_cm + " reason=" + (g.reason || "") + " " + JSON.stringify(g.conflicts || []).slice(0, 300)
        + " legalY=" + JSON.stringify(lg.paths.map(p => [Math.min(...p.map(q => q.y)).toFixed(2), Math.max(...p.map(q => q.y)).toFixed(2)])));
      if (g.ok === false) ut.push(trace.slice(0, 40).map(t => JSON.stringify(t)).join("\n"));
    }
  } finally { S.rooms = sr; S.varmefolie.direction = sd; S.varmefolie.dirExplicit = se; }
  return ut.join("\n");
})()
