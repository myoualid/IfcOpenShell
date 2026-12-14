// apps/model/src/main.ts
import * as lib from "@aeco-dev/bonsaiweb";
import {
  attachUndo,
  authorStep,
  clashPointInViewer,
  createContext,
  createEngine,
  download,
  exportModel,
  fitAll,
  liveFile,
  loadAuthoring,
  loadModel,
  newModel,
  openLiveFile,
  redo,
  runOperation,
  select,
  subscribe,
  undo
} from "@aeco-dev/bonsaiweb";
import { colorInput, dropdown, el, field, iconButton, isTyping, numberInput, spreadsheet, textInput } from "@aeco-dev/bonsaiweb/gui";

// apps/model/src/example.ts
function starterLibrary(author2, file2) {
  const materials2 = [
    ["Brick", "brick", [0.66, 0.33, 0.24]],
    ["Insulation", "insulation", [0.93, 0.84, 0.45]],
    ["Block", "block", [0.72, 0.72, 0.7]],
    ["Plaster", "plaster", [0.94, 0.93, 0.9]],
    ["Plasterboard", "gypsum", [0.9, 0.9, 0.88]],
    ["Timber stud", "wood", [0.78, 0.62, 0.42]],
    ["Concrete", "concrete", [0.62, 0.62, 0.6]],
    ["Screed", "concrete", [0.7, 0.69, 0.66]],
    ["Steel", "steel", [0.35, 0.4, 0.46]],
    ["Timber", "wood", [0.6, 0.42, 0.26]],
    ["Aluminium", "aluminium", [0.8, 0.82, 0.84]],
    ["Glass", "glass", [0.62, 0.78, 0.88]]
  ];
  for (const [name, category, color] of materials2) author2.addMaterial(file2, { name, category, color });
  return {
    cavity: author2.addType(file2, { ifcClass: "IfcWallType", name: "Cavity wall 300", layers: [
      { name: "Outer leaf", material: "Brick", thickness: 0.1 },
      { name: "Insulation", material: "Insulation", thickness: 0.1 },
      { name: "Inner leaf", material: "Block", thickness: 0.085 },
      { name: "Finish", material: "Plaster", thickness: 0.015 }
    ] }),
    partition: author2.addType(file2, { ifcClass: "IfcWallType", name: "Stud partition 100", predefinedType: "PARTITIONING", layers: [
      { name: "Board", material: "Plasterboard", thickness: 0.0125 },
      { name: "Studs", material: "Timber stud", thickness: 0.075 },
      { name: "Board", material: "Plasterboard", thickness: 0.0125 }
    ] }),
    slab: author2.addType(file2, { ifcClass: "IfcSlabType", name: "Concrete slab 250", layers: [
      { name: "Structure", material: "Concrete", thickness: 0.2 },
      { name: "Screed", material: "Screed", thickness: 0.05 }
    ] }),
    column: author2.addType(file2, { ifcClass: "IfcColumnType", name: "SHS 150", profile: { ifcClass: "IfcRectangleHollowProfileDef", name: "SHS150x8", params: { XDim: 0.15, YDim: 0.15, WallThickness: 8e-3 }, material: "Steel" } }),
    beam: author2.addType(file2, { ifcClass: "IfcBeamType", name: "IPE 200", profile: { ifcClass: "IfcIShapeProfileDef", name: "IPE200", params: { OverallWidth: 0.1, OverallDepth: 0.2, WebThickness: 56e-4, FlangeThickness: 85e-4 }, material: "Steel" } }),
    door: author2.addType(file2, { ifcClass: "IfcDoorType", name: "Front door 1000", opening: { width: 1, height: 2.1 } }),
    internal: author2.addType(file2, { ifcClass: "IfcDoorType", name: "Internal door 800", opening: { width: 0.8, height: 2.04 } }),
    window: author2.addType(file2, { ifcClass: "IfcWindowType", name: "Window 1200", opening: { width: 1.2, height: 1.2, sill: 0.9, operation: "DOUBLE_PANEL_VERTICAL" } })
  };
}
function exampleHouse(author2, file2) {
  const types2 = starterLibrary(author2, file2);
  const ground = author2.readStoreys(file2)[0].guid;
  author2.addStorey(file2, { name: "First Floor", elevation: 2.8 });
  const height = 2.8;
  const corners = [[0, 0], [9, 0], [9, 6], [0, 6]];
  const walls2 = corners.map((start, i) => author2.addWall(file2, { type: types2.cavity, start, end: corners[(i + 1) % 4], height, storey: ground }).guid);
  walls2.forEach((wall, i) => author2.joinWalls(file2, wall, walls2[(i + 1) % 4]));
  const partition = author2.addWall(file2, { type: types2.partition, start: [5.5, 0.5], end: [5.5, 5.5], height, storey: ground }).guid;
  author2.joinWalls(file2, walls2[0], partition);
  author2.joinWalls(file2, walls2[2], partition);
  const [front, east, back, west] = walls2;
  author2.addFilling(file2, { type: types2.door, wall: front, offset: 1.6 });
  author2.addFilling(file2, { type: types2.window, wall: front, offset: 3.6 });
  author2.addFilling(file2, { type: types2.window, wall: front, offset: 6.8 });
  author2.addFilling(file2, { type: types2.window, wall: east, offset: 2.4 });
  author2.addFilling(file2, { type: types2.window, wall: back, offset: 1.6 });
  author2.addFilling(file2, { type: types2.window, wall: back, offset: 5.4 });
  author2.addFilling(file2, { type: types2.window, wall: west, offset: 2.4 });
  author2.addFilling(file2, { type: types2.internal, wall: partition, offset: 3.4 });
  author2.addSlab(file2, { type: types2.slab, outline: [[-0.15, -0.15], [9.15, -0.15], [9.15, 6.15], [-0.15, 6.15]], storey: ground });
  author2.addColumn(file2, { type: types2.column, at: [0.6, -2], height: 2.6, storey: ground });
  author2.addColumn(file2, { type: types2.column, at: [3, -2], height: 2.6, storey: ground });
  author2.addBeam(file2, { type: types2.beam, start: [0.6, -2], end: [3, -2], height: 2.8, storey: ground });
  return types2;
}

