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
    const T = [{ x: 0, y: 0 }, { x: 1000, y: 0 }, { x: 1000, y: 300 }, { x: 650, y: 300 }, { x: 650, y: 800 }, { x: 350, y: 800 }, { x: 350, y: 300 }, { x: 0, y: 300 }];
    const FASIT = [[0,0],[0,415],[613,415],[613,633],[1497,633],[1497,448],[1665,448],[1665,222],[1398,222],[1398,362],[905,362],[905,0]].map(a => ({ x: a[0], y: a[1] }));
    const STAIR = [[380,90],[519,90],[519,316],[380,316]].map(a => ({ x: a[0], y: a[1] }));
    const sq = (x, y, s) => [{ x, y }, { x: x + s, y }, { x: x + s, y: y + s }, { x, y: y + s }];
    const I150 = "InFloor 10T 1500W 150m", I200 = "InFloor 10T 2000W 200m", S98 = "InSnow 30T 2940W 98m", S70 = "InSnow 30T 2100W 70m";
    const C = [
      ["rekt 820x822 +2 hind 2x150", rect(820, 822), I150, 2, null, [sq(200, 300, 120), sq(560, 500, 120)]],
      ["rekt 820x822 +2 hind 2x200", rect(820, 822), I200, 2, null, [sq(200, 300, 120), sq(560, 500, 120)]],
      ["rekt 800x500 +1 hind 2x150", rect(800, 500), I150, 2, null, [sq(550, 200, 100)]],
      ["rekt 600x600 +1 hind 3x98 ute", rect(600, 600), S98, 3, null, [sq(250, 250, 80)]],
      ["rekt 600x600 +1 hind kant 3x98 ute", rect(600, 600), S98, 3, "v", [sq(170, 0, 60)]],
      ["FASIT+trapp 2x150", FASIT, I150, 2, null, [STAIR]],
      ["L 2x150", L, I150, 2, null], ["L 3x150", L, I150, 3, null], ["L 3x98 ute", L, S98, 3, null], ["L 4x98 ute v", L, S98, 4, "v"], ["L 4x98 ute h", L, S98, 4, "h"],
      ["T 3x150", T, I150, 3, null], ["T 4x98 ute", T, S98, 4, null], ["T 5x70 ute", T, S70, 5, null],
      ["rekt 1000x300 5x70 ute v", rect(1000, 300), S70, 5, "v"], ["rekt 640x380 3x70 ute", rect(640, 380), S70, 3, null],
      ["rekt 450x450 2x98 ute", rect(450, 450), S98, 2, null], ["rekt 900x600 6x98 ute", rect(900, 600), S98, 6, null],
    ];
    for (const c of C) for (const av of [true, false]) {
      window._seam257Av = av;
      const r = maal(c[0], c[1], c[2], c[3], c[4], c[5]);
      r.navn = (av ? "FOR   " : "ETTER ") + r.navn;
      ut.push(r);
    }
  } finally {
    window._seam257Av = false;
    S.rooms = savedRooms; S.hindrings = savedH; S.zones = savedZ; S.cables = savedC;
    S.varmefolie.direction = sd; S.varmefolie.dirExplicit = se; S.counters.nextCableId = sn;
    if (typeof _invalidateCableCache === "function") _invalidateCableCache();
  }
  return ut.map(r => JSON.stringify(r)).join("\n");
})()
