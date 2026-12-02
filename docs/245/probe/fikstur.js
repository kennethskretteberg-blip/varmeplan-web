await _loadProducts();
window._performAutoSave = () => Promise.resolve(); window._scheduleAutoSave = () => {}; window._showToast = () => {};
window._pdfBranding = () => Promise.resolve(null);
if (VARIANT === "B") PRODUCT_IMAGE_BOX.fixedColumn = false;
const art = a => HEATING_PRODUCTS.find(p => p.article_no === a);
const rect = (x, y, w, h) => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
const mkRoom = (id, navn, pts) => ({ id, floorId: null, partId: null, name: navn, points: pts, walls: compWalls(pts), area: Math.abs(compArea(pts)), dims: [] });
S.cables = []; S.mats = []; S.matPaths = []; S.plates = []; S.aluboard = []; S.foilFree = []; S.zones = []; S.hindrings = []; S.stairs = []; S.strips = []; S.floors = [];
S.ui.activeFloorId = null; S.ui.activePartId = null;
S.project = { name: "Testprosjekt 245 – " + PROSJ, customer: "Test", parts: [], revision: 0, lastExportedAt: null, createdAt: 0 };
S.rooms = [mkRoom(1, "Stue", rect(0, 0, 600, 500)), mkRoom(2, "Bad", rect(700, 0, 400, 300)), mkRoom(3, "Gang", rect(0, 600, 500, 300))];
const fa = (id, q) => { const a = FOIL_ACCESSORIES.find(x => x.id === id); return { id: a.id, name: a.name, art_no: a.art_no, el_no: a.el_no, qty: q, unit: a.unit, type: "foil" }; };
const ca = (id, q) => { const a = CABLE_ACCESSORIES.find(x => x.id === id); return { id: a.id, name: a.name, art_no: a.art_no, el_no: a.el_no, qty: q, unit: a.unit, type: "cable" }; };
let items = [];
const kabel = (id, roomId, a) => { const p = art(a); return { id, roomId, productId: p.id, totalLength_cm: (p.cable_length_m || 10) * 100 }; };
if (PROSJ === "infloor") {
  S.cables = [kabel(1, 1, "CVA10088"), kabel(2, 2, "CVA10070"), kabel(3, 3, "CVA10090"), kabel(4, 3, "CVA10069")];
  items = [ca("kabel_strips", 300), ca("kabel_stalnett", 12)];
} else if (PROSJ === "folie") {
  let sid = 0; const strip = (roomId, a, pos, start, len) => ({ id: ++sid, roomId, productId: art(a).id, direction: "v", pos_cm: pos, start_cm: start, length_cm: len });
  S.strips = [strip(1, "CVA55005", 55, 20, 450), strip(1, "CVA55005", 160, 20, 450), strip(1, "CVA55003", 250, 20, 450), strip(3, "CVA55001", 30, 620, 250), strip(3, "CVA55003", 80, 620, 250)];
  items = [fa("underlagsplater", 60), fa("plast_over", 2), fa("tilkoblingsklemmer", 12), fa("kapton_disc", 100), fa("lerretstape", 2), fa("vulk_tape", 1),
    { id: "rkk_15_bla", name: RKK_PRODUCTS[0].name, art_no: RKK_PRODUCTS[0].art_no, el_no: RKK_PRODUCTS[0].el_no, qty: 1, unit: "rull 50m", type: "foil" }];
} else {
  S.cables = [kabel(1, 1, "CVA10300"), kabel(2, 1, "CVA10318"), kabel(3, 3, "CVA10361")];
  const m1 = art("CVA10600"), m2 = art("CVA10631");
  S.mats = [{ id: 1, roomId: 2, productId: m1.id, x_cm: 720, y_cm: 20, width_cm: 50, length_cm: 200, num_runs: 1, gap_cm: 5, rotation_deg: 0, matCoordV: 2 },
    { id: 2, roomId: 3, productId: m2.id, x_cm: 20, y_cm: 620, width_cm: 100, length_cm: 250, num_runs: 1, gap_cm: 5, rotation_deg: 0, matCoordV: 2 }];
}
_invalidateStripCache(); _invalidateCableCache && _invalidateCableCache(); _invalidateMatCache && _invalidateMatCache();
window.showAccessoriesModal = () => Promise.resolve({ items });
const Ekte = window.jspdf.jsPDF; let out = { feil: null }, bilder = 0, sisteY = 0, tekster = [];
window.jspdf.jsPDF = function (...a) { const d = new Ekte(...a), t0 = d.text.bind(d), b0 = d.addImage.bind(d);
  d.text = function (t, x, y, ...q) { if (typeof t === "string" && d.internal.getCurrentPageInfo().pageNumber === 1 && y < 280) { sisteY = Math.max(sisteY, y); tekster.push(t); } return t0(t, x, y, ...q); };
  d.addImage = function (...q) { if (String(q[6] || "").startsWith("vp245-")) bilder++; return b0(...q); };
  d.save = function () { const s = d.output(); out = { feil: null, sider: d.internal.getNumberOfPages(), b64: d.output("datauristring").split(",")[1], bilder: (s.match(/\/Subtype\s*\/Image/g) || []).length }; return d; }; return d; };
const full = HVA === "full";
try { await exportPDF({ cover: full, summary: full, floorplan: false, rooms: full ? S.rooms.map(r => r.id) : [], stairs: [], roomTable: full, stairTable: false,
  materialList: true, resistance: full, cableTable: full, pricing: false, discount: 0, showDGDB: false, docs: false, signature: false, freeText: "" }); }
catch (e) { out.feil = String((e && e.stack) || e).slice(0, 400); } finally { window.jspdf.jsPDF = Ekte; }
const navn = items.map(i => i.name).concat(HEATING_PRODUCTS.filter(p => S.cables.concat(S.strips, S.mats).some(o => o.productId === p.id)).map(p => p.name));
out.kortet = full ? [] : navn.filter(n => !tekster.some(t => t === n || t === n.split("²")[0]));
out.rader = bilder; out.sisteY = sisteY;
return out;
