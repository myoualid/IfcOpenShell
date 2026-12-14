// apps/coordinate/src/main.ts
import * as lib from "@aeco-dev/bonsaiweb";
import {
  CLASH_COLOR_A,
  CLASH_COLOR_B,
  CLASH_STATUSES,
  addClashRule,
  attachUndo,
  autosave,
  clashData,
  clashPointInViewer,
  createContext,
  createEngine,
  download,
  editClashes,
  editClashRule,
  isolate,
  loadModel,
  opfsStorage,
  opfsViewCache,
  redo,
  removeClashRule,
  runClash,
  saveClashViewpoint,
  setClashStatus,
  setShading,
  showAll,
  showClash,
  subscribe,
  toIfcClashJson,
  undo
} from "@aeco-dev/bonsaiweb";
import { button, checkbox, dropdown, el, field, icon, iconButton, isTyping, labeled, numberInput, searchInput, section, sheetBar, spreadsheet, textInput } from "@aeco-dev/bonsaiweb/gui";
var EXAMPLE = ["office_frame.ifc", "office_services.ifc"].map((name) => new URL(`../../files/ifc/${name}`, import.meta.url).href);
var EXAMPLE_SET = { name: "Services and structure", a: { models: [], classes: "IfcDuctSegment, IfcPipeSegment" }, b: { models: [], classes: "IfcBeam, IfcColumn, IfcMember, IfcSlab" } };
var MODES = [
  { mode: "intersection", title: "Hard", help: "Elements that go into each other." },
  { mode: "collision", title: "Touch", help: "Elements that touch or go into each other." },
  { mode: "clearance", title: "Clearance", help: "Elements nearer to each other than a distance." }
];
var KINDS = [
  { name: "Walls", classes: ["IfcWall"] },
  { name: "Slabs", classes: ["IfcSlab"] },
  { name: "Roofs", classes: ["IfcRoof"] },
  { name: "Beams", classes: ["IfcBeam"] },
  { name: "Columns", classes: ["IfcColumn"] },
  { name: "Members", classes: ["IfcMember"] },
  { name: "Footings", classes: ["IfcFooting"] },
  { name: "Doors", classes: ["IfcDoor"] },
  { name: "Windows", classes: ["IfcWindow"] },
  { name: "Stairs", classes: ["IfcStair", "IfcStairFlight"] },
  { name: "Railings", classes: ["IfcRailing"] },
  { name: "Ducts", classes: ["IfcDuctSegment", "IfcDuctFitting"] },
  { name: "Pipes", classes: ["IfcPipeSegment", "IfcPipeFitting"] },
  { name: "Cable trays", classes: ["IfcCableCarrierSegment", "IfcCableCarrierFitting"] },
  { name: "Furniture", classes: ["IfcFurniture", "IfcFurnishingElement"] }
];
var STATUS = { new: "New", active: "Active", reviewed: "Reviewed", approved: "Approved", resolved: "Resolved" };
var STATUS_HELP = {
  new: "Found by a run; nobody looked at it yet",
  active: "Somebody must change the model",
  reviewed: "Looked at; no decision yet",
  approved: "Accepted as it is: no change",
  resolved: "Fixed: the last run did not find it again"
};
var VERB = { protrusion: "protrudes into", pierce: "passes through", collision: "touches", clearance: "is too close to" };
var GROUPS = { none: "No groups", storey: "Storey", location: "Location", types: "Element types", models: "Models", status: "Status", assignee: "Assigned to" };
var OPEN = ["new", "active"];
var mm = (metres) => `${Math.round(metres * 1e3)} mm`;
var nameOf = (side2) => side2.name || side2.ifcClass.replace(/^Ifc/, "");
var typeOf = (side2) => side2.ifcClass.replace(/^Ifc/, "");
var verb = (item) => VERB[item.type] ?? "clashes with";
var sentence = (item) => `${nameOf(item.a)} ${verb(item)} ${nameOf(item.b)}`;
var pair = (a, b) => a === b ? a : [a, b].sort().join(" / ");
var statusChip = (status) => el("span", { class: `Status s-${status}`, title: STATUS_HELP[status] }, STATUS[status]);
var classList = (text) => text.split(",").map((item) => item.trim()).filter(Boolean);
var plural = (count, word) => `${count} ${word}${count === 1 ? "" : "es"}`;
var viewer = el("div", { id: "viewer" });
var engine = await createEngine(viewer, { viewCache: opfsViewCache() });
var context = createContext(engine);
attachUndo(context);
var PANELS = "coordinate.panels";
var panels = { side: true, inspector: true, review: true, rules: true, ...JSON.parse(localStorage.getItem(PANELS) ?? "{}") };
var state = {
  ruleId: null,
  filter: "all",
  groupBy: "storey",
  search: "",
  active: null,
  checked: [],
  running: "",
  busy: "",
  xray: false,
  only: false,
  hidden: false
};
var rules = () => clashData(context).rules;
var rule = () => rules().find((item) => item.id === state.ruleId) ?? rules()[0] ?? null;
var runOf = (id) => clashData(context).runs[id];
var clashes = () => {
  const current = rule();
  return current ? runOf(current.id)?.clashes ?? [] : [];
};
var active = () => clashes().find((item) => item.key === state.active) ?? null;
var modelName = (id) => context.federation.models.find((model) => model.id === id)?.displayName ?? "Model";
var storeyOf = (side2) => side2.storey || "No storey";
var matches = (item, filter) => filter === "all" || (filter === "open" ? OPEN.includes(item.status) : item.status === filter);
var shown = () => {
  const words = state.search.toLowerCase().split(/\s+/).filter(Boolean);
  return clashes().filter((item) => {
    if (!matches(item, state.filter)) return false;
    if (!words.length) return true;
    const text = [sentence(item), typeOf(item.a), typeOf(item.b), storeyOf(item.a), storeyOf(item.b), modelName(item.a.model), modelName(item.b.model), item.assignee, item.comment].join(" ").toLowerCase();
    return words.every((word) => text.includes(word));
  });
};
function savePanels() {
  localStorage.setItem(PANELS, JSON.stringify(panels));
  paint();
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
  for (const file of files) await busy(`Opening ${typeof file === "string" ? decodeURIComponent(file.split("/").pop() ?? "") : file.name}\u2026`, () => loadModel(context, file));
}
async function openExample() {
  await open(EXAMPLE);
  state.ruleId = addClashRule(context, EXAMPLE_SET);
  await run([state.ruleId]);
}
async function show(key) {
  const current = rule();
  if (!current) return;
  state.active = key;
  paint();
  await showClash(context, current.id, key);
  if (state.only) await isolate(context);
}
var order = () => {
  const open2 = review.rows();
  return open2.length ? open2 : shown();
};
function step(by) {
  const list = order();
  if (!list.length) return;
  const at = list.findIndex((item) => item.key === state.active);
  void show(list[at < 0 ? 0 : (at + by + list.length) % list.length].key);
}
async function run(ids) {
  try {
    for (const [i, id] of ids.entries()) {
      state.running = ids.length > 1 ? `Running ${i + 1} of ${ids.length}\u2026` : "Running\u2026";
      paint();
      await runClash(context, id);
    }
    state.running = "";
    paint();
    const first = order().find((item) => !item.gone);
    if (first) await show(first.key);
  } catch (error) {
    alert(error.message);
  } finally {
    state.running = "";
    paint();
  }
}
function change(keys, changes) {
  const current = rule();
  if (current && keys.length) editClashes(context, current.id, keys, changes);
}
var fileInput = el("input", { type: "file", accept: ".ifc", multiple: true, hidden: true });
fileInput.addEventListener("change", () => {
  const files = [...fileInput.files ?? []];
  fileInput.value = "";
  void open(files);
});
var primary = (element) => {
  element.classList.add("primary");
  return element;
};
function panelHead(title, key, ...more) {
  const open2 = panels[key];
  return el(
    "div",
    { class: "Panel-head" },
    el("h2", { class: "Panel-title" }, title),
    ...more.filter((part) => part !== null),
    iconButton(open2 ? "expand_less" : "expand_more", open2 ? `Collapse ${title}` : `Expand ${title}`, () => {
      panels[key] = !panels[key];
      savePanels();
    })
  );
}
var modelsSheet = spreadsheet([], {
  columns: [{ key: "name", title: "Model" }, { key: "count", title: "Open", width: "4rem", align: "end" }],
  numbers: false,
  empty: "No model."
});
var openCount = (id) => runOf(id)?.clashes.filter((clash) => OPEN.includes(clash.status)).length ?? null;
var setsSheet = spreadsheet([], {
  columns: [
    { key: "name", title: "Clash set", edit: "text" },
    { key: "mode", title: "Type", width: "5.5rem", value: (item) => MODES.find((mode) => mode.mode === item.mode)?.title ?? item.mode },
    { key: "open", title: "Open", width: "3.5rem", align: "end", value: (item) => openCount(item.id), render: (item) => String(openCount(item.id) ?? "\u2013") }
  ],
  numbers: false,
  empty: "No clash set.",
  onSelect: (id) => {
    state.ruleId = id;
    state.active = null;
    review.check([]);
    paint();
  },
  onEdit: (id, _column, value) => editClashRule(context, id, { name: String(value).trim() || "Clash set" })
});
var rulesBox = el("div", { class: "Rules" });
function kindPicker(group, color, edit, same) {
  const list = classList(group.classes);
  const toggle = (label, on, onClick, title = "") => {
    const element = el("button", { class: `Toggle${on ? " is-on" : ""}`, type: "button", title, onclick: onClick }, label);
    element.style.setProperty("--on", color);
    element.setAttribute("aria-pressed", String(on));
    return element;
  };
  const flip = (classes) => {
    const all = classes.every((name) => list.includes(name));
    const next = all ? list.filter((name) => !classes.includes(name)) : [...list, ...classes.filter((name) => !list.includes(name))];
    edit({ ...group, classes: next.join(", ") });
  };
  return el(
    "div",
    { class: "Toggles" },
    same ? toggle("Same as A", same.on, () => same.set(true), "Test the elements of A against each other") : null,
    toggle("All elements", !same?.on && list.length === 0, () => edit({ models: same?.on ? [] : group.models, classes: "" })),
    ...KINDS.map((kind) => toggle(kind.name, !same?.on && kind.classes.every((name) => list.includes(name)), () => {
      if (same?.on) edit({ models: [], classes: kind.classes.join(", ") });
      else flip(kind.classes);
    }, kind.classes.join(", ")))
  );
}
function paintRules() {
  const current = rule();
  if (!current || !panels.rules) {
    rulesBox.replaceChildren();
    return;
  }
  const edit = (changes) => editClashRule(context, current.id, changes);
  const modes = el("div", { class: "Segments", attrs: { role: "radiogroup", "aria-label": "Clash type" } }, ...MODES.map((item) => el("button", {
    class: `Segment${item.mode === current.mode ? " is-on" : ""}`,
    type: "button",
    title: item.help,
    attrs: { role: "radio", "aria-checked": String(item.mode === current.mode) },
    onclick: () => edit({ mode: item.mode })
  }, item.title)));
  const distance = numberInput(Math.round(current.clearance * 1e3), 10);
  distance.min = "0";
  distance.addEventListener("change", () => edit({ clearance: Math.max(0, distance.valueAsNumber || 0) / 1e3 }));
  const modelOptions = { "": "All models" };
  for (const model of context.federation.models) modelOptions[model.id] = model.displayName;
  const groupMore = (label, group, change2) => {
    const classes = textInput(group.classes, (value) => change2({ ...group, classes: value }));
    classes.placeholder = "IfcElement";
    return el(
      "div",
      { class: "More-group" },
      field(`${label} \xB7 models`, dropdown(modelOptions, group.models[0] ?? "", (value) => change2({ ...group, models: value ? [value] : [] }))),
      field(`${label} \xB7 IFC classes`, classes, "Separate with commas. !IfcWall leaves walls out.")
    );
  };
  const tolerance = numberInput(Math.round(current.tolerance * 1e3), 1);
  tolerance.min = "0";
  tolerance.addEventListener("change", () => edit({ tolerance: Math.max(0, tolerance.valueAsNumber || 0) / 1e3 }));
  const more = section(
    { title: "Models and IFC classes", collapsed: true },
    el(
      "div",
      { class: "More" },
      groupMore("A", current.a, (a) => edit({ a })),
      current.b ? groupMore("B", current.b, (b) => edit({ b })) : null,
      current.mode === "intersection" ? field("Tolerance (mm): ignore less deep", tolerance) : null,
      current.mode === "collision" ? labeled(checkbox(current.allowTouching, (on) => edit({ allowTouching: on })), "Ignore elements that only touch") : null,
      current.mode !== "collision" ? labeled(checkbox(current.checkAll, (on) => edit({ checkAll: on })), "Find the deepest point (slower)") : null
    )
  );
  rulesBox.replaceChildren(...[
    modes,
    el("p", { class: "Muted" }, MODES.find((item) => item.mode === current.mode)?.help ?? ""),
    current.mode === "clearance" ? el("label", { class: "Inline" }, "Minimum distance", distance, "mm") : null,
    el("div", { class: "Label" }, el("span", { class: "Swatch", style: { background: CLASH_COLOR_A } }), "Group A"),
    kindPicker(current.a, CLASH_COLOR_A, (a) => edit({ a })),
    el("div", { class: "Label" }, el("span", { class: "Swatch", style: { background: CLASH_COLOR_B } }), "Group B"),
    kindPicker(current.b ?? { models: [], classes: "" }, CLASH_COLOR_B, (b) => edit({ b }), { on: current.b === null, set: (on) => edit({ b: on ? null : { models: [], classes: "" } }) }),
    more
  ].filter((part) => part !== null));
}
var runButton = primary(button("Run clash set", () => {
  const current = rule();
  if (current) void run([current.id]);
}, "play_arrow"));
var runAllButton = button("Run all", () => void run(rules().map((item) => item.id)), "fast_forward");
var runNote = el("div", { class: "Note" });
var rulesHead = el("div");
function paintRun() {
  const current = rule();
  runButton.disabled = Boolean(state.running) || !current || !context.federation.models.length;
  runAllButton.disabled = Boolean(state.running) || !context.federation.models.length || rules().length < 2;
  runButton.lastChild.textContent = state.running || "Run clash set";
  const result = current ? runOf(current.id) : void 0;
  runNote.replaceChildren(
    state.running ? el("p", {}, el("span", { class: "Spinner" }), "Testing the elements in the background.") : !context.federation.models.length ? el("p", { class: "Muted" }, "Open a model first.") : !current ? el("p", { class: "Muted" }, "Make a clash set first.") : !result ? el("p", { class: "Muted" }, "Not run yet.") : el("p", { class: "Muted" }, `Run ${new Date(result.at).toLocaleString()} \xB7 ${result.elements.a} \xD7 ${result.elements.b} elements \xB7 ${(result.ms / 1e3).toFixed(1)} s`),
    ...(result?.notes ?? []).map((note) => el("p", { class: "Warn" }, note))
  );
  rulesHead.replaceChildren(panelHead(current ? `Rules \xB7 ${current.name}` : "Rules", "rules"));
}
var sideBody = el(
  "div",
  { class: "Side-body" },
  el(
    "section",
    { class: "Block" },
    el("div", { class: "Panel-head" }, el("h2", { class: "Panel-title" }, "Models"), iconButton("add", "Open IFC files", () => fileInput.click())),
    modelsSheet
  ),
  el(
    "section",
    { class: "Block" },
    el(
      "div",
      { class: "Panel-head" },
      el("h2", { class: "Panel-title" }, "Clash sets"),
      iconButton("add", "New clash set", () => {
        state.ruleId = addClashRule(context, { name: `Clash set ${rules().length + 1}` });
        state.active = null;
        paint();
      }),
      iconButton("delete", "Delete the clash set", () => {
        const current = rule();
        if (current && confirm(`Delete the clash set "${current.name}" and its results?`)) removeClashRule(context, current.id);
      })
    ),
    setsSheet,
    el("div", { class: "Row" }, runButton, runAllButton),
    runNote
  ),
  el("section", { class: "Block" }, rulesHead, rulesBox)
);
var side = el(
  "aside",
  { class: "Side Glass" },
  el(
    "div",
    { class: "Side-top" },
    el("div", { class: "Brand" }, el("img", { src: "../files/images/BonsaiWeb.svg", alt: "" }), el("span", {}, "Coordinate")),
    iconButton("undo", "Undo (Ctrl+Z)", () => void undo(context)),
    iconButton("redo", "Redo (Ctrl+Y)", () => void redo(context)),
    iconButton("left_panel_close", "Collapse the sidebar", () => {
      panels.side = false;
      savePanels();
    })
  ),
  sideBody,
  fileInput
);
var rail = el(
  "aside",
  { class: "Rail Glass" },
  iconButton("left_panel_open", "Expand the sidebar", () => {
    panels.side = true;
    savePanels();
  }),
  iconButton("add", "Open IFC files", () => fileInput.click()),
  iconButton("play_arrow", "Run clash set", () => {
    const current = rule();
    if (current && !state.running) void run([current.id]);
  })
);
var kpis = el("div", { class: "Kpis Glass" });
function paintKpis() {
  const current = rule();
  const all = clashes();
  kpis.hidden = !current || !runOf(current.id);
  if (!current || kpis.hidden) return;
  const count = (filter) => all.filter((item) => matches(item, filter)).length;
  const closed = count("approved") + count("resolved");
  const tile = (filter, label, value, title) => el("button", {
    class: `Kpi k-${filter}${state.filter === filter ? " is-on" : ""}`,
    type: "button",
    title: `${title}. Click to show only these.`,
    onclick: () => {
      state.filter = state.filter === filter ? "all" : filter;
      paint();
    }
  }, el("span", { class: "Kpi-value" }, String(value)), el("span", { class: "Kpi-label" }, label));
  const share = all.length ? Math.round(closed / all.length * 100) : 0;
  kpis.replaceChildren(
    el(
      "div",
      { class: "Kpis-name" },
      el("span", {}, current.name),
      el("span", { class: "Muted" }, `${share}% closed`),
      el("div", { class: "Meter", title: "Approved and resolved" }, el("span", { style: { width: `${share}%` } }))
    ),
    tile("all", "Total", all.length, "Every clash of the set"),
    tile("open", "Open", count("open"), "New and active: a decision is necessary"),
    ...["reviewed", "approved", "resolved"].map((status) => tile(status, STATUS[status], count(status), STATUS_HELP[status]))
  );
}
var overlay = document.createElementNS("http://www.w3.org/2000/svg", "svg");
overlay.classList.add("Overlay");
var tag = el("div", { class: "Tag", hidden: true });
var busyNote = el("div", { class: "Busy Glass", hidden: true });
var inspector = el("aside", { class: "Inspector Glass" });
var phoneOnly = (element) => {
  element.classList.add("Phone-only");
  return element;
};
var people = el("datalist", { id: "people" });
var toolButton = (label, iconName, key, action) => button(label, async () => {
  state[key] = !state[key];
  await action(state[key]);
  paint();
}, iconName);
function paintInspector() {
  const current = rule();
  const item = active();
  inspector.hidden = !current || !runOf(current.id);
  inspector.classList.toggle("is-empty", !item);
  if (!current || inspector.hidden) return;
  const list = order();
  const at = item ? list.indexOf(item) : -1;
  const head = panelHead(
    "Clash",
    "inspector",
    el("span", { class: "Muted Grow" }, item ? `${at < 0 ? "\u2013" : at + 1} of ${list.length}` : `${list.length} shown`),
    iconButton("chevron_left", "Previous clash (K)", () => step(-1)),
    iconButton("chevron_right", "Next clash (J)", () => step(1)),
    // on a phone the clash covers the list: this goes back to it
    phoneOnly(iconButton("close", "Back to the list", () => {
      state.active = null;
      paint();
    }))
  );
  if (!panels.inspector || !item) {
    inspector.replaceChildren(head, panels.inspector ? el("p", { class: "Muted Pad" }, "Select a clash in the review, or press J.") : "");
    return;
  }
  const sideCard = (label, color, element) => el(
    "div",
    { class: "Element" },
    el("span", { class: "Swatch", style: { background: color } }),
    el(
      "div",
      {},
      el("div", { class: "Element-name" }, nameOf(element)),
      el("div", { class: "Muted" }, `${label} \xB7 ${typeOf(element)} \xB7 ${storeyOf(element)} \xB7 ${modelName(element.model)}`)
    )
  );
  const assignee = textInput(item.assignee, (value) => change([item.key], { assignee: value.trim() }));
  assignee.placeholder = "Nobody";
  assignee.setAttribute("list", "people");
  const comment = el("textarea", { class: "InputText Comment", rows: 3, placeholder: "What to do, and why" });
  comment.value = item.comment;
  comment.addEventListener("change", () => change([item.key], { comment: comment.value }));
  const tool = (element, on = false) => {
    element.disabled = item.gone;
    element.classList.toggle("is-on", on);
    return element;
  };
  inspector.replaceChildren(
    head,
    el(
      "div",
      { class: "Pad Stack" },
      el("p", { class: "Lead" }, el("b", { style: { color: CLASH_COLOR_A } }, nameOf(item.a)), ` ${verb(item)} `, el("b", { style: { color: CLASH_COLOR_B } }, nameOf(item.b))),
      el(
        "div",
        { class: "Facts" },
        el("div", {}, el("span", { class: "Fact-value" }, item.gone ? "gone" : mm(item.distance)), el("span", { class: "Muted" }, item.type === "clearance" ? "distance" : "depth")),
        el("div", {}, el("span", { class: "Fact-value" }, String(item.group)), el("span", { class: "Muted" }, "location")),
        el("div", {}, el("span", { class: "Fact-value" }, new Date(item.found).toLocaleDateString()), el("span", { class: "Muted" }, "found"))
      ),
      sideCard("A", CLASH_COLOR_A, item.a),
      sideCard("B", CLASH_COLOR_B, item.b),
      el("div", { class: "Segments Fill" }, ...CLASH_STATUSES.map((status, i) => el("button", {
        class: `Segment${item.status === status ? ` is-on s-${status}` : ""}`,
        type: "button",
        title: `${STATUS_HELP[status]} (key ${i + 1})`,
        onclick: () => setClashStatus(context, current.id, item.key, status)
      }, STATUS[status]))),
      field("Assigned to", assignee),
      field("Comment", comment),
      el(
        "div",
        { class: "Row Center" },
        tool(button(item.viewpoint ? "Update viewpoint" : "Save viewpoint", () => saveClashViewpoint(context, current.id, [item.key]), "photo_camera")),
        item.viewpoint ? button("Clear", () => change([item.key], { viewpoint: void 0 })) : null,
        el("span", { class: "Muted" }, item.viewpoint ? "Saved" : "None: fit on the pair")
      ),
      el(
        "div",
        { class: "Row" },
        tool(toolButton("Isolate", "filter_center_focus", "only", (on) => on && state.active ? show(state.active) : showAll(context)), state.only),
        tool(toolButton("X-ray", "opacity", "xray", (on) => setShading(context, { xray: on })), state.xray),
        tool(button("Frame", () => void (state.active && show(state.active)), "center_focus_strong"))
      )
    )
  );
}
var svg = (name, attributes) => {
  const element = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  return element;
};
function frame() {
  requestAnimationFrame(frame);
  const item = active();
  const project = (point) => {
    const at = item && !item.gone ? clashPointInViewer(context, point) : null;
    return at ? engine.viewer?.projectWorld(at) ?? null : null;
  };
  const a = item ? project(item.p1) : null;
  const b = item ? project(item.p2) : null;
  overlay.replaceChildren();
  tag.hidden = !a || !b;
  if (!a || !b || !item) return;
  overlay.append(svg("circle", { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, r: 18, class: "Ring" }));
  overlay.append(svg("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: "Link" }));
  for (const p of [a, b]) overlay.append(svg("circle", { cx: p.x, cy: p.y, r: 3.5, class: "Dot" }));
  tag.textContent = mm(item.distance);
  tag.style.left = `${(a.x + b.x) / 2 + 24}px`;
  tag.style.top = `${(a.y + b.y) / 2 - 11}px`;
}
var statusChoices = Object.fromEntries(CLASH_STATUSES.map((status) => [status, STATUS[status]]));
var columns = [
  { key: "status", title: "Status", width: "7rem", value: (item) => item.status, render: (item) => statusChip(item.status), edit: statusChoices },
  { key: "what", title: "Description", value: sentence, render: (item) => el("span", {}, el("b", { style: { color: CLASH_COLOR_A } }, nameOf(item.a)), ` ${verb(item)} `, el("b", { style: { color: CLASH_COLOR_B } }, nameOf(item.b))) },
  { key: "distance", title: "Distance", width: "5.5rem", align: "end", value: (item) => item.gone ? null : Math.round(item.distance * 1e3), render: (item) => item.gone ? "gone" : mm(item.distance) },
  { key: "storey", title: "Storey", width: "9rem", value: (item) => pair(storeyOf(item.a), storeyOf(item.b)) },
  { key: "group", title: "Location", width: "5rem", align: "end", value: (item) => item.group },
  { key: "assignee", title: "Assigned to", width: "9rem", edit: "text" },
  { key: "comment", title: "Comment", edit: "text" },
  { key: "viewpoint", title: "View", width: "3.5rem", align: "center", value: (item) => item.viewpoint ? 1 : 0, render: (item) => item.viewpoint ? icon("photo_camera", "Small") : "" }
];
var groupOf = {
  storey: (item) => pair(storeyOf(item.a), storeyOf(item.b)),
  location: (item) => `Location ${item.group}`,
  // a pair does not depend on which element is A
  types: (item) => [typeOf(item.a), typeOf(item.b)].sort().join(" / "),
  models: (item) => pair(modelName(item.a.model), modelName(item.b.model)),
  status: (item) => `${CLASH_STATUSES.indexOf(item.status) + 1} \xB7 ${STATUS[item.status]}`,
  assignee: (item) => item.assignee || "Not assigned"
};
var review = spreadsheet([], {
  columns,
  key: (item) => item.key,
  rowClass: (item) => item.gone ? "is-gone" : "",
  empty: "No clashes. Run a clash set.",
  checks: true,
  onCheck: (keys) => {
    state.checked = keys;
    paintBatch();
  },
  onSelect: (key) => void show(key),
  onEdit: (key, column, value) => {
    if (column === "status") change([key], { status: value });
    else change([key], { [column]: String(value) });
  }
});
var search = searchInput("Search elements, storeys, people\u2026", (value) => {
  state.search = value;
  paint();
});
var groupChoice = dropdown(GROUPS, state.groupBy, (value) => {
  state.groupBy = value;
  paint();
});
var batch = el("div", { class: "Batch", hidden: true });
function paintBatch() {
  const keys = state.checked;
  batch.hidden = !keys.length;
  if (batch.hidden) return;
  const status = dropdown({ "": "Set status\u2026", ...statusChoices }, "", (value) => change(keys, { status: value }));
  const assignee = textInput("");
  assignee.placeholder = "Assign to\u2026";
  assignee.setAttribute("list", "people");
  assignee.addEventListener("keydown", (event) => {
    if (event.key === "Enter") change(keys, { assignee: assignee.value.trim() });
  });
  batch.replaceChildren(
    el("span", { class: "Batch-count" }, `${plural(keys.length, "clash")} checked`),
    status,
    assignee,
    button("Assign", () => change(keys, { assignee: assignee.value.trim() }), "person"),
    button("Save viewpoint", () => {
      const current = rule();
      if (current) saveClashViewpoint(context, current.id, keys);
    }, "photo_camera"),
    el("span", { class: "Grow" }),
    button("Uncheck", () => {
      review.check([]);
      paint();
    })
  );
}
var reviewPanel = el("section", { class: "Review Glass" });
var reviewHead = el("div");
var reviewBody = el(
  "div",
  { class: "Review-body" },
  el(
    "div",
    { class: "Toolbar" },
    search,
    el("label", { class: "Inline" }, "Group by", groupChoice),
    el("span", { class: "Muted Grow Hint" }, "Double-click a cell to edit \xB7 J K next \xB7 1\u20135 status \xB7 H hides the panels"),
    button("Export JSON", () => download(new Blob([toIfcClashJson(context)], { type: "application/json" }), "clashes.json"), "download")
  ),
  batch,
  review
);
reviewPanel.append(reviewHead, reviewBody);
function paintReview() {
  const list = shown();
  const all = clashes();
  const label = state.filter === "all" ? "" : ` \xB7 ${state.filter === "open" ? "Open" : STATUS[state.filter]}`;
  reviewHead.replaceChildren(panelHead("Review", "review", el("span", { class: "Muted Grow" }, `${list.length} of ${plural(all.length, "clash")}${label}`)));
  reviewPanel.classList.toggle("is-collapsed", !panels.review);
  reviewBody.hidden = !panels.review && sheets.opened !== "review";
  const group = state.groupBy === "none" ? void 0 : groupOf[state.groupBy];
  review.update(list, { selected: state.active, group, groupsClosed: Boolean(group) && list.length > 150 });
  state.checked = review.checked();
  paintBatch();
  people.replaceChildren(...[...new Set(all.map((item) => item.assignee).filter(Boolean))].sort().map((name) => el("option", { value: name })));
}
var welcome = el(
  "div",
  { class: "Welcome Glass" },
  el("h1", {}, "Clash review"),
  el("p", {}, "Open the IFC models of the project, make clash sets, and run them. Then review each clash and give it a status. The files stay on this computer."),
  el("div", { class: "Row" }, primary(button("Open IFC files", () => fileInput.click(), "folder_open")), button("Load example", () => void openExample()))
);
var hud = el("div", { class: "Hud" }, side, rail, kpis, inspector, busyNote, welcome, reviewPanel);
var sheets = sheetBar({
  root: hud,
  items: [
    { id: "side", label: "Clash sets", icon: "tune", panel: side },
    { id: "review", label: "Review", icon: "table_rows", panel: reviewPanel }
  ],
  covered: () => !inspector.hidden && Boolean(active()),
  onChange: () => {
    state.active = null;
    paint();
  }
});
hud.append(sheets);
function paint() {
  if (state.active && !active()) state.active = null;
  state.ruleId = rule()?.id ?? null;
  const models = context.federation.models;
  const open2 = clashes().filter((item) => OPEN.includes(item.status));
  modelsSheet.update(models.map((model) => ({ id: model.id, name: model.displayName, count: open2.filter((item) => item.a.model === model.id || item.b.model === model.id).length })));
  setsSheet.update(rules(), { selected: state.ruleId });
  hud.classList.toggle("is-hidden", state.hidden);
  side.hidden = !panels.side && sheets.opened !== "side";
  rail.hidden = panels.side;
  welcome.hidden = models.length > 0 || Boolean(state.busy);
  busyNote.hidden = !state.busy;
  busyNote.textContent = state.busy;
  paintRules();
  paintRun();
  paintReview();
  paintKpis();
  paintInspector();
  sheets.refresh();
}
document.body.append(el("div", { class: "App" }, viewer, overlay, tag, hud, people));
subscribe(context, (data) => data.plugins.clash, paint);
subscribe(context, (data) => data.federation.models, paint);
paint();
requestAnimationFrame(frame);
window.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || isTyping() || event.altKey) return;
  const key = event.key.toLowerCase();
  const command = event.ctrlKey || event.metaKey;
  const current = rule();
  const item = active();
  if (command && key === "z") void (event.shiftKey ? redo(context) : undo(context));
  else if (command && key === "y") void redo(context);
  else if (command) return;
  else if (key === "j") step(1);
  else if (key === "k") step(-1);
  else if (key === "h") {
    state.hidden = !state.hidden;
    paint();
  } else if (current && item && /^[1-5]$/.test(key)) setClashStatus(context, current.id, item.key, CLASH_STATUSES[Number(key) - 1]);
  else return;
  event.preventDefault();
});
window.bonsai = { engine, context, lib, ready: true };
var storage = opfsStorage("coordinate");
var query = new URLSearchParams(location.search);
var sources = query.getAll("src");
if (query.has("example")) await openExample();
else if (sources.length) await open(sources.map((src) => new URL(src, location.href).href));
else if (storage.supported) {
  const saved = await storage.read();
  if (saved) await busy("Opening the last session\u2026", () => loadModel(context, saved));
}
if (storage.supported) autosave(context, storage);
