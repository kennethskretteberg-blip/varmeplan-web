// 271: lite prosjekt -> PDF med forside. Kjores inne i en async-funksjon i siden (bilder.mjs).
try { await _loadProducts(); } catch (e) {}
window._performAutoSave = () => Promise.resolve(); window._scheduleAutoSave = () => {}; window._showToast = () => {};
window._pdfBranding = () => Promise.resolve(null);
const pts = [[0, 0], [600, 0], [600, 500], [0, 500]].map(a => ({ x: a[0], y: a[1] }));
S.cables = []; S.mats = []; S.matPaths = []; S.plates = []; S.aluboard = []; S.foilFree = []; S.zones = []; S.hindrings = []; S.stairs = []; S.strips = []; S.floors = [];
S.ui.activeFloorId = null; S.ui.activePartId = null;
S.project = { name: "Eksempelveien 1", customer: "Eksempel Elektro AS", parts: [], revision: 0, lastExportedAt: null, createdAt: 0 };
S.rooms = [{ id: 1, floorId: null, partId: null, name: "Stue", points: pts, walls: compWalls(pts), area: Math.abs(compArea(pts)), dims: [] }];
window.showAccessoriesModal = () => Promise.resolve({ items: [] });
const Ekte = window.jspdf.jsPDF; let out = { feil: null }, bilder = [];
window.jspdf.jsPDF = function (...a) { const d = new Ekte(...a), b0 = d.addImage.bind(d);
  d.addImage = function (...q) { bilder.push(String(q[6] || "") + "@s" + d.internal.getCurrentPageInfo().pageNumber); return b0(...q); };
  d.save = function () { out = { feil: null, sider: d.internal.getNumberOfPages(), b64: d.output("datauristring").split(",")[1] }; return d; }; return d; };
try { await exportPDF({ cover: true, summary: true, floorplan: false, rooms: [], stairs: [], roomTable: false, stairTable: false,
  materialList: false, resistance: false, cableTable: false, pricing: false, discount: 0, showDGDB: false, docs: false, signature: false, freeText: "" }); }
catch (e) { out.feil = String((e && e.stack) || e).slice(0, 400); } finally { window.jspdf.jsPDF = Ekte; }
out.bilder = bilder;
return out;
