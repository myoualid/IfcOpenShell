// apps/structural/src/main.ts
import * as lib from "@aeco-dev/bonsaiweb";
import {
  addLoad,
  addLoadCase,
  addLoadCombination,
  analyse,
  analyseFrame3dd,
  attachUndo,
  checkMembers,
  clashPointInViewer,
  combinationsEN1990,
  createContext,
  createEngine,
  download,
  editLoad,
  editLoadCase,
  envelope,
  exportModel,
  liveFile,
  loadModel,
  listObjects,
  memberAxes,
  openLiveFile,
  opfsViewCache,
  readStructural,
  redo,
  removeLoad,
  removeLoadCase,
  removeLoadCombination,
  select,
  setCamera,
  setModelHidden,
  setSupport,
  step,
  structuralReport,
  subscribe,
  undo,
  writeResults
} from "@aeco-dev/bonsaiweb";
import { button, checkbox, dropdown, el, field, iconButton, isTyping, numberInput, sheetBar, spreadsheet, tabs } from "@aeco-dev/bonsaiweb/gui";
var EXAMPLES = [
  { file: "office_frame.ifc", name: "Office building", text: "A steel frame of three storeys: columns, beams, braces and slabs as building elements, with their analysis model. 6 load cases, 8 combinations, results." },
  { file: "footbridge.ifc", name: "Truss footbridge", text: "Two trusses of 30 m on two abutments: the truss members, the deck and their analysis model. A crowd on all or half of the span, a service vehicle and wind. 6 load cases, 8 combinations, results." },
  { file: "portal_frame.ifc", name: "Portal frame", text: "Two columns and a beam. 2 load cases, 1 combination, results on the beam." }
].map((item) => ({
  ...item,
  href: new URL(`../../files/ifc/${item.file}`, import.meta.url).href,
  picture: new URL(`../../files/images/structural-${item.file.replace(".ifc", ".png")}`, import.meta.url).href
}));
var DOFS = ["X", "Y", "Z", "RX", "RY", "RZ"];
var DOF_HELP = ["Holds the move along X", "Holds the move along Y", "Holds the move along Z", "Holds the turn about X", "Holds the turn about Y", "Holds the turn about Z"];
var FREE = [false, false, false, false, false, false];
var PINNED = [true, true, true, false, false, false];
var FIXED = [true, true, true, true, true, true];
var RESULTS = {
  none: "No result",
  MomentY: "Bending moment My",
  MomentZ: "Bending moment Mz",
  ForceZ: "Shear force Vz",
  ForceY: "Shear force Vy",
  ForceX: "Axial force N",
  MomentX: "Torsion Mx",
  deformed: "Deformed shape",
  reactions: "Support reactions",
  utilisation: "Utilisation (ULS, cross-section)"
};
var ACTION_SOURCES = {
  NOTDEFINED: "Not defined",
  DEAD_LOAD_G: "Dead load",
  COMPLETION_G1: "Finishes",
  LIVE_LOAD_Q: "Live load",
  SNOW_S: "Snow",
  WIND_W: "Wind",
  EARTHQUAKE_E: "Earthquake",
  TEMPERATURE_T: "Temperature",
  IMPULSE: "Impact",
  USERDEFINED: "Other"
};
var ACTION_TYPE = { DEAD_LOAD_G: "PERMANENT_G", COMPLETION_G1: "PERMANENT_G", LIVE_LOAD_Q: "VARIABLE_Q", SNOW_S: "VARIABLE_Q", WIND_W: "VARIABLE_Q", TEMPERATURE_T: "VARIABLE_Q", EARTHQUAKE_E: "EXTRAORDINARY_A", IMPULSE: "EXTRAORDINARY_A" };
var viewer = el("div", { id: "viewer" });
var engine = await createEngine(viewer, { viewCache: opfsViewCache() });
var context = createContext(engine);
attachUndo(context);
var state = {
  analyses: [],
  analysisId: null,
  /** the load case or combination that the view shows */
  setId: null,
  result: "MomentY",
  picked: null,
  table: "members",
  building: true,
  labels: true,
  loads: true,
  busy: "",
  hidden: false,
  /** the size of the diagrams and the deformed shape, a factor */
  scale: 1,
  /** the results that the view shows: of the analysis in the page, or those of the IFC file */
  source: "analysis",
  /** the solver of the analysis in the page */
  solver: "bonsaiweb"
};
var SOLVERS = {
  bonsaiweb: { name: "Bonsai Web", method: "Bonsai Web: linear static analysis, first order, one element for each member" },
  frame3dd: { name: "Frame3DD", method: "Frame3DD (frame3dd.sourceforge.net, GPL-3): linear static analysis, first order, without shear deformation" }
};
var frame3dd = null;
async function solver() {
  if (state.solver === "bonsaiweb") return analyse;
  frame3dd ??= import("@aeco-dev/frame3dd-wasm").then(({ runFrame3dd }) => (model2) => analyseFrame3dd(model2, runFrame3dd));
  return frame3dd.catch(() => {
    frame3dd = null;
    return async () => ({ results: [], warnings: ["Frame3DD is not built: run npm run build in the wasm folder of myoualid/frame3dd."] });
  });
}
var solved = null;
var opened = /* @__PURE__ */ new Map();
var COLOURS = {
  member: ["Members", "#a5d8ff"],
  support: ["Supports", "#8ce99a"],
  load: ["Loads", "#ffa94d"],
  positive: ["Positive values", "#4dabf7"],
  negative: ["Negative values", "#ff6b6b"],
  deformed: ["Deformed shape", "#e599f7"],
  reaction: ["Support reactions", "#63e6be"]
};
var COLOUR_KEY = "bonsai-structural-colours";
var colours = { ...Object.fromEntries(Object.entries(COLOURS).map(([key, [, value]]) => [key, value])), ...JSON.parse(localStorage.getItem(COLOUR_KEY) ?? "{}") };
var applyColours = () => {
  for (const [key, value] of Object.entries(colours)) document.documentElement.style.setProperty(`--${key}`, value);
};
applyColours();
var SIGNS = {
  MomentY: "Positive My: tension at the bottom (sagging). The diagram is on the side of the tension.",
  MomentZ: "Positive Mz: tension on the -y side. The diagram is on the side of the tension.",
  ForceX: "Positive N: tension. Negative N: compression.",
  ForceZ: "Shear Vz in the local z direction of the member.",
  ForceY: "Shear Vy in the local y direction of the member.",
  MomentX: "Torsion about the axis of the member.",
  deformed: "The displacements, larger by the scale.",
  reactions: "The forces of the supports on the structure.",
  utilisation: "N/Npl + My/Mpl,y + Mz/Mpl,z of the ULS combinations, \u03B3M0 = 1. No buckling: a preliminary check.",
  none: ""
};
var analysis = () => state.analyses.find((item) => item.model.id === state.analysisId) ?? state.analyses[0] ?? null;
var model = () => analysis()?.model ?? null;
var nodeOf = (id) => model()?.nodes.find((node) => node.id === id);
var memberOf = (id) => model()?.members.find((member) => member.id === id);
var loadOf = (id) => model()?.loads.find((load) => load.id === id);
var itemName = (id) => nodeOf(id)?.name || memberOf(id)?.name || "\u2013";
function units() {
  const { force, length } = model()?.units ?? { force: "N", length: "m" };
  return force === "N" && length === "m" ? { k: 1e3, force: "kN", moment: "kN\xB7m", length } : { k: 1, force, moment: `${force}\xB7${length}`, length };
}
var round = (value, digits = 2) => Math.abs(value) < 1e-9 ? "0" : Number(value.toFixed(digits)).toLocaleString("en");
function shown(key, value) {
  if (/Displacement/.test(key)) return /Rotational/.test(key) ? `${round(value, 5)} rad` : `${round(value * 1e3, 2)} mm`;
  const u = units();
  return `${round(value / u.k)} ${/Moment/.test(key) ? u.moment : u.force}${/^Linear/.test(key) ? `/${u.length}` : /^Planar/.test(key) ? `/${u.length}\xB2` : ""}`;
}
function shownLoads() {
  const current = model();
  if (!current || !state.setId) return [];
  const combination = current.combinations.find((item) => item.id === state.setId);
  const factors = combination ? combination.factors : { [state.setId]: 1 };
  return current.loads.flatMap((load) => load.cases.filter((id) => id in factors).map((id) => ({ load, factor: factors[id] })));
}
var ENVELOPE = "envelope:";
function envelopes(current) {
  const purposes = [...new Set(current.combinations.map((item) => item.purpose || "All"))];
  return purposes.map((purpose) => {
    const ids = current.combinations.filter((item) => (item.purpose || "All") === purpose).map((item) => item.id);
    return { id: `${ENVELOPE}${purpose}`, name: `Envelope ${purpose}`, ids };
  }).filter((item) => item.ids.length > 1);
}
var views = { analysis: null, file: null };
async function viewOf(current, base) {
  if (!base.length) return null;
  const all = [...base];
  for (const item of envelopes(current)) {
    const parts = base.filter((result) => item.ids.includes(result.for));
    if (parts.length) all.push(...await envelope(parts, item.id));
  }
  return { all, checks: await checkMembers(current, base) };
}
var view = () => state.source === "file" ? views.file : views.analysis ?? views.file;
var results = () => view()?.all ?? [];
var checks = () => view()?.checks ?? [];
var utilisationColour = (u) => u > 1 ? "#ff6b6b" : u > 0.9 ? "#ff922b" : u > 0.7 ? "#ffd43b" : "#69db7c";
var shownReactions = () => results().filter((result) => result.for === state.setId).flatMap((result) => result.reactions);
var outOfDate = () => {
  const entry = context.models.find((item) => item.id === analysis()?.modelId);
  return Boolean(entry && opened.has(entry.id) && opened.get(entry.id) !== entry.revision);
};
var isCase = (id) => Boolean(id && model()?.cases.some((item) => item.id === id));
async function reread() {
  const found = [];
  for (const entry of context.models) {
    const file = entry.live ? liveFile(context, entry.id) : null;
    if (file) for (const item of await readStructural(file)) found.push({ modelId: entry.id, model: item });
  }
  state.analyses = found;
  const current = model();
  if (current) {
    const start = performance.now();
    const by = state.solver;
    const { results: made, warnings } = await (await solver())(current);
    solved = { modelId: current.id, solver: by, results: made, warnings, ms: performance.now() - start };
    views = { analysis: await viewOf(current, made), file: await viewOf(current, current.results) };
  } else {
    solved = null;
    views = { analysis: null, file: null };
  }
  if (state.source === "file" && !current?.results.length) state.source = "analysis";
  if (current && ![...current.cases, ...current.combinations, ...envelopes(current)].some((item) => item.id === state.setId)) state.setId = current.cases[0]?.id ?? current.combinations[0]?.id ?? null;
  const picked = state.picked;
  if (picked && !(picked.kind === "node" ? nodeOf(picked.id) : picked.kind === "member" ? memberOf(picked.id) : loadOf(picked.id))) state.picked = null;
  dirty++;
  paint();
}
async function edit(label, change) {
  const current = analysis();
  const file = current ? liveFile(context, current.modelId) : null;
  if (!file) return;
  try {
    await step(context, label, () => change(file));
  } catch (error) {
    alert(error.message);
  }
  await reread();
}
async function busy(note, work) {
  state.busy = note;
  paint();
  try {
    return await work();
  } catch (error) {
    console.error(error);
    alert(error.message);
    return void 0;
  } finally {
    state.busy = "";
    paint();
  }
}
async function open(files) {
  for (const file of files) {
    await busy(`Opening ${typeof file === "string" ? decodeURIComponent(file.split("/").pop() ?? "") : file.name}\u2026`, async () => {
      const { modelIds } = await loadModel(context, file);
      for (const id of modelIds) {
        await openLiveFile(context, id);
        opened.set(id, context.models.find((item) => item.id === id)?.revision ?? 0);
      }
    });
  }
  await reread();
  const first = state.analyses.at(-1);
  if (first) {
    state.analysisId = first.model.id;
    state.labels = first.model.members.length <= 30;
    await reread();
    inView = new Set((await listObjects(context)).map((row) => row.guid));
    fit();
  }
}
function pick(next) {
  state.picked = next;
  const member = next?.kind === "member" ? memberOf(next.id) : null;
  const elements = member?.elements.filter((guid) => inView.has(guid)) ?? [];
  if (elements.length) select(context, elements);
  dirty++;
  paint();
}
var inView = /* @__PURE__ */ new Set();
var fileInput = el("input", { type: "file", accept: ".ifc", multiple: true, hidden: true });
fileInput.addEventListener("change", () => {
  const files = [...fileInput.files ?? []];
  fileInput.value = "";
  void open(files);
});
var SVG = "http://www.w3.org/2000/svg";
var overlay = document.createElementNS(SVG, "svg");
overlay.classList.add("Overlay");
var svg = (name, attributes, text = "") => {
  const element = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  if (text) element.textContent = text;
  return element;
};
var add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
var sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
var times = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
var unit = (a) => times(a, 1 / (Math.hypot(...a) || 1));
function span() {
  const points = [...model()?.nodes.map((node) => node.at) ?? [], ...model()?.members.flatMap((member) => member.points) ?? []];
  const min = points.reduce((a, p) => [Math.min(a[0], p[0]), Math.min(a[1], p[1]), Math.min(a[2], p[2])], [Infinity, Infinity, Infinity]);
  const max = points.reduce((a, p) => [Math.max(a[0], p[0]), Math.max(a[1], p[1]), Math.max(a[2], p[2])], [-Infinity, -Infinity, -Infinity]);
  return { min, max, size: points.length ? Math.max(Math.hypot(...sub(max, min)), 1) : 1 };
}
function fit() {
  const { min, max, size } = span();
  const target = model() ? clashPointInViewer(context, times(add(min, max), 0.5)) : null;
  if (target) setCamera(context, { target, distance: size * 2.4 });
}
function forceOf(values) {
  const prefix = ["", "Linear", "Planar"].find((p) => ["X", "Y", "Z"].some((axis) => values[`${p}Force${axis}`])) ?? "";
  return [values[`${prefix}ForceX`] ?? 0, values[`${prefix}ForceY`] ?? 0, values[`${prefix}ForceZ`] ?? 0];
}
function supportKind(fixity) {
  if (fixity.some((value) => typeof value === "number")) return "Spring";
  if (fixity.slice(0, 3).every((value) => value === true)) return fixity.slice(3).every((value) => value === true) ? "Fixed" : "Pinned";
  return "Roller";
}
function supportSymbol(p, fixity, on) {
  const kind = supportKind(fixity);
  const { x, y } = p;
  const cls = `Support is-${kind}${on}`;
  const out = [];
  const ground = (at) => {
    out.push(svg("line", { x1: x - 12, y1: at, x2: x + 12, y2: at, class: cls }));
    for (let k = -10; k <= 12; k += 5) out.push(svg("line", { x1: x + k, y1: at, x2: x + k - 5, y2: at + 5, class: `${cls} is-hatch` }));
  };
  if (kind === "Fixed") {
    out.push(svg("line", { x1: x - 11, y1: y + 3, x2: x + 11, y2: y + 3, class: `${cls} is-bar` }));
    ground(y + 5);
  } else if (kind === "Spring") {
    out.push(svg("polyline", { points: `${x},${y} ${x},${y + 3} ${x - 5},${y + 5} ${x + 5},${y + 8} ${x - 5},${y + 11} ${x + 5},${y + 14} ${x},${y + 16} ${x},${y + 18}`, class: cls }));
    ground(y + 18);
  } else {
    const h = kind === "Pinned" ? 13 : 10;
    out.push(svg("polygon", { points: `${x},${y} ${x - 8},${y + h} ${x + 8},${y + h}`, class: `${cls} is-triangle` }));
    if (kind === "Roller") {
      out.push(svg("circle", { cx: x - 4, cy: y + h + 2.5, r: 2.2, class: `${cls} is-triangle` }));
      out.push(svg("circle", { cx: x + 4, cy: y + h + 2.5, r: 2.2, class: `${cls} is-triangle` }));
      ground(y + h + 5);
    } else ground(y + h);
  }
  return out;
}
var dirty = 0;
var drawn = "";
function frame() {
  requestAnimationFrame(frame);
  const current = model();
  const api = engine.viewer;
  if (!api) return;
  const project = (point) => {
    const at = clashPointInViewer(context, point);
    return at ? api.projectWorld(at) : null;
  };
  const probe = current ? [project(current.nodes[0]?.at ?? [0, 0, 0]), project(add(current.nodes[0]?.at ?? [0, 0, 0], [1, 1, 1]))] : [];
  const key = JSON.stringify([probe, innerWidth, innerHeight, dirty]);
  if (key === drawn) return;
  drawn = key;
  overlay.replaceChildren();
  if (!current) return;
  const { size } = span();
  const points = (list) => {
    const screen = list.map(project);
    return screen.every(Boolean) ? screen.map((p) => `${p.x},${p.y}`).join(" ") : null;
  };
  const picked = state.picked;
  const pickedLoad = picked?.kind === "load" ? loadOf(picked.id) : null;
  const isPicked = (id) => picked?.id === id || pickedLoad?.on === id;
  const hit = (element, next) => {
    element.addEventListener("pointerdown", (event) => {
      event.stopPropagation();
      pick(next);
    });
    return element;
  };
  for (const member of current.members) {
    const line = points(member.kind === "surface" ? [...member.points, member.points[0]] : member.points);
    if (!line) continue;
    const on = isPicked(member.id) ? " is-picked" : "";
    if (member.kind === "surface") overlay.append(svg("polygon", { points: line, class: `Surface${on}` }));
    overlay.append(svg("polyline", { points: line, class: `Member${on}` }));
    overlay.append(hit(svg("polyline", { points: line, class: "Hit" }), { kind: "member", id: member.id }));
  }
  if (state.result === "utilisation") {
    const list = checks().filter((item) => item.utilisation !== null);
    const worst = list.slice().sort((a, b) => b.utilisation - a.utilisation).slice(0, 3).map((item) => item.id);
    for (const item of list) {
      const member = memberOf(item.id);
      const line = member && points(member.points);
      if (!member || !line) continue;
      overlay.append(svg("polyline", { points: line, class: "Use", stroke: utilisationColour(item.utilisation) }));
      if (worst.includes(item.id) || picked?.id === item.id || state.labels) {
        const mid = project(times(add(member.points[0], member.points.at(-1)), 0.5));
        if (mid) overlay.append(svg("text", { x: mid.x + 6, y: mid.y - 6, class: "Value", fill: utilisationColour(item.utilisation) }, item.utilisation.toFixed(2)));
      }
    }
  }
  const reactions = shownReactions();
  if (!["none", "reactions", "utilisation"].includes(state.result)) {
    const deformed = state.result === "deformed";
    const list = reactions.filter((item) => item.at.length && item.kind === (deformed ? "displacement" : "force"));
    const values = list.flatMap((item) => item.values.map((v) => deformed ? Math.hypot(v.DisplacementX ?? 0, v.DisplacementY ?? 0, v.DisplacementZ ?? 0) : Math.abs(v[state.result] ?? 0)));
    const peak = Math.max(0, ...values);
    const marks = [];
    for (const item of peak ? list : []) {
      const member = memberOf(item.on);
      if (!member || member.kind !== "curve") continue;
      const { x, y, z } = memberAxes(member);
      const start = member.points[0];
      const base = item.at.map((at) => add(start, times(x, at)));
      if (deformed) {
        const scale2 = size * 0.08 * state.scale / peak;
        const moved = base.map((p, i) => {
          const v = item.values[i];
          const d = [v.DisplacementX ?? 0, v.DisplacementY ?? 0, v.DisplacementZ ?? 0];
          return add(p, times(item.global ? d : add(add(times(x, d[0]), times(y, d[1])), times(z, d[2])), scale2));
        });
        const line = points(moved);
        if (line) overlay.append(svg("polyline", { points: line, class: "Deformed" }));
        continue;
      }
      const across = state.result === "MomentZ" || state.result === "ForceY" ? y : z;
      const side2 = /^Moment[YZ]$/.test(state.result) ? -1 : 1;
      const scale = size * 0.12 * state.scale / peak;
      const vals = item.values.map((v) => v[state.result] ?? 0);
      const tip = (p, v) => add(p, times(across, side2 * v * scale));
      const dim = picked?.kind === "member" && picked.id !== member.id ? " is-dim" : "";
      const signOf = (v) => v >= 0 ? "is-positive" : "is-negative";
      for (let i = 0; i + 1 < base.length; i++) {
        const a = vals[i], b = vals[i + 1];
        const cuts = a * b < 0 ? (() => {
          const mid = add(base[i], times(sub(base[i + 1], base[i]), a / (a - b)));
          return [[base[i], a, mid, 0], [mid, 0, base[i + 1], b]];
        })() : [[base[i], a, base[i + 1], b]];
        for (const [p1, v1, p2, v2] of cuts) {
          const kind = signOf(v1 + v2);
          const fill = points([p1, p2, tip(p2, v2), tip(p1, v1)]);
          const edge = points([tip(p1, v1), tip(p2, v2)]);
          if (fill) overlay.append(svg("polygon", { points: fill, class: `Fill ${kind}${dim}` }));
          if (edge) overlay.append(svg("polyline", { points: edge, class: `Outline ${kind}${dim}` }));
        }
      }
      base.forEach((p, i) => {
        const line = vals[i] ? points([p, tip(p, vals[i])]) : null;
        if (line) overlay.append(svg("polyline", { points: line, class: `Ordinate ${signOf(vals[i])}${dim}` }));
      });
      marks.push(...vals.map((v, i) => ({ member: member.id, v, at: tip(base[i], v) })));
    }
    const label = (mark) => {
      const at = mark && mark.v ? project(mark.at) : null;
      if (at) overlay.append(svg("text", { x: at.x + 6, y: at.y - 6, class: `Value ${mark.v >= 0 ? "is-positive" : "is-negative"}` }, shown(state.result, mark.v)));
    };
    const extremes2 = (list2) => {
      const sorted = list2.slice().sort((a, b) => a.v - b.v);
      if (sorted.length) {
        if (sorted[0].v < 0) label(sorted[0]);
        if (sorted.at(-1).v > 0) label(sorted.at(-1));
      }
    };
    extremes2(marks);
    if (picked?.kind === "member") extremes2(marks.filter((mark) => mark.member === picked.id));
  }
  if (state.result === "reactions") {
    const list = reactions.filter((item) => !item.at.length && nodeOf(item.on));
    const forceOfReaction = (values) => [values.ForceX ?? 0, values.ForceY ?? 0, values.ForceZ ?? 0];
    const peak = Math.max(0, ...list.flatMap((item) => item.values.map((values) => Math.hypot(...forceOfReaction(values)))));
    for (const item of list) {
      const node = nodeOf(item.on);
      const values = item.values[0] ?? {};
      const force = forceOfReaction(values);
      const strength = Math.hypot(...force);
      if (!strength || !peak) continue;
      const length = size * (0.04 + 0.08 * strength / peak) * state.scale;
      const a = project(sub(node.at, times(unit(force), length)));
      const b = project(node.at);
      if (!a || !b) continue;
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      const wing = (turn) => `${b.x - 9 * Math.cos(angle + turn)},${b.y - 9 * Math.sin(angle + turn)}`;
      const dim = picked?.kind === "node" && picked.id !== node.id ? " is-dim" : "";
      overlay.append(svg("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: `Reaction${dim}` }));
      overlay.append(svg("polygon", { points: `${b.x},${b.y} ${wing(0.4)} ${wing(-0.4)}`, class: `Reaction-head${dim}` }));
      if (item.id.endsWith(":min")) continue;
      const text = Object.entries(values).filter(([, v]) => Math.abs(v) > 0.5).map(([key2, v]) => `${key2.replace("Force", "F").replace("Moment", "M").toLowerCase().replace(/^([fm])/, (c) => c.toUpperCase())} ${shown(key2, v)}`);
      const lines = state.labels || picked?.id === node.id ? text : text.filter((line) => line.startsWith("Fz"));
      lines.forEach((line, i) => overlay.append(svg("text", { x: a.x + 6, y: a.y + 4 + i * 13, class: `Value is-reaction${dim}` }, line)));
    }
  }
  if (state.loads) {
    const all = shownLoads();
    const biggest = Math.max(0, ...all.map(({ load, factor }) => Math.hypot(...forceOf(load.values)) * factor));
    for (const { load, factor } of all) {
      const force = times(forceOf(load.values), factor);
      const strength = Math.hypot(...force);
      if (!strength) continue;
      const length = size * (0.06 + 0.06 * strength / biggest);
      const node = nodeOf(load.on);
      const member = memberOf(load.on);
      const heads = node ? [node.at] : member?.kind === "curve" && load.kind === "line" ? [0, 0.25, 0.5, 0.75, 1].map((t) => add(member.points[0], times(sub(member.points.at(-1), member.points[0]), t))) : member ? member.points : [];
      const tails = heads.map((p) => sub(p, times(unit(force), length)));
      const on = picked?.id === load.id ? " is-picked" : "";
      for (const [i, head2] of heads.entries()) {
        const a = project(tails[i]);
        const b = project(head2);
        if (!a || !b) continue;
        const angle = Math.atan2(b.y - a.y, b.x - a.x);
        const wing = (turn) => `${b.x - 9 * Math.cos(angle + turn)},${b.y - 9 * Math.sin(angle + turn)}`;
        overlay.append(hit(svg("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: `Arrow${on}` }), { kind: "load", id: load.id }));
        overlay.append(svg("polygon", { points: `${b.x},${b.y} ${wing(0.4)} ${wing(-0.4)}`, class: `Head${on}` }));
      }
      if (heads.length > 1) {
        const line = points(tails);
        if (line) overlay.append(svg("polyline", { points: line, class: `Arrow${on}` }));
      }
      const at = project(tails[Math.floor(tails.length / 2)]);
      const main = Object.entries(load.values).find(([key2, value]) => value && /Force/.test(key2));
      if (at && main && state.labels) overlay.append(svg("text", { x: at.x + 6, y: at.y - 4, class: "Load" }, shown(main[0], main[1] * factor)));
    }
  }
  for (const node of current.nodes) {
    const p = project(node.at);
    if (!p) continue;
    const on = isPicked(node.id) ? " is-picked" : "";
    const fixity = node.support?.fixity;
    if (fixity && fixity.some((value) => value !== false)) for (const element of supportSymbol(p, fixity, on)) overlay.append(element);
    overlay.append(svg("circle", { cx: p.x, cy: p.y, r: on ? 5 : 3.5, class: `Node${on}` }));
    overlay.append(hit(svg("circle", { cx: p.x, cy: p.y, r: 9, class: "Hit" }), { kind: "node", id: node.id }));
    if (state.labels) overlay.append(svg("text", { x: p.x + 7, y: p.y - 7, class: "Label" }, node.name));
  }
  if (state.labels) {
    for (const member of current.members) {
      const mid = project(times(add(member.points[0], member.points[Math.min(1, member.points.length - 1)]), 0.5));
      if (mid) overlay.append(svg("text", { x: mid.x + 6, y: mid.y + 14, class: "Label is-member" }, member.name));
    }
  }
}
var primary = (element) => {
  element.classList.add("primary");
  return element;
};
var head = (title, ...more) => el("div", { class: "Panel-head" }, el("h2", { class: "Panel-title" }, title), ...more);
var modelBox = el("div", { class: "Pad Stack" });
var setsSheet = spreadsheet([], {
  columns: [
    { key: "name", title: "Name", edit: "text" },
    { key: "detail", title: "Type", width: "8rem" }
  ],
  numbers: false,
  empty: "No load case.",
  // the sheet puts the groups in the order of their names
  group: (row) => row.kind === "case" ? "Cases" : row.kind === "combination" ? "Combinations" : "Envelopes",
  onSelect: (id) => {
    state.setId = id;
    dirty++;
    paint();
  },
  onEdit: (id, _column, value) => {
    if (isCase(id)) void edit("Rename load case", (file) => editLoadCase(file, id, { name: String(value).trim() || "Load case" }));
    else paint();
  }
});
var sourceChoice = dropdown(ACTION_SOURCES, "NOTDEFINED");
var setsBox = el(
  "div",
  { class: "Stack" },
  setsSheet,
  el(
    "div",
    { class: "Row Center Pad" },
    sourceChoice,
    button("Add", () => {
      const current = model();
      if (!current) return;
      const source = sourceChoice.value;
      const name = source === "NOTDEFINED" ? `Load case ${current.cases.length + 1}` : ACTION_SOURCES[source];
      void edit("Add load case", async (file) => {
        state.setId = await addLoadCase(file, current.id, { name, actionSource: source, actionType: ACTION_TYPE[source] ?? "NOTDEFINED" });
      });
    }, "add"),
    button("Remove", () => {
      const id = state.setId;
      const row = model()?.cases.find((item) => item.id === id);
      if (!id || !row || !confirm(`Remove the load case "${row.name}" and its loads?`)) return;
      void edit("Remove load case", (file) => removeLoadCase(file, id));
    }, "delete")
  ),
  el("div", { class: "Row Pad" }, button("EN 1990 combinations", () => void generateCombinations(), "auto_awesome_motion"))
);
async function generateCombinations() {
  const current = model();
  if (!current) return;
  const plans = await combinationsEN1990(current.cases);
  const ask = `Replace the ${current.combinations.length} combinations with ${plans.length} combinations of EN 1990?

ULS: 6.10, each variable load case leading. SLS: characteristic, frequent, quasi-permanent. The \u03C8 factors come from the action source of each load case (table A1.1, offices for a live load). Load cases of one source are alternatives.`;
  if (!confirm(ask)) return;
  void edit("EN 1990 combinations", async (file) => {
    for (const combination of current.combinations) await removeLoadCombination(file, combination.id);
    for (const plan of plans) await addLoadCombination(file, current.id, plan);
  });
}
var boxes = [];
var toggle = (label, key, after) => {
  const box = checkbox(state[key], (on) => {
    state[key] = on;
    dirty++;
    after?.();
    paint();
  });
  boxes.push([key, box.querySelector("input") ?? box]);
  return el("label", { class: "Inline" }, box, label);
};
var viewBox = el(
  "div",
  { class: "Pad Stack" },
  toggle("Loads", "loads"),
  toggle("Names", "labels"),
  toggle("Building elements", "building", () => {
    for (const entry of context.models) void setModelHidden(context, entry.id, !state.building);
  }),
  el("div", { class: "Row" }, button("Fit", fit, "fit_screen"))
);
var signNote = el("div", { class: "Muted Note" });
var scaleInput = el("input", { type: "range", min: "0.25", max: "4", step: "0.25", value: "1", title: "The size of the diagrams and the deformed shape" });
scaleInput.addEventListener("input", () => {
  state.scale = Number(scaleInput.value);
  dirty++;
  paint();
});
var swatches = {};
var legendBox = el(
  "div",
  { class: "Pad Stack" },
  el("div", { class: "Legend" }, ...Object.entries(COLOURS).map(([key, [name]]) => {
    const input = el("input", { type: "color", value: colours[key], title: `The colour of the ${name.toLowerCase()}` });
    swatches[key] = input;
    input.addEventListener("input", () => {
      colours[key] = input.value;
      localStorage.setItem(COLOUR_KEY, JSON.stringify(colours));
      applyColours();
    });
    return el("label", { class: "Swatch" }, input, name);
  })),
  signNote,
  el("button", { class: "Link", type: "button", onclick: () => {
    for (const key of Object.keys(COLOURS)) colours[key] = COLOURS[key][1];
    localStorage.removeItem(COLOUR_KEY);
    applyColours();
    for (const [key, input] of Object.entries(swatches)) input.value = colours[key];
  } }, "Default colours")
);
var side = el(
  "aside",
  { class: "Side Glass" },
  el(
    "div",
    { class: "Side-top" },
    el("div", { class: "Brand" }, el("img", { src: "../files/favicon.png", alt: "" }), "Bonsai Web Structural"),
    iconButton("folder_open", "Open IFC files", () => fileInput.click()),
    iconButton("summarize", "Report: the calculation report of the analysis model, to print or save as PDF", () => void openReport()),
    iconButton("save", "Save IFC: the file with the edits", () => void save())
  ),
  el(
    "div",
    { class: "Side-body" },
    el("div", { class: "Block" }, head("Model"), modelBox),
    el("div", { class: "Block" }, head("Loads"), setsBox),
    el("div", { class: "Block" }, head("View"), viewBox),
    el("div", { class: "Block" }, head("Legend"), legendBox)
  )
);
async function openReport() {
  const current = model();
  if (!current) return;
  const tab = window.open("", "_blank");
  const fromFile = state.source === "file" || !solved;
  const html = await structuralReport(current, fromFile ? current.results : solved.results, {
    project: context.models.find((item) => item.id === analysis()?.modelId)?.name,
    warnings: [...fromFile ? [] : solved.warnings, ...fromFile && outOfDate() ? ["The model changed after the file was opened: the results of the file are out of date."] : []],
    method: fromFile ? "The results of the IFC file" : SOLVERS[solved.solver].method
  });
  const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  if (tab) tab.location.href = url;
  else window.open(url, "_blank");
  setTimeout(() => URL.revokeObjectURL(url), 6e4);
}
async function save() {
  const current = analysis();
  if (!current) return;
  const file = await busy("Writing the IFC file\u2026", () => exportModel(context, current.modelId, "ifc"));
  if (file) download(file, file.name);
}
function resultsStatus(current) {
  const fromFile = state.source === "file";
  const out = [];
  if (current.results.length) {
    out.push(field("Results", dropdown({ analysis: "Analysis in the page", file: "Results in the IFC file" }, state.source, (value) => {
      state.source = value;
      dirty++;
      paint();
    }), "The analysis in the page runs again after each edit. The results of the file are those of the program that wrote it."));
  }
  if (fromFile && outOfDate()) out.push(el("div", { class: "Note is-warning" }, "The model changed after the file was opened: these results are out of date."));
  if (!fromFile) {
    out.push(field("Solver", dropdown(Object.fromEntries(Object.entries(SOLVERS).map(([key, item]) => [key, item.name])), state.solver, (value) => {
      state.solver = value;
      void busy(`Analysing with ${SOLVERS[state.solver].name}\u2026`, reread);
    }), "Bonsai Web solves in the page. Frame3DD is an open-source solver (GPL-3), loaded when you pick it."));
    if (state.solver === "frame3dd") out.push(el("div", { class: "Muted" }, "Frame3DD by Henri P. Gavin, GPL-3. ", el("a", { href: "https://github.com/myoualid/frame3dd", target: "_blank", rel: "noopener" }, "Source")));
  }
  if (!fromFile && solved) {
    out.push(el("div", { class: "Muted" }, solved.results.length ? `Linear analysis by ${SOLVERS[solved.solver].name}: ${current.cases.length} load cases, ${current.combinations.length} combinations, ${Math.max(1, Math.round(solved.ms))} ms` : "No analysis."));
    for (const warning of solved.warnings.slice(0, 4)) out.push(el("div", { class: "Note is-warning" }, warning));
    if (solved.warnings.length > 4) out.push(el("div", { class: "Muted" }, `${solved.warnings.length - 4} more warnings`));
    if (solved.results.length) out.push(el("div", { class: "Row" }, button("Write results to the file", writeAnalysis, "save_as")));
  }
  return out;
}
function writeAnalysis() {
  const current = analysis();
  const made = solved?.results;
  if (!current || !made) return;
  void edit("Write results", (file) => writeResults(file, current.model.id, made)).then(() => {
    const entry = context.models.find((item) => item.id === current.modelId);
    if (entry) opened.set(entry.id, entry.revision);
    paint();
  });
}
function paintSide() {
  for (const [key, input] of boxes) input.checked = state[key];
  signNote.textContent = SIGNS[state.result] ?? "";
  const current = model();
  const choices = Object.fromEntries(state.analyses.map((item) => [item.model.id, item.model.name || "Analysis model"]));
  modelBox.replaceChildren(current ? el(
    "div",
    { class: "Stack" },
    state.analyses.length > 1 ? dropdown(choices, current.id, (value) => {
      state.analysisId = value;
      state.setId = null;
      void reread().then(fit);
    }) : el("b", {}, current.name || "Analysis model"),
    el("div", { class: "Muted" }, `${current.members.length} members \xB7 ${current.nodes.length} nodes \xB7 ${current.nodes.filter((node) => node.support).length} supports`),
    el("div", { class: "Muted" }, `Units: ${units().force}, ${units().moment}`),
    ...resultsStatus(current)
  ) : el("div", { class: "Muted" }, context.models.length ? "This file has no structural analysis model." : "No model."));
  const rows2 = current ? [
    ...current.cases.map((item) => ({ id: item.id, name: item.name, kind: "case", detail: `${ACTION_SOURCES[item.actionSource] ?? item.actionSource.toLowerCase()}${item.selfWeight ? " + self weight" : ""}` })),
    ...current.combinations.map((item) => ({
      id: item.id,
      name: item.name,
      kind: "combination",
      detail: Object.entries(item.factors).map(([id, factor]) => `${factor}\xD7${current.cases.find((c) => c.id === id)?.name.split(" ")[0] ?? "?"}`).join(" + ")
    })),
    ...envelopes(current).map((item) => ({ id: item.id, name: item.name, kind: "envelope", detail: `max and min of ${item.ids.length} combinations` }))
  ] : [];
  setsSheet.update(rows2, { selected: state.setId });
  setsBox.hidden = !current;
}
var body = el("div", { class: "Inspector-body" });
var inspector = el("aside", { class: "Inspector Glass" }, body);
var rows = (pairs) => el("table", { class: "Facts" }, ...pairs.map(([key, value]) => el("tr", {}, el("td", {}, key), el("td", {}, value))));
var metres = (p) => p.map((v) => round(v, 3)).join(", ");
function loadForm(on, kind) {
  const u = units();
  const prefix = kind === "point" ? "" : kind === "line" ? "Linear" : "Planar";
  const per = kind === "point" ? "" : kind === "line" ? `/${u.length}` : `/${u.length}\xB2`;
  const inputs = ["X", "Y", "Z"].map((axis) => {
    const input = numberInput(axis === "Z" ? -1 : 0, "any");
    input.title = `${prefix}Force${axis} in ${u.force}${per}, in the axes of the world`;
    return input;
  });
  const caseId = isCase(state.setId) ? state.setId : null;
  return el(
    "div",
    { class: "Stack" },
    el("div", { class: "Muted" }, `Add ${kind === "area" ? "an" : "a"} ${kind} load to ${caseId ? `"${model()?.cases.find((item) => item.id === caseId)?.name}"` : "the selected load case"}, in ${u.force}${per}`),
    el("div", { class: "Row Center Axes" }, ...inputs.flatMap((input, i) => [el("span", { class: "Muted" }, ["X", "Y", "Z"][i]), input])),
    button(`Add ${kind} load`, () => {
      if (!caseId) return alert("Select a load case first: a combination has no loads of its own.");
      const values = {};
      inputs.forEach((input, i) => {
        const value = Number(input.value) * u.k;
        if (value) values[`${prefix}Force${["X", "Y", "Z"][i]}`] = value;
      });
      void edit("Add load", (file) => addLoad(file, { caseId, on, values }));
    }, "south")
  );
}
function loadList(on) {
  const list = shownLoads().filter(({ load }) => load.on === on);
  if (!list.length) return el("div", { class: "Muted" }, "No load in this load case.");
  return el("div", { class: "Stack" }, ...list.map(({ load, factor }) => el(
    "button",
    { class: "Link", type: "button", onclick: () => pick({ kind: "load", id: load.id }) },
    `${load.name || "Load"}: ${Object.entries(load.values).filter(([, v]) => v).map(([key, v]) => `${key} ${shown(key, v * factor)}`).join(", ")}`
  )));
}
function supportEditor(node) {
  const fixity = node.support?.fixity ?? FREE;
  const set = (next) => void edit("Set support", (file) => setSupport(file, node.id, next.some((value) => value !== false) ? next : null));
  return el(
    "div",
    { class: "Stack" },
    el(
      "div",
      { class: "Row" },
      button("Free", () => set(FREE)),
      button("Pinned", () => set(PINNED)),
      button("Fixed", () => set(FIXED))
    ),
    el("div", { class: "Dofs" }, ...DOFS.map((name, i) => {
      const value = fixity[i];
      const box = checkbox(value !== false, (on) => set(fixity.map((v, j) => j === i ? on : v)));
      const label = el("label", { class: "Inline", title: typeof value === "number" ? `A spring of ${value}` : DOF_HELP[i] }, box, name);
      return label;
    }))
  );
}
function paintInspector() {
  const picked = state.picked;
  inspector.hidden = !picked || !model();
  if (inspector.hidden || !picked) return;
  const close = iconButton("close", "Close", () => pick(null));
  if (picked.kind === "node") {
    const node = nodeOf(picked.id);
    const results2 = shownReactions().filter((item) => item.on === node.id);
    body.replaceChildren(
      head(`Node ${node.name}`, close),
      el(
        "div",
        { class: "Pad Stack" },
        rows([["Position", `${metres(node.at)} m`], ["Support", node.support?.name || "None"], ["Members", String(model().members.filter((m) => m.nodes.includes(node.id)).length)]]),
        el("h3", {}, "Support"),
        supportEditor(node),
        el("h3", {}, "Loads"),
        loadList(node.id),
        loadForm(node.id, "point"),
        ...results2.length ? [el("h3", {}, "Results"), rows(results2.flatMap((item) => Object.entries(item.values[0] ?? {}).filter(([, v]) => v).map(([key, v]) => [key, shown(key, v)])))] : []
      )
    );
  } else if (picked.kind === "member") {
    const member = memberOf(picked.id);
    body.replaceChildren(
      head(`Member ${member.name}`, close),
      el(
        "div",
        { class: "Pad Stack" },
        rows([
          ["Type", member.type.toLowerCase().replaceAll("_", " ")],
          [member.kind === "curve" ? "Length" : "Area", member.kind === "curve" ? `${round(member.size, 3)} m` : `${round(member.size, 2)} m\xB2`],
          ["Section", member.section || "\u2013"],
          ["Material", member.material || "\u2013"],
          ["Nodes", member.nodes.map(itemName).join(" \u2013 ") || "\u2013"],
          ["Building elements", String(member.elements.length)]
        ]),
        ...checkFacts(member),
        ...memberChart(member) ? [memberChart(member)] : [],
        el("h3", {}, "Loads"),
        loadList(member.id),
        loadForm(member.id, member.kind === "curve" ? "line" : "area")
      )
    );
  } else {
    const load = loadOf(picked.id);
    const u = units();
    const keys = Object.keys(load.values);
    body.replaceChildren(
      head(load.name || "Load", close),
      el(
        "div",
        { class: "Pad Stack" },
        rows([["On", itemName(load.on)], ["Kind", `${load.kind} load`], ["Axes", load.global ? "World" : "Member"], ["Load cases", load.cases.map((id) => model().cases.find((item) => item.id === id)?.name ?? "?").join(", ")]]),
        el("h3", {}, "Values"),
        ...keys.map((key) => {
          const input = numberInput(Number(round(load.values[key] / (/Displacement/.test(key) ? 1 : u.k), 6).replaceAll(",", "")), "any");
          input.addEventListener("change", () => void edit("Edit load", (file) => editLoad(file, load.id, { [key]: Number(input.value) * u.k })));
          return field(`${key} (${shown(key, 0).split(" ").slice(1).join(" ")})`, input);
        }),
        el("div", { class: "Row" }, button("Remove load", () => void edit("Remove load", (file) => removeLoad(file, load.id)), "delete"))
      )
    );
  }
}
var setChoice = el("select", { class: "Set-choice", title: "The load case, combination or envelope that the view shows" });
setChoice.addEventListener("change", () => {
  state.setId = setChoice.value;
  dirty++;
  paint();
});
var TOOLS = [["none", "\u2013"], ["MomentY", "My"], ["MomentZ", "Mz"], ["ForceZ", "Vz"], ["ForceY", "Vy"], ["ForceX", "N"], ["MomentX", "T"], ["deformed", "\u03B4"], ["reactions", "R"], ["utilisation", "U"]];
var tools = TOOLS.map(([key, text]) => {
  const tool = el("button", { type: "button", class: "Tool", title: RESULTS[key], onclick: () => {
    state.result = key;
    dirty++;
    paint();
  } }, text);
  tool.dataset.result = key;
  return tool;
});
var toolbar = el("div", { class: "Toolbar Glass" }, setChoice, el("div", { class: "Tools", role: "group", title: "Result" }, ...tools), el("label", { class: "Inline Scale" }, "Scale", scaleInput));
var setOptions = "";
function paintToolbar() {
  const current = model();
  toolbar.hidden = !current;
  if (!current) return;
  const groups = [["Load cases", current.cases], ["Combinations", current.combinations], ["Envelopes", envelopes(current)]];
  const key = JSON.stringify(groups.map(([, list]) => list.map((item) => [item.id, item.name])));
  if (key !== setOptions) {
    setOptions = key;
    setChoice.replaceChildren(...groups.filter(([, list]) => list.length).map(([label, list]) => el("optgroup", { label }, ...list.map((item) => el("option", { value: item.id }, item.name)))));
  }
  setChoice.value = state.setId ?? "";
  for (const tool of tools) tool.classList.toggle("is-active", tool.dataset.result === state.result);
}
function extremes() {
  const key = state.result;
  if (key === "none") return { max: null, min: null };
  let max = null, min = null;
  if (key === "utilisation") {
    for (const item of checks()) {
      if (item.utilisation === null) continue;
      const here = { v: item.utilisation, on: item.id, at: null, from: item.utilisationFrom };
      if (!max || here.v > max.v) max = here;
      if (!min || here.v < min.v) min = here;
    }
    return { max, min };
  }
  for (const item of shownReactions()) {
    const wanted = key === "reactions" ? !item.at.length : key === "deformed" ? item.kind === "displacement" && item.at.length : item.kind === "force" && item.at.length;
    if (!wanted) continue;
    item.values.forEach((values, i) => {
      const v = key === "deformed" ? Math.hypot(values.DisplacementX ?? 0, values.DisplacementY ?? 0, values.DisplacementZ ?? 0) : values[key === "reactions" ? "ForceZ" : key] ?? 0;
      const here = { v, on: item.on, at: item.at[i] ?? null, from: item.from?.[i]?.[key === "reactions" ? "ForceZ" : key === "deformed" ? "DisplacementZ" : key] ?? null };
      if (!max || v > max.v) max = here;
      if (!min || v < min.v) min = here;
    });
  }
  return { max, min };
}
var range = el("div", { class: "Range Glass" });
function paintRange() {
  const { max, min } = extremes();
  range.hidden = !model() || !max || !min;
  if (range.hidden) return;
  const key = state.result === "reactions" ? "ForceZ" : state.result === "deformed" ? "DisplacementZ" : state.result;
  const value = (v) => state.result === "utilisation" ? v.toFixed(2) : shown(key, v);
  const setName = (id) => id ? model().combinations.find((item) => item.id === id)?.name.split(":")[0] ?? "" : "";
  const line = (word, item, sign) => el(
    "div",
    { class: `Range-line ${sign}` },
    el("b", {}, `${word} ${value(item.v)}`),
    el("span", { class: "Muted" }, [itemName(item.on), item.at !== null ? `at ${round(item.at, 2)} m` : "", setName(item.from)].filter(Boolean).join(" \xB7 "))
  );
  range.replaceChildren(
    el("div", { class: "Range-title" }, state.result === "reactions" ? "Support reaction Fz" : RESULTS[state.result]),
    line("max", max, "is-positive"),
    ...state.result === "deformed" || state.result === "utilisation" ? [] : [line("min", min, "is-negative")],
    ...state.result === "utilisation" ? [el("div", { class: "Muted" }, `${checks().filter((item) => item.status !== "ok" && item.status !== "no result").length} members fail a check \xB7 no buckling`)] : []
  );
}
function checkFacts(member) {
  const item = checks().find((check) => check.id === member.id);
  if (!item || item.status === "no result") return [];
  const setName = (id) => model()?.combinations.find((c) => c.id === id)?.name.split(":")[0] ?? "";
  return [
    el("h3", {}, "Check"),
    rows([
      ["Utilisation", item.utilisation === null ? "No yield stress" : `${item.utilisation.toFixed(2)} (${setName(item.utilisationFrom)})`],
      ["N compression, tension", `${shown("ForceX", item.compression)}, ${shown("ForceX", item.tension)}`],
      ["My, Mz", `${shown("MomentY", item.momentY)}, ${shown("MomentZ", item.momentZ)}`],
      ...item.ratio !== null ? [[item.role === "beam" ? "Deflection" : "Drift", `${item.role === "beam" ? "L" : "h"}/${item.ratio === Infinity ? "\u221E" : Math.round(item.ratio)} (limit /${item.limit}, ${setName(item.ratioFrom)})`]] : [],
      ["Status", item.status === "ok" ? "OK" : `Fails: ${item.status}`]
    ])
  ];
}
function memberChart(member) {
  const key = state.result;
  if (member.kind !== "curve" || ["none", "reactions", "utilisation"].includes(key)) return null;
  const deformed = key === "deformed";
  const list = shownReactions().filter((item) => item.on === member.id && item.at.length && item.kind === (deformed ? "displacement" : "force"));
  if (!list.length) return null;
  const valueOf = (values2) => deformed ? -Math.hypot(values2.DisplacementX ?? 0, values2.DisplacementY ?? 0, values2.DisplacementZ ?? 0) * Math.sign(-(values2.DisplacementZ ?? 0) || 1) : values2[key] ?? 0;
  const [w, h, pad] = [290, 120, 14];
  const peak = Math.max(1e-12, ...list.flatMap((item) => item.values.map((values2) => Math.abs(valueOf(values2)))));
  const length = member.size;
  const down = /^Moment[YZ]$/.test(key) || deformed ? 1 : -1;
  const x = (at) => pad + (w - 2 * pad) * at / length;
  const y = (v) => h / 2 + down * v * (h / 2 - pad) / peak;
  const chart = document.createElementNS(SVG, "svg");
  chart.setAttribute("viewBox", `0 0 ${w} ${h}`);
  chart.classList.add("Chart");
  chart.append(svg("line", { x1: pad, y1: h / 2, x2: w - pad, y2: h / 2, class: "Chart-axis" }));
  for (const item of list) {
    const vals = item.values.map(valueOf);
    for (let i = 0; i + 1 < vals.length; i++) {
      const [a, b] = [vals[i], vals[i + 1]];
      const [p, q] = [item.at[i], item.at[i + 1]];
      const pieces = a * b < 0 ? [[p, a, p + (q - p) * a / (a - b), 0], [p + (q - p) * a / (a - b), 0, q, b]] : [[p, a, q, b]];
      for (const [p1, v1, p2, v2] of pieces) {
        const sign = v1 + v2 >= 0 ? "is-positive" : "is-negative";
        chart.append(svg("polygon", { points: `${x(p1)},${h / 2} ${x(p2)},${h / 2} ${x(p2)},${y(v2)} ${x(p1)},${y(v1)}`, class: `Fill ${sign}` }));
        chart.append(svg("line", { x1: x(p1), y1: y(v1), x2: x(p2), y2: y(v2), class: `Outline ${sign}` }));
      }
    }
  }
  const readout = el("div", { class: "Muted Note" }, "Move the pointer on the chart to read a value.");
  const cursor = svg("line", { x1: 0, y1: pad / 2, x2: 0, y2: h - pad / 2, class: "Chart-cursor", visibility: "hidden" });
  chart.append(cursor);
  const shownKey = deformed ? "DisplacementZ" : key;
  chart.addEventListener("pointermove", (event) => {
    const box = chart.getBoundingClientRect();
    const at = Math.max(0, Math.min(length, ((event.clientX - box.left) * w / box.width - pad) / (w - 2 * pad) * length));
    const read = list.map((item) => {
      const i = Math.max(0, item.at.findIndex((place) => place >= at) - 1);
      const [p, q] = [item.at[i], item.at[i + 1] ?? item.at[i]];
      const t = q > p ? (at - p) / (q - p) : 0;
      return valueOf(item.values[i]) * (1 - t) + valueOf(item.values[i + 1] ?? item.values[i]) * t;
    });
    cursor.setAttribute("x1", String(x(at)));
    cursor.setAttribute("x2", String(x(at)));
    cursor.setAttribute("visibility", "visible");
    readout.textContent = `At ${round(at, 2)} m: ${read.map((v) => shown(shownKey, v)).join(" / ")}${deformed ? " (displacement)" : ""}`;
  });
  const values = list.flatMap((item) => item.values.map(valueOf));
  return el(
    "div",
    { class: "Stack" },
    el("h3", {}, `${RESULTS[key]} along the member`),
    chart,
    el("div", { class: "Row Chart-ends" }, el("span", { class: "is-positive" }, `max ${shown(shownKey, Math.max(...values))}`), el("span", { class: "is-negative" }, `min ${shown(shownKey, Math.min(...values))}`)),
    readout
  );
}
var membersSheet = spreadsheet([], {
  columns: [
    { key: "name", title: "Member" },
    { key: "type", title: "Type", value: (row) => row.type.toLowerCase().replaceAll("_", " ") },
    { key: "section", title: "Section" },
    { key: "material", title: "Material" },
    { key: "size", title: "Length / area", align: "end", value: (row) => Number(row.size.toFixed(3)) },
    { key: "nodes", title: "Nodes", value: (row) => row.nodes.map(itemName).join(" \u2013 ") }
  ],
  empty: "No member.",
  onSelect: (id) => pick({ kind: "member", id })
});
var nodesSheet = spreadsheet([], {
  columns: [
    { key: "name", title: "Node" },
    { key: "x", title: "X (m)", align: "end", value: (row) => Number(row.at[0].toFixed(3)) },
    { key: "y", title: "Y (m)", align: "end", value: (row) => Number(row.at[1].toFixed(3)) },
    { key: "z", title: "Z (m)", align: "end", value: (row) => Number(row.at[2].toFixed(3)) },
    { key: "support", title: "Support", value: (row) => row.support?.name ?? "" },
    { key: "fixity", title: "Held", value: (row) => row.support ? DOFS.filter((_, i) => row.support.fixity[i] !== false).join(" ") : "" }
  ],
  empty: "No node.",
  onSelect: (id) => pick({ kind: "node", id })
});
var loadsSheet = spreadsheet([], {
  columns: [
    { key: "name", title: "Load" },
    { key: "on", title: "On" },
    { key: "kind", title: "Kind", width: "5rem" },
    { key: "factor", title: "Factor", width: "5rem", align: "end" },
    { key: "x", title: "X", align: "end", edit: "number" },
    { key: "y", title: "Y", align: "end", edit: "number" },
    { key: "z", title: "Z", align: "end", edit: "number" }
  ],
  empty: "No load in this load case.",
  onSelect: (id) => pick({ kind: "load", id }),
  onEdit: (id, column, value) => {
    const load = loadOf(id);
    if (!load) return;
    const prefix = load.kind === "point" ? "" : load.kind === "line" ? "Linear" : "Planar";
    void edit("Edit load", (file) => editLoad(file, id, { [`${prefix}Force${column.toUpperCase()}`]: Number(value) * units().k }));
  }
});
var resultsSheet = spreadsheet([], {
  columns: [
    { key: "on", title: "Member", width: "9rem" },
    { key: "at", title: "At (m)", align: "end" },
    ...[["n", "N"], ["vy", "Vy"], ["vz", "Vz"], ["t", "T"], ["my", "My"], ["mz", "Mz"], ["ux", "ux (mm)"], ["uy", "uy (mm)"], ["uz", "uz (mm)"]].map(([key, title]) => ({ key, title, align: "end" }))
  ],
  empty: "No result for this load case.",
  limit: 200,
  onSelect: (id) => {
    const on = shownReactions().find((item) => id.startsWith(item.id))?.on;
    if (on) pick({ kind: "member", id: on });
  }
});
var reactionValue = (key, digits = 2) => (row) => Number(row[key].toFixed(digits));
var reactionsSheet = spreadsheet([], {
  columns: [
    { key: "node", title: "Node", width: "9rem" },
    ...["fx", "fy", "fz", "mx", "my", "mz"].map((key) => ({ key, title: key.toUpperCase().replace(/^(.)(.)$/, (_, a, b) => `${a}${b.toLowerCase()}`), align: "end", value: reactionValue(key) }))
  ],
  empty: "No support reaction for this load case.",
  onSelect: (id) => {
    const on = shownReactions().find((item) => item.id === id)?.on;
    if (on) pick({ kind: "node", id: on });
  }
});
var checksSheet = spreadsheet([], {
  columns: [
    { key: "name", title: "Member", width: "9rem" },
    { key: "role", title: "Role", width: "5rem" },
    { key: "section", title: "Section" },
    { key: "utilisation", title: "Utilisation", align: "end" },
    { key: "from", title: "Combination" },
    { key: "ratio", title: "L/\u03B4, h/\u03B4", align: "end" },
    { key: "status", title: "Status" }
  ],
  empty: "No check: no result of a combination.",
  rowClass: (row) => row.status === "OK" || row.status === "\u2013" ? "" : "is-failing",
  onSelect: (id) => pick({ kind: "member", id })
});
var tableTabs = tabs([
  { id: "members", label: "Members", content: membersSheet },
  { id: "nodes", label: "Nodes", content: nodesSheet },
  { id: "loads", label: "Loads", content: loadsSheet },
  { id: "results", label: "Results", content: resultsSheet },
  { id: "reactions", label: "Reactions", content: reactionsSheet },
  { id: "checks", label: "Checks", content: checksSheet }
], (id) => {
  state.table = id;
  paint();
});
var tables = el("section", { class: "Tables Glass" }, tableTabs);
function paintTables() {
  const current = model();
  tables.hidden = !current;
  if (!current) return;
  const u = units();
  const selected = state.picked?.id ?? null;
  membersSheet.update(current.members, { selected });
  nodesSheet.update(current.nodes, { selected });
  loadsSheet.update(shownLoads().map(({ load, factor }) => {
    const [x, y, z] = forceOf(load.values).map((v) => Number((v / u.k).toFixed(3)));
    return { id: load.id, name: load.name, on: itemName(load.on), kind: load.kind, x, y, z, factor };
  }), { selected });
  const k = u.k;
  reactionsSheet.update(shownReactions().filter((item) => !item.at.length && nodeOf(item.on)).map((item) => {
    const v = item.values[0] ?? {};
    const name = itemName(item.on) + (item.id.endsWith(":max") ? " max" : item.id.endsWith(":min") ? " min" : "");
    return { id: item.id, node: name, fx: (v.ForceX ?? 0) / k, fy: (v.ForceY ?? 0) / k, fz: (v.ForceZ ?? 0) / k, mx: (v.MomentX ?? 0) / k, my: (v.MomentY ?? 0) / k, mz: (v.MomentZ ?? 0) / k };
  }), { selected });
  const setName = (id) => current.combinations.find((item) => item.id === id)?.name.split(":")[0] ?? "";
  checksSheet.update(checks().slice().sort((a, b) => (b.utilisation ?? -1) - (a.utilisation ?? -1)).map((item) => ({
    id: item.id,
    name: item.name,
    role: item.role,
    section: item.section,
    utilisation: item.utilisation === null ? "\u2013" : Number(item.utilisation.toFixed(3)),
    from: setName(item.utilisationFrom),
    ratio: item.ratio === null ? "" : item.ratio === Infinity ? "\u221E" : `${Math.round(item.ratio)} (\u2265 ${item.limit})`,
    status: item.status === "ok" ? "OK" : item.status === "no result" ? "\u2013" : `Fails: ${item.status}`
  })), { selected });
  const reactions = shownReactions();
  const fix = (v, scale, digits = 2) => Number(((v ?? 0) / scale).toFixed(digits));
  resultsSheet.update(reactions.filter((item) => item.kind === "force" && item.at.length).flatMap((item) => {
    const tail = item.id.endsWith(":max") ? ":max" : item.id.endsWith(":min") ? ":min" : "";
    const moves = reactions.find((other) => other.kind === "displacement" && other.on === item.on && other.id.endsWith(tail) && other.at.length === item.at.length);
    return item.at.map((at, i) => {
      const f = item.values[i] ?? {}, d = moves?.values[i] ?? {};
      return {
        id: `${item.id}-${i}`,
        on: itemName(item.on) + (tail ? ` ${tail.slice(1)}` : ""),
        at: Number(at.toFixed(3)),
        n: fix(f.ForceX, k),
        vy: fix(f.ForceY, k),
        vz: fix(f.ForceZ, k),
        t: fix(f.MomentX, k),
        my: fix(f.MomentY, k),
        mz: fix(f.MomentZ, k),
        ux: fix(d.DisplacementX, 1e-3),
        uy: fix(d.DisplacementY, 1e-3),
        uz: fix(d.DisplacementZ, 1e-3)
      };
    });
  }));
}
var busyNote = el("div", { class: "Busy Glass", hidden: true });
var welcome = el(
  "div",
  { class: "Welcome Glass" },
  // a picture of each example (scripts/structural-thumbnails.mjs), and its name
  el("div", { class: "Examples" }, ...EXAMPLES.map((item) => el(
    "button",
    { class: "Example", type: "button", title: item.text, onclick: () => void open([item.href]) },
    el("img", { src: item.picture, alt: "", width: 160, height: 160 }),
    el("b", {}, item.name)
  ))),
  el("div", { class: "Row" }, primary(button("Open IFC file", () => fileInput.click(), "folder_open")))
);
var hud = el("div", { class: "Hud" }, side, toolbar, range, inspector, busyNote, welcome, tables);
var sheets = sheetBar({
  root: hud,
  items: [
    { id: "model", label: "Model", icon: "tune", panel: side },
    { id: "tables", label: "Tables", icon: "table_rows", panel: tables, when: () => Boolean(model()) }
  ],
  actions: [button("Fit", fit, "fit_screen")],
  covered: () => !inspector.hidden,
  onChange: () => pick(null)
});
hud.append(sheets);
function paint() {
  hud.classList.toggle("is-hidden", state.hidden);
  welcome.hidden = context.models.length > 0 || Boolean(state.busy);
  busyNote.hidden = !state.busy;
  busyNote.textContent = state.busy;
  paintSide();
  paintToolbar();
  paintRange();
  paintInspector();
  paintTables();
  sheets.refresh();
}
document.body.append(el("div", { class: "App" }, viewer, overlay, hud, fileInput));
viewer.addEventListener("pointerdown", () => {
  if (state.picked) pick(null);
});
subscribe(context, (data) => data.models.map((item) => `${item.id}:${item.revision}:${item.live}`).join(" "), () => void reread());
subscribe(context, (data) => data.active?.guid ?? null, (guid) => {
  const member = guid ? model()?.members.find((item) => item.elements.includes(guid)) : null;
  if (member && state.picked?.id !== member.id) {
    state.picked = { kind: "member", id: member.id };
    dirty++;
    paint();
  }
});
paint();
requestAnimationFrame(frame);
window.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || isTyping() || event.altKey) return;
  const key = event.key.toLowerCase();
  const command = event.ctrlKey || event.metaKey;
  if (command && key === "z") void (event.shiftKey ? redo(context) : undo(context));
  else if (command && key === "y") void redo(context);
  else if (command) return;
  else if (key === "h") {
    state.hidden = !state.hidden;
    paint();
  } else if (key === "f") fit();
  else if (key === "escape") pick(null);
  else return;
  event.preventDefault();
});
window.bonsai = { engine, context, lib, state, ready: true };
var sources = new URLSearchParams(location.search).getAll("src");
if (sources.length) await open(sources.map((src) => new URL(src, location.href).href));
