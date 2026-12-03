// 257: skjermbilde av 500 x 500 med 3 x InSnow 30T 98 m (utendørs del), lagt med «N like kabler».
//   node -e ' import("./docs/257/probe/skjerm.mjs") ' <tag> [url]
import { openPage } from "../../245/probe/cdpklient.mjs";
const a = process.argv.slice(1).filter(x => !/^-/.test(x));
const tag = a[0] || "etter", url = a[1] || "http://localhost:4000/";
const p = await openPage(url, 9333, 2, 1400, 900);
const r = await p.eval(`(async () => {
  try { await _loadProducts(); } catch (e) {}
  window._performAutoSave = () => Promise.resolve(); window._scheduleAutoSave = () => {}; window._showToast = () => {};
  for (const id of ["auth-screen", "project-list-screen"]) { const el = document.getElementById(id); if (el) el.style.display = "none"; }
  document.getElementById("app").style.display = "flex"; resizeCanvas();
  const pts = [{ x: 0, y: 0 }, { x: 500, y: 0 }, { x: 500, y: 500 }, { x: 0, y: 500 }];
  S.cables = []; S.mats = []; S.matPaths = []; S.plates = []; S.aluboard = []; S.zones = []; S.hindrings = []; S.stairs = []; S.foilFree = []; S.strips = []; S.floatingDims = [];
  S.project = { name: "257 sømtest", customer: "Test", projectNo: 257, revision: 0, lastExportedAt: null, createdAt: Date.now(), parts: [{ id: 71, name: "Utendørs snøsmelting", moduleType: "snow" }] };
  S.floors = [{ id: 1, name: "Uteareal", order: 1, partId: 71 }];
  S.ui.activePartId = 71; S.ui.activeFloorId = 1; S.ui.theme = "light"; document.body.classList.remove("dark"); document.body.classList.add("light");
  S.rooms = [{ id: 31, floorId: 1, partId: 71, name: "Område 1", points: pts, walls: compWalls(pts), area: Math.abs(compArea(pts)), dims: [], wallThicknessCm: 0, annotOffsets: {} }];
  S.counters.nextCableId = 7000;
  const pr = HEATING_PRODUCTS.find(q => q.name === "InSnow 30T 2940W 98m");
  S.varmefolie.direction = "v"; S.varmefolie.dirExplicit = true;
  const cs = _autoFillNCables(31, pr.id, 3, "v");
  for (const c of cs) S.cables.push(c);
  if (typeof _invalidateCableCache === "function") _invalidateCableCache();
  S.ui.selectedRoomId = null;
  S.view.zoom = Math.min(_cvW() / 640, _cvH() / 640) / BASE_SCALE; S.view.panX = 250; S.view.panY = 250;
  try { renderSidebar(); updateCtxBar(); } catch (e) {}
  render();
  const xs = cs.map(c => { const v = c.centerline.map(q => q.x); return [Math.min(...v), Math.max(...v)]; });
  const b = canvas.getBoundingClientRect();
  return { x: b.left, y: b.top, width: b.width, height: b.height, cc: cs.map(c => +c.spacing_cm.toFixed(2)),
    som: [xs[1][0] - xs[0][1], xs[2][0] - xs[1][1]].map(v => +v.toFixed(2)), vegg: [+xs[0][0].toFixed(2), +(500 - xs[2][1]).toFixed(2)], modul: _roomModuleType(31) };
})()`.split("{").join("{").split("}").join("}"));
console.log(tag, JSON.stringify(r));
await p.shot("docs/257/" + tag + "-skjerm-500x500-3kabler.png", { x: r.x, y: r.y, width: r.width, height: r.height });
await p.close(); process.exit(0);