// apps/model/src/main.ts
var TOOLS = [
  { tool: "select", icon: "arrow_selector_tool", title: "Select", key: "v" },
  { tool: "wall", icon: "fence", title: "Wall: click the start, then each corner", key: "w" },
  { tool: "slab", icon: "square", title: "Slab: click each corner; click the first point or press Enter to close", key: "s" },
  { tool: "column", icon: "view_column", title: "Column: click a point", key: "c" },
  { tool: "beam", icon: "horizontal_rule", title: "Beam: click the start and the end", key: "b" },
  { tool: "door", icon: "door_front", title: "Door: click on a wall", key: "d" },
  { tool: "window", icon: "window", title: "Window: click on a wall", key: "n" },
  { tool: "join", icon: "join", title: "Join: click two walls, for an L or a T", key: "j" }
];
var CLASSES = {
  wall: ["IfcWallType"],
  slab: ["IfcSlabType"],
  column: ["IfcColumnType"],
  beam: ["IfcBeamType", "IfcMemberType"],
  door: ["IfcDoorType"],
  window: ["IfcWindowType"]
};
var GROUPS = [
  { kind: "wall", title: "Walls" },
  { kind: "slab", title: "Slabs" },
  { kind: "column", title: "Columns" },
  { kind: "beam", title: "Beams" },
  { kind: "door", title: "Doors" },
  { kind: "window", title: "Windows" }
];
var kindOfClass = (ifcClass) => GROUPS.find((group) => CLASSES[group.kind].includes(ifcClass.endsWith("Type") ? ifcClass : `${ifcClass}Type`))?.kind ?? null;
var GRID = 0.1;
var SNAP_PX = 12;
var mm = (metres) => Math.round(metres * 1e3 * 10) / 10;
var words = (text2) => text2.replace(/^Ifc/, "").replace(/Type$/, " type");
var choices = (values) => Object.fromEntries(values.map((value) => [value, value]));
var hex = ([r, g, b]) => `#${[r, g, b].map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("")}`;
var rgb = (text2) => [1, 3, 5].map((i) => parseInt(text2.slice(i, i + 2), 16) / 255);
var viewer = el("div", { id: "viewer" });
var engine = await createEngine(viewer);
var context = createContext(engine);
attachUndo(context);
var author = await loadAuthoring();
var state = {
  modelId: null,
  tool: "select",
  /** the type of each tool */
  active: {},
  storey: null,
  /** the type in the editor, when no element is selected */
  editing: null,
  layer: 0,
  constituent: 0,
  material: null,
  /** the points of the drawing, and the point under the pointer */
  points: [],
  hover: null,
  /** join: the first wall */
  joinFirst: null,
  busy: ""
};
var types = [];
var materials = [];
var storeys = [];
var walls = [];
var file = () => state.modelId ? liveFile(context, state.modelId) : null;
var typeOf = (guid) => types.find((item) => item.guid === guid) ?? null;
var storey = () => storeys.find((item) => item.guid === state.storey) ?? storeys[0] ?? null;
var elevation = () => storey()?.elevation ?? 0;
var typesOf = (kind) => types.filter((item) => CLASSES[kind].includes(item.ifcClass));
var activeType = (kind) => typeOf(state.active[kind]) ?? typesOf(kind)[0] ?? null;
function selected() {
  const guid = context.selection[0];
  const ifc = file();
  if (!guid || !ifc) return null;
  try {
    const element = author.readElement(ifc, guid);
    return kindOfClass(element.ifcClass) ? element : null;
  } catch {
    return null;
  }
}
function reread() {
  const ifc = file();
  if (!ifc) return;
  types = author.readTypes(ifc);
  materials = author.readMaterials(ifc);
  storeys = author.readStoreys(ifc);
  walls = ifc.byType("IfcWall").map((wall) => author.readElement(ifc, wall.get("GlobalId")));
  if (!storeys.some((item) => item.guid === state.storey)) state.storey = storeys[0]?.guid ?? null;
  if (state.editing && !typeOf(state.editing)) state.editing = null;
  paint();
}
async function edit(label, change) {
  if (!state.modelId) return void 0;
  try {
    return await authorStep(context, state.modelId, label, change);
  } catch (error) {
    alert(error.message);
    return void 0;
  }
}
function homography(from, to) {
  const rows = [];
  from.forEach(([x, y], i) => {
    const [u, v] = to[i];
    rows.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
    rows.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  });
  for (let c = 0; c < 8; c++) {
    let pivot = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(rows[r][c]) > Math.abs(rows[pivot][c])) pivot = r;
    if (Math.abs(rows[pivot][c]) < 1e-12) return null;
    [rows[c], rows[pivot]] = [rows[pivot], rows[c]];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const f = rows[r][c] / rows[c][c];
      for (let k = c; k < 9; k++) rows[r][k] -= f * rows[c][k];
    }
  }
  return [...rows.map((row, i) => row[8] / row[i]), 1];
}
var applyH = (h, [x, y]) => {
  const w = h[6] * x + h[7] * y + h[8];
  return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w];
};
function toScreen([x, y], z = elevation()) {
  const at = clashPointInViewer(context, [x, y, z]);
  const p = at ? engine.viewer?.projectWorld(at) : null;
  return p ? [p.x, p.y] : null;
}
function toPlan(screen) {
  const centre = [0, 0];
  for (const size of [20, 5, 1]) {
    const plan = [[centre[0] - size, centre[1] - size], [centre[0] + size, centre[1] - size], [centre[0] + size, centre[1] + size], [centre[0] - size, centre[1] + size]];
    const shown = plan.map((p) => toScreen(p));
    if (shown.some((p) => !p)) continue;
    const h = homography(shown, plan);
    if (h) return applyH(h, screen);
  }
  return null;
}
function toModel(point) {
  const o = clashPointInViewer(context, [0, 0, 0]);
  const x = clashPointInViewer(context, [1, 0, 0]);
  const y = clashPointInViewer(context, [0, 1, 0]);
  if (!o || !x || !y) return null;
  const d = point.map((v, i) => v - o[i]);
  const dot = (axis) => axis.reduce((sum, v, i) => sum + (v - o[i]) * d[i], 0);
  return [dot(x), dot(y)];
}
async function surfacePoint(event) {
  const box = viewer.getBoundingClientRect();
  const hit = await engine.viewer?.pickSurface(event.clientX - box.left, event.clientY - box.top);
  return (hit ? toModel(hit.point) : null) ?? planPoint(event);
}
var ON_WALLS = ["door", "window", "join"];
function planPoint(event) {
  const box = viewer.getBoundingClientRect();
  const screen = [event.clientX - box.left, event.clientY - box.top];
  const raw = toPlan(screen);
  if (!raw || event.shiftKey) return raw;
  const ends = walls.filter((wall) => wall.storey === storey()?.guid).flatMap((wall) => [wall.start, wall.end]).concat(state.points);
  for (const end of ends) {
    const at = toScreen(end);
    if (at && Math.hypot(at[0] - screen[0], at[1] - screen[1]) < SNAP_PX) return end;
  }
  return [Math.round(raw[0] / GRID) * GRID, Math.round(raw[1] / GRID) * GRID].map((v) => Math.round(v * 1e3) / 1e3);
}
function wallAt(point) {
  let best = null;
  for (const wall of walls.filter((item) => item.storey === storey()?.guid)) {
    const [sx, sy] = wall.start, [ex, ey] = wall.end;
    const length = Math.hypot(ex - sx, ey - sy);
    const along = ((point[0] - sx) * (ex - sx) + (point[1] - sy) * (ey - sy)) / length;
    const off = Math.abs((point[0] - sx) * (ey - sy) - (point[1] - sy) * (ex - sx)) / length;
    const thickness = typeOf(wall.type)?.thickness ?? 0.2;
    if (along < 0 || along > length || off > thickness / 2 + 0.3) continue;
    if (!best || off < best.off) best = { wall, along, length, off };
  }
  return best;
}
function fillingAt(point, kind) {
  const found = wallAt(point);
  const width = activeType(kind)?.opening?.width ?? 1;
  if (!found || found.length < width + 0.1) return null;
  const offset = Math.min(Math.max(found.along - width / 2, 0.05), found.length - width - 0.05);
  return { wall: found.wall, offset: Math.round(offset * 100) / 100, width };
}
async function place(point, kind) {
  const level = storey()?.guid;
  if (kind === "join") {
    const found = wallAt(point);
    if (!found) return;
    if (!state.joinFirst || state.joinFirst === found.wall.guid) {
      state.joinFirst = found.wall.guid;
      paint();
      return;
    }
    const first = state.joinFirst;
    state.joinFirst = null;
    await edit("Join walls", (a, ifc) => a.joinWalls(ifc, first, found.wall.guid));
    return;
  }
  if (kind === "select") return;
  const type = activeType(kind);
  if (!type) return alert(`Add a ${kind} type first`);
  if (kind === "column") {
    await edit("Add a column", (a, ifc) => a.addColumn(ifc, { type: type.guid, at: point, height: 3, storey: level }));
  } else if (kind === "door" || kind === "window") {
    const at = fillingAt(point, kind);
    if (!at) return;
    await edit(`Add a ${kind}`, (a, ifc) => a.addFilling(ifc, { type: type.guid, wall: at.wall.guid, offset: at.offset }));
  } else if (kind === "wall") {
    const last = state.points.at(-1);
    if (last && (last[0] !== point[0] || last[1] !== point[1])) {
      const before = walls.find((wall) => wall.guid === previousWall);
      const made = await edit("Add a wall", (a, ifc) => {
        const wall = a.addWall(ifc, { type: type.guid, start: last, end: point, height: 3, storey: level });
        if (before) wall.changed.push(...a.joinWalls(ifc, before.guid, wall.guid).changed);
        return wall;
      });
      previousWall = made?.guid ?? null;
    }
    state.points = [point];
  } else if (kind === "beam") {
    const last = state.points[0];
    if (!last) {
      state.points = [point];
    } else {
      state.points = [];
      await edit("Add a beam", (a, ifc) => a.addBeam(ifc, { type: type.guid, start: last, end: point, height: 3, storey: level }));
    }
  } else if (kind === "slab") {
    const first = state.points[0];
    if (first && state.points.length > 2 && first[0] === point[0] && first[1] === point[1]) await closeSlab();
    else state.points.push(point);
  }
  paint();
}
var previousWall = null;
async function closeSlab() {
  const outline = state.points;
  const type = activeType("slab");
  state.points = [];
  if (type && outline.length > 2) await edit("Add a slab", (a, ifc) => a.addSlab(ifc, { type: type.guid, outline, storey: storey()?.guid }));
}
function useTool(tool) {
  state.tool = tool;
  state.points = [];
  state.joinFirst = null;
  previousWall = null;
  paint();
}
var down = null;
viewer.addEventListener("pointerdown", (event) => {
  down = event.button === 0 ? { x: event.clientX, y: event.clientY } : null;
}, true);
viewer.addEventListener("pointerup", (event) => {
  const click = down && Math.hypot(event.clientX - down.x, event.clientY - down.y) < 5;
  down = null;
  if (!click || state.tool === "select") return;
  event.stopPropagation();
  const tool = state.tool;
  void (ON_WALLS.includes(tool) ? surfacePoint(event) : Promise.resolve(planPoint(event))).then((point) => point && place(point, tool));
}, true);
viewer.addEventListener("click", (event) => {
  if (state.tool !== "select") event.stopPropagation();
}, true);
viewer.addEventListener("pointermove", (event) => {
  if (state.tool === "select") return;
  if (ON_WALLS.includes(state.tool)) {
    void surfacePoint(event).then((point) => {
      state.hover = point;
      paintOverlay();
    });
    return;
  }
  state.hover = planPoint(event);
  paintOverlay();
});
viewer.addEventListener("pointerleave", () => {
  state.hover = null;
  paintOverlay();
});
var overlay = document.createElementNS("http://www.w3.org/2000/svg", "svg");
overlay.classList.add("Overlay");
var toolButtons = new Map(TOOLS.map((item) => [item.tool, iconButton(item.icon, `${item.title} (${item.key.toUpperCase()})`, () => useTool(item.tool))]));
var storeyChoice = dropdown({}, "", (guid) => {
  state.storey = guid;
  state.points = [];
  paint();
});
var fileInput = el("input", { type: "file", accept: ".ifc", hidden: true });
fileInput.addEventListener("change", () => {
  const chosen = fileInput.files?.[0];
  fileInput.value = "";
  if (chosen) void open(chosen);
});
var hint = el("div", { class: "Hint" });
var busyNote = el("div", { class: "Busy" });
var header = el(
  "header",
  { class: "Top" },
  el("div", { class: "Brand" }, el("img", { src: "../files/favicon.png", alt: "" }), "Bonsai Web Model"),
  el("div", { class: "Tools" }, ...toolButtons.values()),
  el("div", { class: "Inline" }, "Storey", storeyChoice, iconButton("add", "Add a storey above the top one", () => void addStorey())),
  el("div", { class: "Grow" }),
  iconButton("undo", "Undo (Ctrl+Z)", () => void undo(context)),
  iconButton("redo", "Redo (Ctrl+Y)", () => void redo(context)),
  iconButton("note_add", "New model", () => void startNew(false)),
  iconButton("folder_open", "Open an IFC file", () => fileInput.click()),
  iconButton("download", "Save the IFC file", () => void save())
);
var library = el("aside", { class: "Library" });
var inspector = el("aside", { class: "Inspector" });
document.body.append(el("div", { class: "App" }, header, library, el("main", { class: "View" }, viewer, overlay, hint, busyNote), inspector, fileInput));
async function addStorey() {
  const top = storeys.at(-1);
  const elevation2 = (top?.elevation ?? 0) + 3;
  const guid = await edit("Add a storey", (a, ifc) => a.addStorey(ifc, { name: `Level ${storeys.length}`, elevation: elevation2 }));
  if (guid) state.storey = guid;
}
async function save() {
  if (!state.modelId) return;
  const blob = await exportModel(context, state.modelId, "ifc");
  if (blob) download(blob, blob.name);
}
var materialSheet = spreadsheet([], {
  key: (row) => row.name,
  numbers: false,
  columns: [
    { key: "color", title: "", width: "36px", sortable: false, render: (row) => {
      const input = colorInput(row.color ? hex(row.color) : "#cccccc");
      input.addEventListener("change", () => void edit("Material colour", (a, ifc) => a.editMaterial(ifc, row.name, { color: rgb(input.value) })));
      return input;
    } },
    { key: "name", title: "Material", edit: "text" },
    { key: "category", title: "Category", edit: "text", width: "90px" },
    { key: "uses", title: "Uses", align: "end", width: "48px" }
  ],
  onSelect: (key) => {
    state.material = key;
  },
  onEdit: (key, column, value) => void edit("Edit a material", (a, ifc) => a.editMaterial(ifc, key, { [column]: String(value) }))
});
async function addType(kind) {
  const ifcClass = CLASSES[kind][0];
  const name = `New ${words(ifcClass).replace(/ type$/, "").toLowerCase()} type ${typesOf(kind).length + 1}`;
  const guid = await edit("Add a type", (a, ifc) => a.addType(ifc, { ifcClass, name }));
  if (guid) pickType(kind, guid);
}
function pickType(kind, guid) {
  state.active[kind] = guid;
  state.editing = guid;
  state.layer = 0;
  state.constituent = 0;
  if (context.selection.length) void runOperation(context, select, []);
  paint();
}
function paintLibrary() {
  const groups = GROUPS.map(({ kind, title }) => el(
    "section",
    { class: "Group" },
    el("div", { class: "Group-head" }, el("span", {}, title), iconButton("add", `Add a ${kind} type`, () => void addType(kind))),
    ...typesOf(kind).map((type) => {
      const row = el(
        "button",
        { class: `Type${activeType(kind)?.guid === type.guid ? " is-active" : ""}${state.editing === type.guid ? " is-editing" : ""}`, title: `${words(type.ifcClass)}: ${type.count} elements` },
        el("span", { class: "Grow" }, type.name || "Unnamed"),
        el("span", { class: "Muted" }, type.kind === "layers" ? `${mm(type.thickness)} mm` : type.profile?.name ?? (type.opening ? `${mm(type.opening.width)} \xD7 ${mm(type.opening.height)}` : "")),
        el("span", { class: "Count" }, String(type.count))
      );
      row.addEventListener("click", () => pickType(kind, type.guid));
      return row;
    })
  ));
  materialSheet.update(materials);
  library.replaceChildren(
    el("h2", {}, "Types"),
    ...groups,
    el(
      "div",
      { class: "Group-head" },
      el("span", {}, "Materials"),
      iconButton("add", "Add a material", () => void edit("Add a material", (a, ifc) => void a.addMaterial(ifc, { name: `Material ${materials.length + 1}`, color: [0.8, 0.8, 0.8] }))),
      iconButton("delete", "Remove the selected material (when nothing uses it)", () => {
        const name = state.material;
        if (name) void edit("Remove a material", (a, ifc) => a.removeMaterial(ifc, name));
      })
    ),
    materialSheet
  );
}
var number = (value, onChange, step = 1) => {
  const input = numberInput(value, step);
  input.addEventListener("change", () => {
    if (input.value !== "" && Number.isFinite(Number(input.value))) onChange(Number(input.value));
  });
  return input;
};
var text = (value, onChange) => {
  const input = textInput(value);
  input.addEventListener("change", () => onChange(input.value));
  return input;
};
var materialChoice = (value, onChange) => dropdown(choices(materials.map((item) => item.name)), value, onChange);
function elementPanel(element) {
  const kind = kindOfClass(element.ifcClass);
  const guid = element.guid;
  const rows = [
    field("Type", dropdown(Object.fromEntries(typesOf(kind).map((type) => [type.guid, type.name])), element.type ?? "", (type) => void edit("Change the type", (a, ifc) => a.setElementType(ifc, guid, type)))),
    field("Storey", el("span", { class: "Value" }, storeys.find((item) => item.guid === element.storey)?.name ?? ""))
  ];
  if (element.start && element.end && element.ifcClass === "IfcWall") {
    const move = (which, axis) => (value) => {
      const point = [...element[which]];
      point[axis] = value / 1e3;
      void edit("Move a wall", (a, ifc) => a.editWall(ifc, guid, { [which]: point }));
    };
    rows.push(
      field("Start X, Y (mm)", el("div", { class: "Pair" }, number(mm(element.start[0]), move("start", 0)), number(mm(element.start[1]), move("start", 1)))),
      field("End X, Y (mm)", el("div", { class: "Pair" }, number(mm(element.end[0]), move("end", 0)), number(mm(element.end[1]), move("end", 1)))),
      field("Length (mm)", el("span", { class: "Value" }, String(mm(Math.hypot(element.end[0] - element.start[0], element.end[1] - element.start[1])))))
    );
  }
  if (element.height !== void 0) rows.push(field(element.ifcClass === "IfcBeam" || element.ifcClass === "IfcMember" ? "Top above the storey (mm)" : "Height (mm)", number(mm(element.height), (value) => void edit("Change the height", (a, ifc) => a.setHeight(ifc, guid, value / 1e3)))));
  if (element.at) rows.push(field("At X, Y (mm)", el("span", { class: "Value" }, `${mm(element.at[0])}, ${mm(element.at[1])}`)));
  if (element.outline) rows.push(field("Outline", el("span", { class: "Value" }, `${element.outline.length} corners`)));
  if (element.offset !== void 0) rows.push(field("From the start of the wall (mm)", number(mm(element.offset), (value) => void edit("Move along the wall", (a, ifc) => a.moveFilling(ifc, guid, value / 1e3)))));
  return [
    el(
      "div",
      { class: "Inspector-head" },
      el("div", { class: "Grow" }, el("h2", {}, words(element.ifcClass)), el("div", { class: "Muted Mono" }, guid)),
      iconButton("edit", "Edit the type", () => element.type && pickType(kind, element.type)),
      iconButton("delete", "Delete (Del)", () => void remove())
    ),
    el("div", { class: "Form" }, ...rows)
  ];
}
async function remove() {
  const guids = [...context.selection];
  await runOperation(context, select, []);
  if (guids.length) await edit("Delete", (a, ifc) => {
    const all = { guid: null, changed: [], removed: [] };
    for (const guid of guids) {
      try {
        const done = a.removeElement(ifc, guid);
        all.changed.push(...done.changed);
        all.removed.push(...done.removed);
      } catch {
      }
    }
    return all;
  });
}
function typePanel(type) {
  const guid = type.guid;
  const parts = [
    el(
      "div",
      { class: "Inspector-head" },
      el("div", { class: "Grow" }, el("h2", {}, words(type.ifcClass)), el("div", { class: "Muted" }, `${type.count} element${type.count === 1 ? "" : "s"}`)),
      iconButton("content_copy", "Duplicate the type", () => void duplicate(type)),
      iconButton("delete", "Remove the type (when no element uses it)", () => void edit("Remove a type", (a, ifc) => a.removeType(ifc, guid)))
    ),
    el(
      "div",
      { class: "Form" },
      field("Name", text(type.name, (name) => void edit("Rename a type", (a, ifc) => a.editType(ifc, guid, { name })))),
      field("Predefined type", text(type.predefinedType, (predefinedType) => void edit("Predefined type", (a, ifc) => a.editType(ifc, guid, { predefinedType }))))
    )
  ];
  if (type.kind === "layers") parts.push(...layersPanel(type));
  if (type.kind === "profile" && type.profile) parts.push(...profilePanel(type));
  if (type.kind === "opening") parts.push(...openingPanel(type));
  return parts;
}
async function duplicate(type) {
  const copy = await edit("Duplicate a type", (a, ifc) => a.duplicateType(ifc, type.guid));
  const kind = kindOfClass(type.ifcClass);
  if (copy && kind) pickType(kind, copy);
}
function layersPanel(type) {
  const guid = type.guid;
  const rows = type.layers.map((layer, index) => ({ id: String(index), index, name: layer.name, material: layer.material, thickness: mm(layer.thickness) }));
  const sheet = spreadsheet(rows, {
    selected: String(state.layer),
    columns: [
      { key: "name", title: "Layer", edit: "text" },
      { key: "material", title: "Material", edit: choices(materials.map((item) => item.name)) },
      { key: "thickness", title: "mm", edit: "number", align: "end", width: "64px" }
    ],
    onSelect: (key) => {
      state.layer = Number(key);
    },
    onEdit: (key, column, value) => void edit("Edit a layer", (a, ifc) => a.editLayer(ifc, guid, Number(key), column === "thickness" ? { thickness: Number(value) / 1e3 } : { [column]: String(value) }))
  });
  const move = (by) => {
    const to = state.layer + by;
    if (to < 0 || to >= rows.length) return;
    const from = state.layer;
    state.layer = to;
    void edit("Move a layer", (a, ifc) => a.moveLayer(ifc, guid, from, to));
  };
  return [
    el(
      "div",
      { class: "Section-head" },
      el("span", { class: "Grow" }, `Layers, outside first \xB7 ${mm(type.thickness)} mm`),
      iconButton("arrow_upward", "Move the layer out", () => move(-1)),
      iconButton("arrow_downward", "Move the layer in", () => move(1)),
      iconButton("delete", "Remove the layer", () => void edit("Remove a layer", (a, ifc) => a.removeLayer(ifc, guid, state.layer))),
      iconButton("add", "Add a layer", () => void edit("Add a layer", (a, ifc) => a.addLayer(ifc, guid, { material: materials[0]?.name ?? "Concrete", thickness: 0.05 })))
    ),
    sheet,
    layerDiagram(type)
  ];
}
function layerDiagram(type) {
  const total = type.thickness || 1;
  return el("div", { class: "Layers" }, ...type.layers.map((layer, index) => {
    const color = materials.find((item) => item.name === layer.material)?.color;
    return el("div", { class: `Layer${index === state.layer ? " is-on" : ""}`, title: `${layer.name || layer.material}: ${mm(layer.thickness)} mm`, style: { flex: String(layer.thickness / total), background: color ? hex(color) : "#888" } });
  }));
}
function profilePanel(type) {
  const guid = type.guid;
  const profile = type.profile;
  return [
    el("div", { class: "Section-head" }, el("span", { class: "Grow" }, "Profile")),
    el(
      "div",
      { class: "Form" },
      field("Shape", dropdown(Object.fromEntries(Object.keys(author.PROFILE_PARAMS).map((key) => [key, words(key).replace(/ProfileDef$/, "")])), profile.ifcClass, (ifcClass) => {
        const size = Math.max(...Object.values(profile.params), 0.2);
        const params = Object.fromEntries(author.PROFILE_PARAMS[ifcClass].map((key) => [key, /Thickness/.test(key) ? size / 20 : /Radius/.test(key) ? size / 2 : size]));
        void edit("Change the profile", (a, ifc) => a.setProfile(ifc, guid, { ifcClass, params }));
      })),
      field("Name", text(profile.name, (name) => void edit("Rename the profile", (a, ifc) => a.setProfile(ifc, guid, { name })))),
      ...(author.PROFILE_PARAMS[profile.ifcClass] ?? []).map((key) => field(`${key} (mm)`, number(mm(profile.params[key] ?? 0), (value) => void edit("Edit the profile", (a, ifc) => a.setProfile(ifc, guid, { params: { [key]: value / 1e3 } })), 0.1))),
      field("Material", materialChoice(profile.material, (material) => void edit("Profile material", (a, ifc) => a.setProfile(ifc, guid, { material }))))
    )
  ];
}
function openingPanel(type) {
  const guid = type.guid;
  const opening = type.opening;
  const door = type.ifcClass === "IfcDoorType";
  const set = (changes) => void edit("Edit the opening", (a, ifc) => a.setOpening(ifc, guid, changes));
  const sheet = spreadsheet(type.constituents.map((item, index) => ({ id: String(index), ...item })), {
    selected: String(state.constituent),
    columns: [
      { key: "name", title: "Constituent", edit: "text" },
      { key: "material", title: "Material", edit: choices(materials.map((item) => item.name)) },
      { key: "fraction", title: "Fraction", edit: "number", align: "end", width: "64px" }
    ],
    onSelect: (key) => {
      state.constituent = Number(key);
    },
    onEdit: (key, column, value) => void edit("Edit a constituent", (a, ifc) => a.editConstituentOf(ifc, guid, Number(key), column === "fraction" ? { fraction: value === "" ? null : Number(value) } : { [column]: String(value) }))
  });
  return [
    el("div", { class: "Section-head" }, el("span", { class: "Grow" }, door ? "Door" : "Window")),
    el(
      "div",
      { class: "Form" },
      field("Width (mm)", number(mm(opening.width), (value) => set({ width: value / 1e3 }))),
      field("Height (mm)", number(mm(opening.height), (value) => set({ height: value / 1e3 }))),
      field("Sill (mm)", number(mm(opening.sill), (value) => set({ sill: value / 1e3 }))),
      field(door ? "Operation" : "Partitioning", dropdown(choices(door ? author.DOOR_OPERATIONS : Object.keys(author.WINDOW_PARTITIONS)), opening.operation, (operation) => set({ operation })))
    ),
    el(
      "div",
      { class: "Section-head" },
      el("span", { class: "Grow" }, "Constituents"),
      iconButton("delete", "Remove the constituent", () => void edit("Remove a constituent", (a, ifc) => a.removeConstituentOf(ifc, guid, state.constituent))),
      iconButton("add", "Add a constituent", () => void edit("Add a constituent", (a, ifc) => a.addConstituentOf(ifc, guid, { name: "Part", material: materials[0]?.name ?? "Timber", fraction: null })))
    ),
    sheet
  ];
}
function paintInspector() {
  const element = selected();
  const type = typeOf(state.editing);
  if (element) inspector.replaceChildren(...elementPanel(element));
  else if (type) inspector.replaceChildren(...typePanel(type));
  else inspector.replaceChildren(el("div", { class: "Empty" }, el("h2", {}, "Nothing selected"), el("p", { class: "Muted" }, "Select an element in the view, or a type in the library. Pick a tool to draw: the type of the tool is the one marked in the library.")));
}
function paintOverlay() {
  const box = viewer.getBoundingClientRect();
  overlay.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
  const svg = (tag, attributes) => {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
    return node;
  };
  const shapes = [];
  const line = (points, className) => {
    const shown = points.map((p) => toScreen(p));
    if (shown.some((p) => !p) || shown.length < 2) return;
    shapes.push(svg("polyline", { points: shown.map((p) => p.join(",")).join(" "), class: className }));
  };
  const label = (at, words2) => {
    const p = toScreen(at);
    if (!p) return;
    const node = svg("text", { x: p[0] + 12, y: p[1] - 12, class: "Label" });
    node.textContent = words2;
    shapes.push(node);
  };
  const hover = state.hover;
  const tool = state.tool;
  if (hover && tool !== "select") {
    const p = toScreen(hover);
    if (p) shapes.push(svg("circle", { cx: p[0], cy: p[1], r: 4, class: "Snap" }));
    const last = state.points.at(-1);
    if ((tool === "wall" || tool === "beam") && last) {
      line([last, hover], "Draft");
      label(hover, `${mm(Math.hypot(hover[0] - last[0], hover[1] - last[1]))} mm`);
    } else if (tool === "slab" && state.points.length) {
      line([...state.points, hover, state.points[0]], "Draft");
    } else if (tool === "door" || tool === "window" || tool === "join") {
      const at = tool === "join" ? wallAt(hover) : fillingAt(hover, tool);
      if (at) {
        const [sx, sy] = at.wall.start, [ex, ey] = at.wall.end;
        const length = Math.hypot(ex - sx, ey - sy);
        const along = (d) => [sx + (ex - sx) * d / length, sy + (ey - sy) * d / length];
        if ("offset" in at) {
          line([along(at.offset), along(at.offset + at.width)], "Draft Thick");
          label(hover, `${mm(at.offset)} mm from the start`);
        } else line([at.wall.start, at.wall.end], "Draft Thick");
      }
    } else {
      label(hover, `${mm(hover[0])}, ${mm(hover[1])}`);
    }
  }
  const first = walls.find((wall) => wall.guid === state.joinFirst);
  if (tool === "join" && first) line([first.start, first.end], "Picked");
  overlay.replaceChildren(...shapes);
}
var HINTS = {
  select: "Click an element to select it. Drag to turn the view.",
  wall: "Click the start, then each corner. Esc ends the wall. Shift: no snap.",
  slab: "Click each corner. Click the first point or press Enter to close.",
  column: "Click a point to place a column.",
  beam: "Click the start, then the end of the beam.",
  door: "Click on a wall to put a door in it.",
  window: "Click on a wall to put a window in it.",
  join: "Click two walls: their ends join in an L or a T."
};
function paint() {
  for (const [tool, item] of toolButtons) item.classList.toggle("is-active", tool === state.tool);
  storeyChoice.replaceChildren(...storeys.map((item) => el("option", { value: item.guid }, `${item.name} (${mm(item.elevation)})`)));
  storeyChoice.value = storey()?.guid ?? "";
  const kind = state.tool === "select" || state.tool === "join" ? null : state.tool;
  hint.textContent = kind ? `${activeType(kind)?.name ?? `No ${kind} type`} \xB7 ${HINTS[state.tool]}` : HINTS[state.tool];
  busyNote.hidden = !state.busy;
  busyNote.textContent = state.busy;
  paintLibrary();
  paintInspector();
  paintOverlay();
}
async function busy(note, work) {
  state.busy = note;
  paint();
  try {
    return await work();
  } finally {
    state.busy = "";
    paint();
  }
}
async function startNew(example) {
  await busy("Making the model\u2026", async () => {
    for (const model of [...context.models]) await runOperation(context, lib.removeModel, model.id);
    const { modelId } = await runOperation(context, newModel);
    state.modelId = modelId;
    state.editing = null;
    state.active = {};
    await edit(example ? "Example house" : "Starter library", (a, ifc) => {
      if (example) exampleHouse(a, ifc);
      else starterLibrary(a, ifc);
      return { guid: null, changed: ifc.byType("IfcProduct").map((item) => String(item.get("GlobalId"))), removed: [] };
    });
    reread();
    await runOperation(context, fitAll);
    engine.viewer?.setCamera({ yaw: 225 });
  });
}
async function open(source2) {
  await busy(`Opening ${typeof source2 === "string" ? decodeURIComponent(source2.split("/").pop() ?? "") : source2.name}\u2026`, async () => {
    for (const model of [...context.models]) await runOperation(context, lib.removeModel, model.id);
    const { modelIds } = await loadModel(context, source2);
    const id = modelIds[0] ?? null;
    if (id) await openLiveFile(context, id);
    state.modelId = id;
    state.editing = null;
    state.active = {};
    reread();
    await runOperation(context, fitAll);
  });
}
subscribe(context, (data) => data.models.map((item) => `${item.id}:${item.revision}:${item.live}`).join(" "), () => reread());
subscribe(context, (data) => data.selection.join(" "), () => {
  if (context.selection.length && state.tool !== "select") return void runOperation(context, select, []);
  if (context.selection.length) state.editing = null;
  paint();
});
var camera = "";
var follow = () => {
  const now = JSON.stringify(engine.viewer?.getCamera() ?? null);
  if (now !== camera && state.tool !== "select") paintOverlay();
  camera = now;
  requestAnimationFrame(follow);
};
requestAnimationFrame(follow);
window.addEventListener("keydown", (event) => {
  if (isTyping() || event.altKey) return;
  const key = event.key.toLowerCase();
  const command = event.ctrlKey || event.metaKey;
  if (command && key === "z") void (event.shiftKey ? redo(context) : undo(context));
  else if (command && key === "y") void redo(context);
  else if (command) return;
  else if (key === "escape") {
    if (state.points.length || state.joinFirst) {
      state.points = [];
      state.joinFirst = null;
      previousWall = null;
      paint();
    } else useTool("select");
  } else if (key === "enter" && state.tool === "slab") void closeSlab().then(paint);
  else if (key === "delete" || key === "backspace") void remove();
  else {
    const tool = TOOLS.find((item) => item.key === key);
    if (!tool) return;
    useTool(tool.tool);
  }
  event.preventDefault();
  event.stopPropagation();
}, true);
window.bonsai = { engine, context, lib, author, state, ready: false };
paint();
var source = new URLSearchParams(location.search).get("src");
if (source) await open(new URL(source, location.href).href);
else await startNew(true);
window.bonsai.ready = true;
