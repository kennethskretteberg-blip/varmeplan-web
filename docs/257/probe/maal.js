// 257: måler flerkabelutlegg: sømavstand, CC, lengde, dekning. Gjenoppretter S etterpå.
(async () => {
  try { await _loadProducts(); } catch (e) {}
  const P = n => HEATING_PRODUCTS.find(p => p.name === n);
  const savedRooms = S.rooms, savedH = S.hindrings, savedZ = S.zones, savedC = S.cables,
    sd = S.varmefolie.direction, se = S.varmefolie.dirExplicit, sn = S.counters.nextCableId;
  const mk = (id, pts) => ({ id, name: "T257", floorId: null, partId: null, shape: "polygon", wallThicknessCm: 0,
    points: pts.map(p => ({ x: p.x, y: p.y })), walls: [], dims: [], area: Math.abs(compArea(pts)), roomType: null, targetWm2: null });
  const rect = (w, h) => [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }];
  const perp = (c, k) => { const v = [];
    if (c.centerline) for (const p of c.centerline) v.push(p[k]);
    else if (c.runs && c.runs.length) for (const r of c.runs) v.push(r.pos_cm);
    return v.length ? [Math.min(...v), Math.max(...v)] : null; };
  const maal = (navn, pts, prodNavn, n, dir, hind) => {
    const pr = P(prodNavn); if (!pr) return { navn, feil: "produkt mangler: " + prodNavn };
    const RID = 995700;
    S.rooms = [mk(RID, pts)];
    S.hindrings = (hind || []).map((h, i) => ({ id: 995800 + i, type: "annet", label: "H", roomId: RID, floorId: null, points: h, clearance: "wall" }));
    S.zones = []; S.cables = []; S.counters.nextCableId = 1;
    S.varmefolie.direction = dir || null; S.varmefolie.dirExplicit = !!dir;
    const t0 = performance.now();
    let cs = null;
    try { cs = n >= 2 ? _autoFillNCables(RID, pr.id, n, dir || null) : [autoFillCable(RID, pr.id)]; } catch (e) { return { navn, feil: String(e.message) }; }
    const ms = Math.round(performance.now() - t0);
    if (!cs || !cs[0]) return { navn, feil: "ingen utlegg", ms };
    const d = cs[0].direction || dir || "v", k = d === "v" ? "x" : "y";
    const room = S.rooms[0];
    const ex = cs.map(c => perp(c, k));
    const pv = pts.map(p => p[k]); const lo = Math.min(...pv), hi = Math.max(...pv);
    const som = []; for (let i = 0; i + 1 < cs.length; i++) som.push(ex[i] && ex[i + 1] ? +(ex[i + 1][0] - ex[i][1]).toFixed(2) : null);
    const cc = cs.map(c => +(c.spacing_cm || 0).toFixed(2));
    const dek = _cableCoverageEst(room, cs);
    const W = cs.reduce((t, c) => t + (HEATING_PRODUCTS.find(p => p.id === c.productId).total_effect_w || 0), 0);
    const net = roomAreas(room).net / 10000;
    return { navn, dir: d, n: cs.length, motor: cs.map(c => c._engine).join("/"), cc: cc.join("/"), som: som.join("/"),
      somPerCc: som.map((s, i) => s == null ? null : +(s / cc[i]).toFixed(2)).join("/"),
      vegg: ex[0] && ex[ex.length - 1] ? [+(ex[0][0] - lo).toFixed(2), +(hi - ex[ex.length - 1][1]).toFixed(2)].join("/") : null,
      devPct: cs.map(c => { const t = HEATING_PRODUCTS.find(p => p.id === c.productId).cable_length_m * 100; return +(((c.totalLength_cm || 0) - t) / t * 100).toFixed(2); }).join("/"),
      gyldig: cs.map(c => c._geomOk).join("/"), kobl: cs.map(c => (c.connections || []).length).join("/"),
      dekPct: dek == null ? null : +(dek * 100).toFixed(1),
      wm2Flate: +(W / net).toFixed(0), wm2Lagt: dek ? +(W / net / dek).toFixed(0) : null, ms };
  };
  const ut = [];
  try {
    const L = [{ x: 0, y: 0 }, { x: 900, y: 0 }, { x: 900, y: 400 }, { x: 400, y: 400 }, { x: 400, y: 900 }, { x: 0, y: 900 }];
    const I30 = "InSnow 30T 2940W 98m";
    const sq = (x, y, s) => [{ x, y }, { x: x + s, y }, { x: x + s, y: y + s }, { x, y: y + s }];
    ut.push(maal("500x500 3x98m auto", rect(500, 500), I30, 3, null));
    ut.push(maal("500x500 3x98m v", rect(500, 500), I30, 3, "v"));
    ut.push(maal("500x500 3x98m h", rect(500, 500), I30, 3, "h"));
    ut.push(maal("500x500 2x98m v", rect(500, 500), I30, 2, "v"));
    ut.push(maal("500x500 4x98m v", rect(500, 500), I30, 4, "v"));
    ut.push(maal("500x500 4x98m h", rect(500, 500), I30, 4, "h"));
    ut.push(maal("700x400 3x98m v", rect(700, 400), I30, 3, "v"));
    ut.push(maal("700x400 3x98m h", rect(700, 400), I30, 3, "h"));
    ut.push(maal("300x1100 3x106.9m v", rect(300, 1100), "InSnow 30T 3210W 106.9m", 3, "v"));
    ut.push(maal("300x1100 3x106.9m h", rect(300, 1100), "InSnow 30T 3210W 106.9m", 3, "h"));
    const inf = HEATING_PRODUCTS.filter(p => /^InFloor 10T/.test(p.name) && p.cable_length_m >= 100).sort((a, b) => a.cable_length_m - b.cable_length_m);
    const ip = inf.find(p => p.cable_length_m >= 150) || inf[0];
    ut.push({ infloor: ip && ip.name });
    if (ip) {
      ut.push(maal("inne 600x500 2x auto", rect(600, 500), ip.name, 2, null));
      ut.push(maal("inne 800x500 2x auto", rect(800, 500), ip.name, 2, null));
      ut.push(maal("inne 820x822 3x auto", rect(820, 822), ip.name, 3, null));
      ut.push(maal("L-rom 2x auto", L, ip.name, 2, null));
      ut.push(maal("L-rom 3x auto", L, ip.name, 3, null));
      ut.push(maal("rekt+2 hindringer 820x822 2x", rect(820, 822), ip.name, 2, null, [sq(200, 300, 120), sq(560, 500, 120)]));
    }
    ut.push(maal("EN kabel 170x500 1x98m v", rect(170, 500), I30, 1, "v"));
    ut.push(maal("EN kabel 400x300 1x98m v", rect(400, 300), I30, 1, "v"));
  } finally {
    S.rooms = savedRooms; S.hindrings = savedH; S.zones = savedZ; S.cables = savedC;
    S.varmefolie.direction = sd; S.varmefolie.dirExplicit = se; S.counters.nextCableId = sn;
    if (typeof _invalidateCableCache === "function") _invalidateCableCache();
  }
  return ut.map(r => JSON.stringify(r)).join("\n");
})()
