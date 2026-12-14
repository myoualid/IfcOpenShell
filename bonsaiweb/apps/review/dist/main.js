// apps/review/src/main.ts
import * as lib from "@aeco-dev/bonsaiweb";
import { attachUndo, autosave, clearUndo, createContext, createEngine, liveFile, loadModel, opfsStorage, pickFile, psetValues, readContextData, redo, undo, update } from "@aeco-dev/bonsaiweb";
import { isTyping, watchCompact } from "@aeco-dev/bonsaiweb/gui";

// apps/review/src/project.ts
async function fetchProject(address, base = document.baseURI) {
  const url = new URL(address, base);
  const response = await fetch(url, { cache: "no-cache" });
  if (!response.ok) throw new Error(`${address}: HTTP ${response.status}`);
  const project = await response.json();
  const absolute = (path) => new URL(path, url).href;
  return { ...project, ifc: absolute(project.ifc), ...project.businessPlan ? { businessPlan: absolute(project.businessPlan) } : {} };
}

// apps/review/src/progress.ts
import { download, exportModel, step } from "@aeco-dev/bonsaiweb";

// apps/review/src/plugin.ts
import { definePlugin, pluginData, setPluginData } from "@aeco-dev/bonsaiweb";
var review = /* @__PURE__ */ definePlugin({
  id: "review",
  name: "Review",
  data: { version: 1, initial: { progress: {}, prefs: {}, fx: { code: null, rates: {} }, business: {} } }
});
var reviewData = (context) => pluginData(context, review);
function editReview(context, change) {
  setPluginData(context, review, { ...reviewData(context), ...change });
}

// apps/review/src/progress.ts
var IFC_TYPES = [{ description: "IFC model", accept: { "application/x-step": [".ifc"] } }];
async function progressControl({ context, modelId, write, name, key }) {
  let handle = await handles.get(key);
  const set = (id, value) => {
    const { [id]: _old, ...rest } = reviewData(context).progress;
    editReview(context, { progress: value === null ? rest : { ...rest, [id]: value } });
  };
  return {
    edits: () => Object.entries(reviewData(context).progress),
    set,
    undoAll: () => editReview(context, { progress: {} }),
    target: () => handle?.name ?? null,
    async forget() {
      handle = null;
      await handles.remove(key);
    },
    async save() {
      const picker = window.showSaveFilePicker;
      if (handle && await handle.requestPermission({ mode: "readwrite" }).catch(() => "denied") !== "granted") return null;
      if (!handle && picker) {
        try {
          handle = await picker({ id: "review-ifc", suggestedName: name, types: IFC_TYPES });
          await handles.set(key, handle);
        } catch (error) {
          if (error.name === "AbortError") return null;
          throw error;
        }
      }
      const tasks = await step(context, "Save progress to the IFC", () => {
        const written = write(reviewData(context).progress);
        editReview(context, { progress: {} });
        return written;
      });
      const file = await exportModel(context, modelId, "ifc");
      if (handle) {
        const writable = await handle.createWritable();
        await writable.write(file);
        await writable.close();
      } else download(file, name);
      return { tasks, name: handle?.name ?? `${name} (in your Downloads folder)` };
    }
  };
}
var handles = {
  db: () => new Promise((done, fail) => {
    const open = indexedDB.open("bonsai-review", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("handles");
    open.onsuccess = () => done(open.result);
    open.onerror = () => fail(open.error);
  }),
  async run(mode, work) {
    const db = await handles.db();
    try {
      return await new Promise((done, fail) => {
        const request = work(db.transaction("handles", mode).objectStore("handles"));
        request.onsuccess = () => done(request.result ?? null);
        request.onerror = () => fail(request.error);
      });
    } finally {
      db.close();
    }
  },
  get: (key) => handles.run("readonly", (store) => store.get(key)).catch(() => null),
  set: (key, handle) => handles.run("readwrite", (store) => store.put(handle, key)).catch(() => null),
  remove: (key) => handles.run("readwrite", (store) => store.delete(key)).catch(() => null)
};

// apps/review/src/programme/ifc.ts
var DAY = 864e5;
var parse = (day) => Date.parse(`${day}T00:00:00Z`);
var iso = (time) => new Date(time).toISOString().slice(0, 10);
var round = (value, digits = 2) => Math.round((value ?? 0) * 10 ** digits) / 10 ** digits;
var isEntity = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
var field = (entity, name) => isEntity(entity) && name in entity ? entity.get(name) ?? null : null;
function unwrap(value) {
  if (value == null) return null;
  if (isEntity(value)) {
    const wrapped = value.wrappedValue;
    return wrapped !== void 0 ? wrapped : value;
  }
  return value;
}
function textOf(entity, name) {
  const value = unwrap(field(entity, name));
  return typeof value === "string" ? value : null;
}
var list = (value) => value == null ? [] : Array.isArray(value) ? value : [value];
var entities = (value) => list(value).filter(isEntity);
var idOf = (entity) => isEntity(entity) ? entity.id() : null;
var isA = (entity, ifcClass) => isEntity(entity) && entity.isA(ifcClass);
function dayOf(value) {
  const text2 = unwrap(value);
  return typeof text2 === "string" && /^\d{4}-\d{2}-\d{2}/.test(text2) ? text2.slice(0, 10) : null;
}
function days(value) {
  const m = /^P(?:(\d+(?:\.\d+)?)W)?(?:(\d+(?:\.\d+)?)D)?/.exec(String(unwrap(value) ?? ""));
  return m ? Number(m[1] ?? 0) * 7 + Number(m[2] ?? 0) : null;
}
var uniq = (items) => [...new Set(items.filter((x) => x != null))];
var one = (value) => Array.isArray(value) ? value[0] ?? null : value ?? null;
function propertyValue(value) {
  const v = unwrap(value);
  if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") return v;
  if (typeof v === "bigint") return Number(v);
  if (Array.isArray(v)) return v.map(propertyValue).filter((x) => x != null);
  return null;
}
var QUANTITY_VALUE = ["LengthValue", "AreaValue", "VolumeValue", "CountValue", "WeightValue", "TimeValue"];
function setsOf(entity) {
  const out = {};
  for (const rel of entities(field(entity, "IsDefinedBy"))) {
    if (!rel.isA("IfcRelDefinesByProperties")) continue;
    const set = field(rel, "RelatingPropertyDefinition");
    if (isA(set, "IfcPropertySet")) {
      const values = out[String(field(set, "Name"))] ??= {};
      for (const p of entities(field(set, "HasProperties"))) {
        const name = String(field(p, "Name"));
        if (p.isA("IfcPropertySingleValue")) values[name] = propertyValue(field(p, "NominalValue"));
        else if (p.isA("IfcPropertyEnumeratedValue")) values[name] = list(field(p, "EnumerationValues")).map(unwrap).map(propertyValue).filter((x) => x != null);
        else if (p.isA("IfcPropertyListValue")) values[name] = list(field(p, "ListValues")).map(unwrap).map(propertyValue).filter((x) => x != null);
      }
    } else if (isA(set, "IfcElementQuantity")) {
      const values = out[String(field(set, "Name"))] ??= {};
      for (const q of entities(field(set, "Quantities"))) {
        const key = QUANTITY_VALUE.find((k) => q.isA(`IfcQuantity${k.replace("Value", "")}`));
        if (key) values[String(field(q, "Name"))] = propertyValue(field(q, key));
      }
    }
  }
  return out;
}

// apps/review/src/programme/calendar.ts
function readCalendar(file) {
  const calendar = file.byType("IfcWorkCalendar")[0] ?? null;
  let found = null;
  const off = /* @__PURE__ */ new Set();
  for (const time of entities(field(calendar, "WorkingTimes"))) {
    const pattern = field(time, "RecurrencePattern");
    const wd = list(field(pattern, "WeekdayComponent")).map(Number).filter(Number.isFinite);
    if (wd.length) found = /* @__PURE__ */ new Set([...found ?? [], ...wd]);
  }
  for (const time of entities(field(calendar, "ExceptionTimes"))) {
    const from = dayOf(field(time, "Start"));
    const to = dayOf(field(time, "Finish")) ?? from;
    if (!from || !to) continue;
    for (let t = parse(from); t <= parse(to); t += DAY) off.add(iso(t));
  }
  const weekdays = found ?? /* @__PURE__ */ new Set([1, 2, 3, 4, 5]);
  const isWorkday = (day) => {
    const wd = (new Date(parse(day)).getUTCDay() + 6) % 7 + 1;
    return weekdays.has(wd) && !off.has(day);
  };
  const nextWorkday = (day) => {
    let t = parse(day);
    for (let i = 0; i < 400 && !isWorkday(iso(t)); i++) t += DAY;
    return iso(t);
  };
  const prevWorkday = (day) => {
    let t = parse(day);
    for (let i = 0; i < 400 && !isWorkday(iso(t)); i++) t -= DAY;
    return iso(t);
  };
  const add2 = (day, n) => {
    let t = parse(day);
    let left = Math.abs(n);
    const step2 = n < 0 ? -DAY : DAY;
    for (let guard = 0; left > 0 && guard < 2e4; guard++) {
      t += step2;
      if (isWorkday(iso(t))) left--;
    }
    return iso(t);
  };
  const between = (a, b) => {
    if (!a || !b) return 0;
    const sign = b < a ? -1 : 1;
    const [lo, hi] = b < a ? [b, a] : [a, b];
    let n = 0;
    for (let t = parse(lo) + DAY; t <= parse(hi); t += DAY) if (isWorkday(iso(t))) n++;
    return sign * n;
  };
  const span = (a, b) => {
    let n = 0;
    for (let t = parse(a); t <= parse(b); t += DAY) if (isWorkday(iso(t))) n++;
    return n;
  };
  const name = field(calendar, "Name");
  return { name: typeof name === "string" ? name : "Monday to Friday", isWorkday, nextWorkday, prevWorkday, add: add2, between, span, holidays: [...off].sort() };
}

// apps/review/src/programme/programme.ts
function propNumber(sets, pattern) {
  for (const values of Object.values(sets)) {
    for (const [name, value] of Object.entries(values)) {
      if (pattern.test(name) && Number.isFinite(Number(value)) && value !== "" && value !== null) return Number(value);
    }
  }
  return null;
}
function propText(sets, pattern) {
  for (const values of Object.values(sets)) {
    for (const [name, value] of Object.entries(values)) {
      const v = Array.isArray(value) ? value[0] : value;
      if (pattern.test(name) && v != null && v !== "") return String(v);
    }
  }
  return null;
}
function relations(file) {
  const push = (map, key, value) => {
    if (key == null) return;
    const items = map.get(key);
    if (items) items.push(value);
    else map.set(key, [value]);
  };
  const controls = /* @__PURE__ */ new Map();
  for (const rel of file.byType("IfcRelAssignsToControl")) {
    const control = field(rel, "RelatingControl");
    for (const object of entities(field(rel, "RelatedObjects"))) push(controls, idOf(control), object);
  }
  const children = /* @__PURE__ */ new Map();
  const parent = /* @__PURE__ */ new Map();
  for (const rel of file.byType("IfcRelNests")) {
    const whole = field(rel, "RelatingObject");
    for (const part of entities(field(rel, "RelatedObjects"))) {
      push(children, idOf(whole), part);
      if (isEntity(whole)) parent.set(idOf(part), whole);
    }
  }
  const operatesOn = /* @__PURE__ */ new Map();
  for (const rel of file.byType("IfcRelAssignsToProcess")) {
    const process = field(rel, "RelatingProcess");
    for (const object of entities(field(rel, "RelatedObjects"))) push(operatesOn, idOf(process), object);
  }
  const outputs = /* @__PURE__ */ new Map();
  for (const rel of file.byType("IfcRelAssignsToProduct")) {
    const product = field(rel, "RelatingProduct");
    if (!isEntity(product)) continue;
    for (const object of entities(field(rel, "RelatedObjects"))) if (object.isA("IfcTask")) push(outputs, idOf(object), product);
  }
  const actorOf = /* @__PURE__ */ new Map();
  for (const rel of file.byType("IfcRelAssignsToActor")) {
    const actor = field(rel, "RelatingActor");
    const who = field(field(actor, "TheActor"), "Name") ?? field(actor, "Name");
    const name = unwrap(who);
    for (const object of entities(field(rel, "RelatedObjects"))) actorOf.set(idOf(object), typeof name === "string" || typeof name === "number" || typeof name === "boolean" ? name : null);
  }
  const sequence = [];
  for (const rel of file.byType("IfcRelSequence")) {
    const type = unwrap(field(rel, "SequenceType"));
    sequence.push({
      from: idOf(field(rel, "RelatingProcess")),
      to: idOf(field(rel, "RelatedProcess")),
      type: typeof type === "string" ? type : "FINISH_START",
      lag: days(field(field(rel, "TimeLag"), "LagValue")) ?? 0
    });
  }
  const declares = /* @__PURE__ */ new Map();
  for (const rel of file.byType("IfcRelDefinesByObject")) {
    const original = field(rel, "RelatingObject");
    for (const copy of entities(field(rel, "RelatedObjects"))) declares.set(idOf(original), copy);
  }
  return { controls, parent, children, operatesOn, outputs, actorOf, sequence, declares };
}
var upper = (value) => String(value ?? "").toUpperCase();
function pickLive(file) {
  const all = file.byType("IfcWorkSchedule");
  const type = (s) => unwrap(field(s, "PredefinedType"));
  const purpose = (s) => upper(unwrap(field(s, "Purpose")));
  return all.find((s) => purpose(s) === "CONSTRUCTION" && type(s) !== "BASELINE") ?? all.find((s) => type(s) === "PLANNED" && !/installation|logistics/i.test(textOf(s, "Name") ?? "")) ?? all.find((s) => type(s) !== "BASELINE") ?? null;
}
function pickBudget(file) {
  const all = file.byType("IfcCostSchedule");
  const type = (s) => unwrap(field(s, "PredefinedType"));
  const superseded = (s) => /superseded/i.test(textOf(s, "Status") ?? "");
  const objectType = (s) => upper(unwrap(field(s, "ObjectType")));
  const usable = all.filter((s) => !superseded(s));
  const budget = usable.find((s) => type(s) === "BUDGET") ?? usable.find((s) => type(s) === "COSTPLAN") ?? usable.find((s) => type(s) === "ESTIMATE") ?? all.find((s) => type(s) === "BUDGET") ?? usable.find((s) => !["COMMITMENT", "ACTUAL", "CASHFLOW"].includes(objectType(s))) ?? null;
  return {
    budget,
    commitment: all.find((s) => objectType(s) === "COMMITMENT") ?? null,
    actual: all.find((s) => objectType(s) === "ACTUAL") ?? null
  };
}
var QUANTITY_KEYS = ["LengthValue", "AreaValue", "VolumeValue", "CountValue", "WeightValue", "TimeValue"];
function itemTotal(item) {
  const values = entities(field(item, "CostValues"));
  if (!values.length) return null;
  let sum = 0;
  for (const v of values) {
    const applied = unwrap(field(v, "AppliedValue"));
    const n = isEntity(applied) ? Number(unwrap(field(applied, "AppliedValue"))) : Number(applied);
    if (Number.isFinite(n)) sum += n;
  }
  const quantities = entities(field(item, "CostQuantities"));
  if (quantities.length) {
    let q = 0;
    for (const quantity of quantities) {
      for (const key of QUANTITY_KEYS) {
        const raw = unwrap(field(quantity, key));
        const n = raw == null ? NaN : Number(raw);
        if (Number.isFinite(n)) {
          q += n;
          break;
        }
      }
    }
    if (q > 0) sum *= q;
  }
  return sum;
}
function currencyOf(file) {
  const value = unwrap(field(file.byType("IfcMonetaryUnit")[0], "Currency"));
  return typeof value === "string" ? value : "GBP";
}
var COST_FIELDS = ["budget", "committed", "actual", "forecast", "variance", "headroom"];
var TO_DATE = /^(ActualCost|ValueToDate|CostToDate|Spent)/i;
var ORDER_TYPE = { WORKORDER: "WORK_ORDER", CHANGEORDER: "VARIATION", PURCHASEORDER: "PURCHASE_ORDER", MAINTENANCEWORKORDER: "WORK_ORDER", MOVEORDER: "WORK_ORDER" };
function readIfcProgramme(file) {
  const rel = relations(file);
  const calendar = readCalendar(file);
  const currency2 = currencyOf(file);
  const project = file.byType("IfcProject")[0];
  const projectName = textOf(project, "LongName") || textOf(project, "Name") || "Project";
  const schedule = pickLive(file);
  const roots = schedule ? (rel.controls.get(idOf(schedule)) ?? []).filter((o) => o.isA("IfcTask")) : [];
  const kids = (task) => (rel.children.get(idOf(task)) ?? []).filter((o) => o.isA("IfcTask"));
  const blocks = roots.length === 1 && kids(roots[0]).length ? kids(roots[0]) : roots;
  const usedIds = /* @__PURE__ */ new Set();
  const taskId = /* @__PURE__ */ new Map();
  const keyFor = (entity) => {
    const known2 = taskId.get(idOf(entity));
    if (known2 !== void 0) return known2;
    let id = textOf(entity, "Identification") || textOf(entity, "GlobalId") || `T${idOf(entity)}`;
    if (usedIds.has(id)) id = `${id}#${idOf(entity)}`;
    usedIds.add(id);
    taskId.set(idOf(entity), id);
    return id;
  };
  const timeOf = (entity) => {
    const time = field(entity, "TaskTime");
    return {
      start: dayOf(field(time, "ScheduleStart")) ?? dayOf(field(time, "EarlyStart")),
      finish: dayOf(field(time, "ScheduleFinish")) ?? dayOf(field(time, "EarlyFinish")),
      actualStart: dayOf(field(time, "ActualStart")),
      actualFinish: dayOf(field(time, "ActualFinish")),
      completion: Number(unwrap(field(time, "Completion"))),
      critical: unwrap(field(time, "IsCritical")) === true,
      float: days(field(time, "TotalFloat")),
      status: dayOf(field(time, "StatusTime")),
      // MEASURED: the progress was entered by a person, not computed from the dates.
      measured: String(unwrap(field(time, "DataOrigin")) ?? "") === "MEASURED"
    };
  };
  const leaves = [];
  const walk = (entity, block, phaseOf2) => {
    const children = kids(entity);
    if (!children.length) {
      leaves.push({ entity, block, phaseOf: phaseOf2 });
      return;
    }
    for (const child of children) walk(child, block, entity === block ? null : phaseOf2 ?? entity);
  };
  for (const block of blocks) walk(block, block, null);
  const { budget: budgetSchedule, commitment: commitmentSchedule, actual: actualSchedule } = pickBudget(file);
  const nodes = /* @__PURE__ */ new Map();
  const codeOfItem = /* @__PURE__ */ new Map();
  let rootCode2 = null;
  if (budgetSchedule) {
    const tops = (rel.controls.get(idOf(budgetSchedule)) ?? []).filter((o) => o.isA("IfcCostItem"));
    const ident = (item) => String(textOf(item, "Identification") || `I${idOf(item)}`);
    const costKids = (item) => (rel.children.get(idOf(item)) ?? []).filter((o) => o.isA("IfcCostItem"));
    const addNode = (item, parentCode, index) => {
      let code = ident(item);
      if (parentCode && !code.startsWith(`${parentCode}.`)) code = `${parentCode}.${code.replaceAll(".", "-") || index}`;
      while (nodes.has(code)) code = `${code}-${idOf(item)}`;
      nodes.set(code, { code, item, sets: setsOf(item), name: textOf(item, "Name") ?? code, parent: parentCode, children: [] });
      codeOfItem.set(idOf(item), code);
      nodes.get(parentCode)?.children.push(code);
      costKids(item).forEach((child, i) => addNode(child, code, i + 1));
    };
    const top = tops[0];
    if (tops.length === 1 && top) {
      const code = ident(top).replaceAll(".", "-");
      rootCode2 = code;
      nodes.set(code, { code, item: top, sets: setsOf(top), name: textOf(top, "Name") ?? code, parent: null, children: [] });
      codeOfItem.set(idOf(top), code);
      costKids(top).forEach((child, i) => addNode(child, code, i + 1));
    } else if (tops.length) {
      const code = String(textOf(budgetSchedule, "Identification") || "WBS").replaceAll(".", "-");
      rootCode2 = code;
      nodes.set(code, { code, item: null, sets: {}, name: textOf(budgetSchedule, "Name") ?? "Cost plan", parent: null, children: [] });
      tops.forEach((item, i) => addNode(item, code, i + 1));
    }
  }
  const nodeOf = (code) => nodes.get(code);
  const depth = (code) => code.split(".").length;
  const linesOfEntity = /* @__PURE__ */ new Map();
  const assetOfLine = /* @__PURE__ */ new Map();
  for (const [code, node] of nodes) {
    if (!node.item) continue;
    for (const object of rel.controls.get(idOf(node.item)) ?? []) {
      if (object.isA("IfcTask")) {
        const codes = linesOfEntity.get(idOf(object));
        if (codes) codes.push(code);
        else linesOfEntity.set(idOf(object), [code]);
      } else if (object.isA("IfcConstructionEquipmentResource")) {
        assetOfLine.set(code, textOf(object, "Identification") || textOf(object, "Name"));
      }
    }
  }
  const wbsOfEntity = /* @__PURE__ */ new Map();
  const budgetLinesOf = /* @__PURE__ */ new Map();
  for (const [id, codes] of linesOfEntity) {
    const leafLines = uniq(codes).filter((c) => !nodeOf(c).children.length);
    if (leafLines.length > 1) {
      let common = leafLines[0].split(".");
      for (const c of leafLines) {
        const parts = c.split(".");
        let n = 0;
        while (n < common.length && n < parts.length && common[n] === parts[n]) n++;
        common = common.slice(0, n);
      }
      let code = common.join(".");
      while (code && !nodes.has(code)) code = code.includes(".") ? code.slice(0, code.lastIndexOf(".")) : "";
      wbsOfEntity.set(id, code || rootCode2);
      budgetLinesOf.set(id, leafLines);
    } else {
      const deepest = codes.reduce((a, c) => depth(c) > depth(a) ? c : a, codes[0]);
      wbsOfEntity.set(id, deepest);
      budgetLinesOf.set(id, [deepest]);
    }
  }
  const resourceKey = (r) => String(textOf(r, "Identification") || textOf(r, "Name") || `R${idOf(r)}`);
  const crewName = (r) => String(textOf(r, "Name") ?? resourceKey(r)).replace(/\s+(gang|operatives|crew)$/i, "");
  const materialInfo = /* @__PURE__ */ new Map();
  for (const r of file.byType("IfcConstructionMaterialResource")) {
    const base = field(r, "BaseQuantity");
    const q = Array.isArray(base) ? base[0] ?? base : base;
    let total = null;
    let unit = "";
    for (const [key, u] of [["VolumeValue", "m3"], ["AreaValue", "m2"], ["LengthValue", "m"], ["WeightValue", "kg"], ["CountValue", "nr"]]) {
      const n = Number(unwrap(field(q, key)));
      if (Number.isFinite(n)) {
        total = n;
        unit = u;
        break;
      }
    }
    materialInfo.set(resourceKey(r), { name: textOf(r, "Name") ?? resourceKey(r), unit, total });
  }
  const equipmentInfo = /* @__PURE__ */ new Map();
  for (const r of file.byType("IfcConstructionEquipmentResource")) {
    const predefined = unwrap(field(r, "PredefinedType"));
    equipmentInfo.set(resourceKey(r), { name: textOf(r, "Name") ?? resourceKey(r), cls: textOf(r, "ObjectType") || (typeof predefined === "string" ? predefined : "") || "Equipment" });
  }
  const tasks = [];
  const done0 = /* @__PURE__ */ new Map();
  for (const { entity, block, phaseOf: phaseOf2 } of leaves) {
    const time = timeOf(entity);
    if (!time.start && !time.finish) continue;
    const start2 = time.start ?? time.finish;
    let finish3 = time.finish ?? start2;
    if (finish3 < start2) finish3 = start2;
    const id = keyFor(entity);
    const copy = rel.declares.get(idOf(entity));
    const base = copy ? timeOf(copy) : null;
    const sets = setsOf(entity);
    const wp = sets.LOG_WorkPackage ?? Object.entries(sets).find(([setName]) => /_WorkPackage$/.test(setName))?.[1] ?? {};
    const milestone = unwrap(field(entity, "IsMilestone")) === true;
    const assigned = rel.operatesOn.get(idOf(entity)) ?? [];
    const crews = assigned.filter((r) => r.isA("IfcCrewResource") || r.isA("IfcLaborResource") || r.isA("IfcSubContractResource"));
    const equipment = assigned.filter((r) => r.isA("IfcConstructionEquipmentResource")).map(resourceKey);
    const materials = assigned.filter((r) => r.isA("IfcConstructionMaterialResource")).map(resourceKey);
    const name = textOf(entity, "Name") ?? id;
    const blockName = textOf(block, "Name") ?? "";
    const tail = name.includes(" - ") ? name.slice(name.indexOf(" - ") + 3) : null;
    const crew = crews[0];
    const trade = crew ? crewName(crew) : textOf(entity, "ObjectType") || tail || String(unwrap(field(entity, "PredefinedType")) ?? "Works").replaceAll("_", " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());
    const completion = Number.isFinite(time.completion) ? time.completion > 1 ? time.completion / 100 : time.completion : null;
    const measured = time.measured && completion != null;
    const task = {
      id,
      entity,
      name,
      trade,
      block: textOf(block, "Identification") || blockName || "Works",
      blockName,
      phase: phaseOf2 ? textOf(phaseOf2, "Name") ?? null : blockName,
      workPackage: wp.WorkPackage ?? tail ?? null,
      storey: wp.Storey ?? null,
      quantity: wp.Quantity ?? null,
      unit: wp.Unit ?? null,
      gangs: wp.Gangs ?? null,
      gang: wp.GangSize ?? null,
      start: start2,
      finish: finish3,
      baselineStart: base?.start ?? start2,
      baselineFinish: base?.finish ?? finish3,
      actualStart: time.actualStart,
      actualFinish: time.actualFinish,
      recordedCompletion: completion,
      statusDate: time.status,
      critical: time.critical,
      float: time.float,
      duration: milestone ? 0 : Math.max(1, calendar.span(start2, finish3)),
      milestone,
      package: wp.Package ?? null,
      packageName: wp.PackageName ?? null,
      budgetLines: budgetLinesOf.get(idOf(entity)) ?? null,
      activityName: wp.ActivityName ?? null,
      wbs: wbsOfEntity.get(idOf(entity)) ?? null,
      equipment,
      materials,
      products: (rel.outputs.get(idOf(entity)) ?? []).map((p) => textOf(p, "GlobalId")).filter((g) => Boolean(g)),
      budgetHint: Number(wp.BudgetCost) || null,
      // Recorded complete by its status date: done before that day (work done
      // before the status date is often filed as a task on the status date).
      done: measured ? completion >= 0.999 : completion != null && completion >= 0.999 && (!time.status || finish3 <= time.status),
      // Progress entered by a person (0 to 1): it replaces the progress computed from the dates.
      measured,
      progress: measured ? completion : null,
      cost: null,
      budget: 0,
      before: [],
      after: []
    };
    tasks.push(task);
    done0.set(task, task.done);
  }
  tasks.sort((a, b) => a.start < b.start ? -1 : a.start > b.start ? 1 : a.finish < b.finish ? -1 : a.finish > b.finish ? 1 : 0);
  const taskByEntity = new Map(tasks.map((t) => [idOf(t.entity), t]));
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const links = [];
  for (const l of rel.sequence) {
    const from = taskByEntity.get(l.from);
    const to = taskByEntity.get(l.to);
    if (from && to) links.push({ ...l, from: from.id, to: to.id });
  }
  for (const l of links) {
    taskById.get(l.to).before.push(l.from);
    taskById.get(l.from).after.push(l.to);
  }
  const first = tasks[0];
  const start = first ? tasks.reduce((m, t) => t.start < m ? t.start : m, first.start) : null;
  const finish2 = first ? tasks.reduce((m, t) => t.finish > m ? t.finish : m, first.finish) : null;
  const baselineFinish = first ? tasks.reduce((m, t) => t.baselineFinish > m ? t.baselineFinish : m, first.baselineFinish) : null;
  const commitmentHeads = new Set(commitmentSchedule ? (rel.controls.get(idOf(commitmentSchedule)) ?? []).map(idOf) : []);
  const leafCodes = (code) => {
    const out = [];
    const visit = (c) => {
      const n = nodes.get(c);
      if (!n) return;
      if (n.children.length) n.children.forEach(visit);
      else out.push(c);
    };
    visit(code);
    return out;
  };
  const orders = [];
  for (const order of file.byType("IfcProjectOrder")) {
    const sets = setsOf(order);
    const commitment = sets.LOG_Commitment ?? {};
    const predefined = unwrap(field(order, "PredefinedType"));
    const objectType = textOf(order, "ObjectType");
    const type = one(commitment.OrderType) ?? (predefined === "PURCHASEORDER" && (objectType === "SUBCONTRACT" || objectType === "HIRE_ORDER") ? objectType : null) ?? (typeof predefined === "string" ? ORDER_TYPE[predefined] : void 0) ?? (objectType || "WORK_ORDER");
    const controlled = rel.controls.get(idOf(order)) ?? [];
    const lineItems = controlled.filter((o) => o.isA("IfcCostItem"));
    const orderTasks = controlled.filter((o) => o.isA("IfcTask")).map((o) => taskByEntity.get(idOf(o))).filter((t) => Boolean(t));
    let lines = [];
    const head = lineItems.find((o) => commitmentHeads.has(idOf(o)));
    if (head) {
      for (const line of rel.children.get(idOf(head)) ?? []) {
        const wbs = String(unwrap(field(line, "Identification")) ?? "");
        lines.push({ wbs: nodes.has(wbs) ? wbs : null, amount: round(itemTotal(line) ?? 0), task: null });
      }
    }
    const value = Number(commitment.OrderValue) || propNumber(sets, /^OrderValue/i) || (lines.length ? lines.reduce((s, l) => s + l.amount, 0) : 0);
    const codes = uniq(lineItems.map((o) => codeOfItem.get(idOf(o))).flatMap((c) => c ? leafCodes(c) : []));
    if (!lines.length && codes.length) {
      const text2 = String(unwrap(field(order, "LongDescription")) ?? unwrap(field(order, "Description")) ?? "");
      const stated = codes.map((wbs) => {
        const code = wbs.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const m = new RegExp(`(?:^|[;\\n])\\s*${code}\\b[^;:\\n]*:\\s*[A-Z]{3}\\s*([\\d,]+(?:\\.\\d+)?)`).exec(text2);
        return m ? { wbs, amount: round(Number(m[1].replaceAll(",", ""))), task: null } : null;
      });
      if (stated.some(Boolean)) lines = stated.filter((l) => Boolean(l));
    }
    if (!lines.length) {
      const weights = codes.map((c) => Math.max(0, itemTotal(nodeOf(c).item) ?? propNumber(nodeOf(c).sets, /budget/i) ?? 0));
      const sum = weights.reduce((s, w) => s + w, 0);
      lines = codes.map((wbs, i) => ({ wbs, amount: round(value * (sum ? weights[i] / sum : 1 / codes.length)), task: null }));
    }
    for (const line of lines) line.task = orderTasks.find((t) => t.wbs === line.wbs)?.id ?? null;
    for (const t of orderTasks) if (!lines.some((l) => l.task === t.id)) lines.push({ wbs: t.wbs, task: t.id, amount: 0 });
    const parentOrder = rel.parent.get(idOf(order));
    const status2 = unwrap(field(order, "Status"));
    orders.push({
      id: String(textOf(order, "Identification") || textOf(order, "GlobalId")),
      type,
      supplier: rel.actorOf.get(idOf(order)) ?? commitment.Supplier ?? propText(sets, /^(Supplier|Contractor|Vendor)$/i) ?? "\u2014",
      title: textOf(order, "Name") ?? "",
      value: round(value),
      status: typeof status2 === "string" ? status2 : null,
      date: commitment.DateRaised ?? propText(sets, /^(DateRaised|OrderDate|StartDate|IssueDate)$/i) ?? null,
      varies: parentOrder && parentOrder.isA("IfcProjectOrder") ? String(unwrap(field(parentOrder, "Identification")) ?? "") : null,
      trade: propText(sets, /^Trade$/i),
      asset: null,
      costCode: one(commitment.CostCode) ?? null,
      lines: lines.filter((l) => l.wbs || l.task),
      source: null
    });
  }
  const committedOn = /* @__PURE__ */ new Map();
  for (const o of orders) for (const l of o.lines) if (l.wbs) committedOn.set(l.wbs, (committedOn.get(l.wbs) ?? 0) + l.amount);
  const actualOn = /* @__PURE__ */ new Map();
  if (actualSchedule) {
    for (const item of rel.controls.get(idOf(actualSchedule)) ?? []) {
      const code = String(unwrap(field(item, "Identification")) ?? "");
      if (nodes.has(code)) actualOn.set(code, (actualOn.get(code) ?? 0) + (itemTotal(item) ?? 0));
    }
  }
  const contingencyCode = [...nodes.values()].find((n) => !n.children.length && (/contingency/i.test(n.name) || /CONTINGENCY/i.test(String(one(n.sets.LOG_CostControl?.LineType) ?? ""))))?.code ?? null;
  const statusWith = (progressDelta) => {
    const cache = /* @__PURE__ */ new Map();
    const status2 = (code) => {
      const cached = cache.get(code);
      if (cached) return cached;
      const node = nodes.get(code);
      if (!node) return null;
      let row;
      const cc = node.sets.LOG_CostControl ?? {};
      if (node.children.length) {
        const below = node.children.map((c) => status2(c));
        const sum = (key) => round(below.reduce((s, k) => s + (k[key] ?? 0), 0));
        row = {
          code,
          name: node.name,
          task: null,
          asset: null,
          original: sum("original"),
          changes: sum("changes"),
          budget: sum("budget"),
          committed: sum("committed"),
          actual: sum("actual"),
          forecast: sum("forecast"),
          variance: sum("variance"),
          headroom: sum("headroom"),
          over: below.filter((k) => k.over).length
        };
        const toDate = row.actual ? null : Number(cc.ActualCost) || propNumber(node.sets, /^(ActualCost|ValueToDate|CostToDate|Spent)/i);
        if (toDate) {
          row.actual = round(toDate);
          row.headroom = round(row.budget - Math.max(row.committed, row.actual));
        }
      } else {
        const budget = round(Number(cc.CurrentBudget) || itemTotal(node.item) || propNumber(node.sets, /^(Current)?Budget/i) || 0);
        const original = round(Number(cc.OriginalBudget) || budget);
        const committed = round(Number(cc.Committed) || committedOn.get(code) || 0);
        const actual = Math.max(0, round((Number(cc.ActualCost) || actualOn.get(code) || propNumber(node.sets, /^(ActualCost|ValueToDate|CostToDate|Spent)/i) || 0) + (progressDelta.get(code) ?? 0)));
        const toComplete = propNumber(node.sets, /^CostToComplete/i);
        const forecast = round(Number(cc.ForecastFinalCost) || (toComplete != null ? actual + toComplete : Math.max(budget, committed, actual)));
        const linked = (rel.controls.get(idOf(node.item)) ?? []).filter((o) => o.isA("IfcTask")).map((o) => taskByEntity.get(idOf(o))).filter((t) => Boolean(t) && t.wbs === code);
        row = {
          code,
          name: node.name,
          task: linked.length === 1 ? linked[0].id : null,
          asset: assetOfLine.get(code) ?? null,
          original,
          changes: round(budget - original),
          budget,
          committed,
          actual,
          forecast,
          variance: round(budget - forecast),
          headroom: round(budget - Math.max(committed, actual)),
          over: forecast > budget + 0.5
        };
      }
      const full = { ...row, parent: node.parent, children: node.children, lineType: one(node.sets.LOG_CostControl?.LineType) ?? (code === contingencyCode ? "CONTINGENCY" : null) };
      cache.set(code, full);
      return full;
    };
    return status2;
  };
  const linesOf = (t) => budgetLinesOf.get(idOf(t.entity)) ?? [];
  const tasksOfLine = /* @__PURE__ */ new Map();
  for (const t of tasks) {
    for (const code of linesOf(t)) {
      const mates = tasksOfLine.get(code);
      if (mates) mates.push(t);
      else tasksOfLine.set(code, [t]);
    }
  }
  const shareOf = (t, code) => ((mates) => mates.length > 1 ? t.duration / mates.reduce((n, m) => n + m.duration, 0) : 1)(tasksOfLine.get(code));
  const priceTasks = (status2) => {
    const costs = /* @__PURE__ */ new Map();
    for (const t of tasks) {
      const codes = linesOf(t);
      if (codes.length) {
        const sum = { budget: 0, committed: 0, actual: 0, forecast: 0, variance: 0, headroom: 0 };
        for (const code of codes) {
          const s = status2(code);
          const share = shareOf(t, code);
          for (const k of COST_FIELDS) sum[k] += (s[k] ?? 0) * share;
        }
        costs.set(t.id, { budget: round(sum.budget), committed: round(sum.committed), actual: round(sum.actual), forecast: round(sum.forecast), variance: round(sum.variance), headroom: round(sum.headroom) });
      } else {
        costs.set(t.id, null);
      }
    }
    return costs;
  };
  const rootNode = rootCode2 ? nodes.get(rootCode2) : void 0;
  const statusDate = tasks.map((t) => t.statusDate).filter((d) => Boolean(d)).sort().pop() ?? (rootNode?.item ? propText(rootNode.sets, /^StatusDate$/i) : null);
  const monday = (day) => iso(parse(day) - (new Date(parse(day)).getUTCDay() + 6) % 7 * DAY);
  const weeks = [];
  if (start && finish2) for (let t = parse(monday(start)); t <= parse(finish2); t += 7 * DAY) weeks.push(iso(t));
  const weekOf = (day) => Math.floor((parse(day) - parse(weeks[0])) / (7 * DAY));
  const spreadCache = /* @__PURE__ */ new Map();
  const spread = (task) => {
    const cached = spreadCache.get(task.id);
    if (cached) return cached;
    const out = {};
    let n = 0;
    for (let t = parse(task.start); t <= parse(task.finish); t += DAY) {
      const d = iso(t);
      if (!calendar.isWorkday(d)) continue;
      out[weekOf(d)] = (out[weekOf(d)] ?? 0) + 1;
      n++;
    }
    const value = { weeks: out, days: Math.max(1, n) };
    spreadCache.set(task.id, value);
    return value;
  };
  const load = (mine, weight) => {
    const out = new Array(weeks.length).fill(0);
    for (const t of mine) {
      const { weeks: w, days: n } = spread(t);
      const per = weight(t, n);
      for (const [i, d] of Object.entries(w)) {
        const at2 = Number(i);
        const v = out[at2];
        if (v != null) out[at2] = v + per * d;
      }
    }
    return out.map((v) => round(v, 2));
  };
  const byDates = (t, day) => {
    if (done0.get(t) && day >= t.finish) return 1;
    if (day <= t.start) return 0;
    if (day > t.finish) return 1;
    return Math.min(1, calendar.between(calendar.add(t.start, -1), calendar.add(day, -1)) / Math.max(1, calendar.span(t.start, t.finish)));
  };
  const plannedAt = (t, day, progress) => {
    if (progress != null) return !statusDate || day >= statusDate ? progress : Math.min(progress, byDates(t, day));
    return byDates(t, day);
  };
  const materialUsers = /* @__PURE__ */ new Map();
  for (const t of tasks) {
    for (const m of t.materials) {
      const users = materialUsers.get(m);
      if (users) users.push(t);
      else materialUsers.set(m, [t]);
    }
  }
  const materialShare = (key, t) => {
    const total = materialInfo.get(key)?.total ?? null;
    const users = materialUsers.get(key) ?? [];
    if (total == null || !users.length) return 0;
    return total * t.duration / users.reduce((n, u) => n + u.duration, 0);
  };
  const baseProgress = (t) => t.measured ? t.recordedCompletion ?? 0 : statusDate ? byDates(t, statusDate) : 0;
  const editOf = (t, progress) => {
    const value = Object.hasOwn(progress, t.id) ? progress[t.id] : void 0;
    const given = value == null || !Number.isFinite(Number(value)) ? null : Math.min(1, Math.max(0, Number(value)));
    const edited = given != null && Math.abs(given - baseProgress(t)) > 5e-4;
    const p = edited ? given : t.measured ? t.recordedCompletion : null;
    return { edited, progress: p, done: p != null ? p >= 0.999 : done0.get(t) ?? false };
  };
  const fileState = (t) => ({ edited: false, progress: t.progress, done: done0.get(t) ?? false });
  const stateOf = (progress) => {
    const edits = /* @__PURE__ */ new Map();
    for (const id of Object.keys(progress)) {
      const t = taskById.get(id);
      if (t) edits.set(t, editOf(t, progress));
    }
    const plain = statusWith(/* @__PURE__ */ new Map());
    const delta = /* @__PURE__ */ new Map();
    for (const t of tasks) {
      const edit = edits.get(t);
      if (!edit?.edited) continue;
      const change = (edit.progress ?? 0) - baseProgress(t);
      for (const code of linesOf(t)) delta.set(code, (delta.get(code) ?? 0) + plain(code).budget * shareOf(t, code) * change);
    }
    const status2 = delta.size ? statusWith(delta) : plain;
    return {
      task: (t) => edits.get(t) ?? fileState(t),
      status: status2,
      costs: priceTasks(status2),
      total: rootCode2 ? status2(rootCode2) : null
    };
  };
  const NONE = Object.freeze({});
  let states = /* @__PURE__ */ new WeakMap();
  const state = (progress) => {
    const known2 = states.get(progress);
    if (known2) return known2;
    const value = stateOf(progress);
    states.set(progress, value);
    return value;
  };
  const priceFromFile = () => {
    const costs = state(NONE).costs;
    for (const t of tasks) {
      t.cost = costs.get(t.id) ?? null;
      t.budget = t.cost ? t.cost.budget : round(t.budgetHint ?? 0);
    }
  };
  priceFromFile();
  function writeProgress(progress) {
    const now = state(progress);
    const writeNumber = (element, setName, key, value) => {
      for (const r of entities(field(element, "IsDefinedBy"))) {
        const set = r.isA("IfcRelDefinesByProperties") ? field(r, "RelatingPropertyDefinition") : null;
        if (!isA(set, "IfcPropertySet") || field(set, "Name") !== setName) continue;
        for (const property of entities(field(set, "HasProperties"))) {
          if (field(property, "Name") !== key || !property.isA("IfcPropertySingleValue")) continue;
          property.set("NominalValue", file.create("IfcReal", [value]));
          return true;
        }
      }
      return false;
    };
    const edited = tasks.filter((t) => now.task(t).edited);
    const lines = /* @__PURE__ */ new Map();
    for (const node of nodes.values()) {
      const row = now.status(node.code);
      const found = Object.entries(node.sets).flatMap(([set, values]) => Object.keys(values).filter((k) => TO_DATE.test(k) && typeof values[k] === "number").map((k) => [set, k]));
      for (const [set, key] of found) if (Math.abs(node.sets[set][key] - row.actual) > 5e-3) lines.set(`${node.code}|${set}|${key}`, { node, set, key, value: row.actual });
    }
    for (const t of edited) {
      const time = field(t.entity, "TaskTime");
      if (!isEntity(time)) continue;
      const p = now.task(t).progress ?? 0;
      const completion = round(p, 4);
      time.set("Completion", completion);
      time.set("DataOrigin", "MEASURED");
      time.set("ActualStart", p > 0 ? `${t.start}T07:00:00` : null);
      time.set("ActualFinish", p >= 0.999 ? `${t.finish}T17:00:00` : null);
      if (field(t.entity, "Status") != null) t.entity.set("Status", p >= 0.999 ? "COMPLETED" : p > 0 ? "STARTED" : "NOT STARTED");
      t.measured = true;
      t.recordedCompletion = completion;
      t.progress = completion;
      t.done = completion >= 0.999;
      t.actualStart = p > 0 ? t.start : null;
      t.actualFinish = p >= 0.999 ? t.finish : null;
      done0.set(t, t.done);
    }
    for (const { node, set, key, value } of lines.values()) {
      if (node.item && writeNumber(node.item, set, key, value)) node.sets[set][key] = value;
    }
    states = /* @__PURE__ */ new WeakMap();
    priceFromFile();
    return edited.length;
  }
  function review2(today, progress = NONE) {
    const now = state(progress);
    const running = (t, done) => Boolean(today) && t.start <= today && today <= t.finish && !(done && today >= t.finish);
    const rows = tasks.map((t) => {
      const { edited, progress: p, done } = now.task(t);
      return {
        key: `task:${t.id}`,
        id: t.id,
        name: t.name,
        block: t.block,
        blockName: t.blockName,
        phase: t.phase,
        workPackage: t.workPackage,
        storey: t.storey,
        trade: t.trade,
        gangs: t.gangs,
        gangSize: t.gang,
        quantity: t.quantity,
        unit: t.unit,
        duration: t.duration,
        start: t.start,
        finish: t.finish,
        baselineStart: t.baselineStart,
        baselineFinish: t.baselineFinish,
        completion: today ? round(plannedAt(t, today, p), 2) : 0,
        actualStart: today && (today > t.start || done && today >= t.finish) ? t.start : null,
        actualFinish: today && (today > t.finish || done && today >= t.finish) ? t.finish : null,
        critical: t.critical,
        float: t.float,
        slip: calendar.between(t.baselineFinish, t.finish),
        running: running(t, done) && !t.milestone,
        milestone: t.milestone,
        package: t.package,
        packageName: t.packageName,
        budgetLines: t.budgetLines,
        activityName: t.activityName,
        edited,
        measured: t.measured,
        planned: today ? round(byDates(t, today), 2) : 0,
        savedProgress: round(baseProgress(t), 2),
        wbs: t.wbs,
        cost: now.costs.get(t.id) ?? null,
        equipment: t.equipment,
        materials: t.materials.map((m) => ({ material: m, quantity: round(materialShare(m, t), 1), by: t.start })),
        before: t.before,
        after: t.after
      };
    });
    const lineCost = (mine) => {
      const sum = { budget: 0, committed: 0, actual: 0 };
      for (const t of mine) for (const k of ["budget", "committed", "actual"]) sum[k] += t.cost?.[k] ?? 0;
      return { budget: round(sum.budget), committed: round(sum.committed), actual: round(sum.actual) };
    };
    const ordersOf = (ids) => {
      const set = new Set(ids);
      return orders.filter((o) => o.lines.some((l) => set.has(l.task)));
    };
    const gangsOf = (t) => Number(t.gangs ?? 1);
    const crews = uniq(rows.map((t) => t.trade)).map((trade) => {
      const mine = rows.filter((t) => t.trade === trade);
      const own = ordersOf(mine.map((t) => t.id));
      const suppliers = uniq(own.map((o) => o.supplier));
      const sc = own.find((o) => o.type === "SUBCONTRACT") ?? (own.length === 1 ? own[0] : null);
      return {
        key: `crew:${trade}`,
        id: trade,
        name: trade,
        supplier: sc?.supplier ?? (suppliers.length === 1 ? suppliers[0] : suppliers.length > 1 ? `${suppliers.length} suppliers` : null),
        order: sc?.id ?? null,
        tasks: mine.map((t) => t.id),
        gangSize: mine[0]?.gangSize ?? null,
        today: mine.filter((t) => t.running).reduce((n, t) => n + gangsOf(t), 0),
        cost: lineCost(mine),
        load: load(mine, (t) => gangsOf(t) / 5),
        unit: "gangs"
      };
    });
    const equipment = [...equipmentInfo].map(([key, info]) => {
      const mine = rows.filter((t) => t.equipment.includes(key));
      const hire = [...assetOfLine].find(([, asset]) => asset === key)?.[0] ?? null;
      const s = hire ? now.status(hire) : null;
      const firstRow = mine[0];
      const mobilise = firstRow ? mine.reduce((m, t) => t.start < m ? t.start : m, firstRow.start) : null;
      const demobilise = firstRow ? mine.reduce((m, t) => t.finish > m ? t.finish : m, firstRow.finish) : null;
      return {
        key: `equip:${key}`,
        id: key,
        name: info.name ?? key,
        cls: info.cls,
        mobilise,
        demobilise,
        install: null,
        dismantle: null,
        plannedMobilise: mobilise,
        plannedDemobilise: demobilise,
        serves: [],
        tasks: mine.map((t) => t.id),
        hire,
        orders: orders.filter((o) => o.asset === key || hire && o.lines.some((l) => l.wbs === hire)).map((o) => o.id),
        today: mine.filter((t) => t.running).length,
        cost: s ? { budget: s.budget, committed: s.committed, actual: s.actual } : null,
        load: load(mine, () => 1 / 5),
        unit: "tasks",
        onSite: weeks.map((w) => Boolean(mobilise && mobilise <= iso(parse(w) + 4 * DAY) && (!demobilise || demobilise >= w)))
      };
    }).filter((e) => e.tasks.length || e.hire);
    const materials = [...materialUsers.keys()].map((key) => {
      const mine = rows.filter((t) => t.materials.some((m) => m.material === key));
      const qty = (t) => t.materials.filter((m) => m.material === key).reduce((s, m) => s + m.quantity, 0);
      const info = materialInfo.get(key);
      return {
        key: `mat:${key}`,
        id: key,
        name: info?.name ?? key,
        unit: info?.unit ?? "",
        supplier: null,
        tasks: mine.map((t) => t.id),
        total: round(mine.reduce((s, t) => s + qty(t), 0), 1),
        today: round(mine.filter((t) => t.running).reduce((s, t) => s + qty(t) / spread(t).days, 0), 1),
        load: load(mine, (t, n) => qty(t) / n)
      };
    });
    const costRows = [];
    const visit = (code) => {
      const row = now.status(code);
      if (!row) return;
      costRows.push({ ...row, key: `cost:${code}`, level: code.split(".").length - 1, leaf: !row.children.length });
      row.children.forEach(visit);
    };
    if (rootCode2) visit(rootCode2);
    const contingencyRow = contingencyCode ? now.status(contingencyCode) : null;
    const contingency = contingencyCode && contingencyRow ? { code: contingencyCode, original: contingencyRow.original, remaining: contingencyRow.budget, drawn: round(contingencyRow.original - contingencyRow.budget) } : null;
    return {
      schema: "cpr.review/1",
      today,
      statusDate,
      start,
      finish: finish2,
      weeks,
      tasks: rows,
      crews,
      equipment,
      materials,
      orders: orders.map((o) => ({ ...o, key: `order:${o.id}` })),
      cost: rootCode2 ? {
        root: rootCode2,
        rows: costRows,
        total: now.total,
        contingency,
        transactions: [],
        changes: [],
        over: costRows.filter((r) => r.leaf && r.over).map((r) => r.code)
      } : null
    };
  }
  return {
    name: projectName,
    currency: currency2,
    calendar,
    schedule: schedule ? textOf(schedule, "Name") : null,
    costSchedule: budgetSchedule ? textOf(budgetSchedule, "Name") : null,
    start,
    finish: finish2,
    baselineFinish,
    statusDate,
    tasks,
    links,
    orders,
    task: (id) => taskById.get(id) ?? null,
    status: (code, progress = NONE) => state(progress).status(code),
    review: review2,
    writeProgress,
    counts: { tasks: tasks.length, costLines: nodes.size, orders: orders.length, crews: uniq(tasks.map((t) => t.trade)).length, equipment: equipmentInfo.size, materials: materialInfo.size }
  };
}

// apps/review/src/programme/review.ts
var keyOf = (kind, id) => `${kind}:${id}`;
function splitKey(key) {
  const at2 = key.indexOf(":");
  return { kind: key.slice(0, at2), id: key.slice(at2 + 1) };
}
var parentOf = (code) => code.includes(".") ? code.slice(0, code.lastIndexOf(".")) : null;
function hydrateReview(data) {
  const cost = data.cost;
  const rows = cost?.rows ?? [];
  const byCode = new Map(rows.map((row) => [row.code, row]));
  const ledger = cost ? {
    project: cost.root,
    nodes: new Map(rows.map((row) => [row.code, { parent: row.parent, children: row.children, task: row.task ?? null, asset: row.asset ?? null, name: row.name }])),
    status: (code) => byCode.get(code) ?? null,
    total: () => cost.total,
    contingency: () => cost.contingency,
    transactions: cost.transactions ?? [],
    changes: cost.changes ?? [],
    checks: () => (cost.over ?? []).map((wbs) => ({ rule: "R_BUDGET_COVERED", wbs }))
  } : null;
  return reviewModel({
    today: data.today ?? null,
    start: data.start,
    finish: data.finish,
    weeks: data.weeks,
    tasks: data.tasks,
    crews: data.crews,
    equipment: data.equipment,
    materials: data.materials,
    orders: data.orders,
    ledger
  });
}
function reviewModel({ today, start, finish: finish2, weeks, tasks, crews, equipment, materials, orders, ledger }) {
  const weekOf = (day) => Math.floor((parse(day) - parse(weeks[0])) / (7 * DAY));
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const orderById = new Map(orders.map((o) => [o.id, o]));
  const variationsOf = (id) => orders.filter((o) => o.varies === id);
  const ancestors = (code) => {
    const out = [];
    for (let c = code && parentOf(code); c; c = parentOf(c)) out.push(c);
    return out;
  };
  const leavesUnder = (code) => {
    const out = [];
    const walk = (c) => {
      const node = ledger?.nodes.get(c);
      if (!node) return;
      if (node.children.length) node.children.forEach(walk);
      else out.push(c);
    };
    walk(code);
    return out;
  };
  const costRow = (code) => {
    const node = ledger?.nodes.get(code);
    if (!ledger || !node) return null;
    const status2 = ledger.status(code);
    return status2 && { ...status2, key: keyOf("cost", code), parent: node.parent, children: node.children, level: code.split(".").length - 1, leaf: !node.children.length };
  };
  const uniq2 = (items) => [...new Set(items.filter((x) => Boolean(x)))];
  function fromTasks(ids) {
    const found = ids.map((id) => taskById.get(id)).filter((t) => Boolean(t));
    return {
      crews: uniq2(found.map((t) => t.trade)),
      equipment: uniq2(found.flatMap((t) => t.equipment)),
      materials: uniq2(found.flatMap((t) => t.materials.map((m) => m.material))),
      // The lines that price the tasks (a task priced by many lines has no single line of its own).
      cost: uniq2(found.flatMap((t) => t.budgetLines?.length ? t.budgetLines : [t.wbs]))
    };
  }
  const ordersOnLines = (codes) => {
    const set = new Set(codes);
    return orders.filter((o) => o.lines.some((l) => set.has(l.wbs))).map((o) => o.id);
  };
  function links(key) {
    const { kind, id } = splitKey(key);
    let out = { tasks: [], cost: [], crews: [], equipment: [], materials: [], orders: [], before: [], after: [] };
    if (kind === "task") {
      const t = taskById.get(id);
      if (t) {
        out = { ...out, tasks: [id], ...fromTasks([id]), before: t.before, after: t.after };
        out.orders = uniq2([...ordersOnLines(out.cost), ...orders.filter((o) => o.lines.some((l) => l.task === id)).map((o) => o.id)]);
        out.cost = uniq2([...out.cost, ...out.orders.flatMap((o) => orderById.get(o).lines.filter((l) => l.task === id).map((l) => l.wbs))]);
        const cost = out.cost;
        out.cost = cost.filter((c) => !cost.some((o) => o !== c && o.startsWith(`${c}.`)));
      }
    } else if (kind === "cost" && ledger?.nodes.has(id)) {
      const leaves = leavesUnder(id);
      const ids = uniq2(leaves.map((c) => ledger.nodes.get(c).task));
      const res = fromTasks(ids);
      const assetsOfLines = uniq2(leaves.map((c) => ledger.nodes.get(c).asset));
      out = { ...out, tasks: ids, ...res, equipment: uniq2([...res.equipment, ...assetsOfLines]), cost: uniq2([id, ...leaves]), orders: ordersOnLines(leaves) };
    } else if (kind === "crew") {
      const crew = crews.find((c) => c.id === id);
      if (crew) {
        const res = fromTasks(crew.tasks);
        out = { ...out, tasks: crew.tasks, crews: [id], materials: res.materials, equipment: res.equipment, cost: res.cost, orders: uniq2([crew.order, ...crew.order ? variationsOf(crew.order).map((o) => o.id) : []]) };
      }
    } else if (kind === "equip") {
      const e = equipment.find((x) => x.id === id);
      if (e) {
        const res = fromTasks(e.tasks);
        const charged = orders.filter((o) => e.orders.includes(o.id)).flatMap((o) => o.lines.map((l) => l.wbs));
        out = { ...out, tasks: e.tasks, equipment: [id], crews: res.crews, cost: uniq2([e.hire, ...charged, ...res.cost]), orders: e.orders };
      }
    } else if (kind === "mat") {
      const m = materials.find((x) => x.id === id);
      if (m) {
        const res = fromTasks(m.tasks);
        out = { ...out, tasks: m.tasks, materials: [id], crews: res.crews, equipment: res.equipment, cost: res.cost };
      }
    } else if (kind === "order") {
      const o = orderById.get(id);
      if (o) {
        const ids = uniq2(o.lines.map((l) => l.task));
        const res = fromTasks(ids);
        out = {
          ...out,
          tasks: ids,
          crews: uniq2([o.type === "SUBCONTRACT" ? o.trade : null]),
          equipment: uniq2([o.asset]),
          materials: [],
          cost: uniq2(o.lines.map((l) => l.wbs)),
          orders: uniq2([id, o.varies, ...variationsOf(id).map((v) => v.id)])
        };
        if (o.type === "SUBCONTRACT") out.equipment = uniq2([...out.equipment, ...res.equipment]);
      }
    }
    const costWithParents = uniq2([...out.cost, ...out.cost.flatMap(ancestors)]);
    const keys = /* @__PURE__ */ new Set([
      ...out.tasks.map((x) => keyOf("task", x)),
      ...costWithParents.map((x) => keyOf("cost", x)),
      ...out.crews.map((x) => keyOf("crew", x)),
      ...out.equipment.map((x) => keyOf("equip", x)),
      ...out.materials.map((x) => keyOf("mat", x)),
      ...out.orders.map((x) => keyOf("order", x))
    ]);
    const logic = new Set([...out.before, ...out.after].map((x) => keyOf("task", x)));
    return { ...out, costPath: costWithParents, keys, logic };
  }
  function item(key) {
    const { kind, id } = splitKey(key);
    if (kind === "task") return taskById.get(id) ?? null;
    if (kind === "cost") return ledger ? costRow(id) : null;
    if (kind === "crew") return crews.find((x) => x.id === id) ?? null;
    if (kind === "equip") return equipment.find((x) => x.id === id) ?? null;
    if (kind === "mat") return materials.find((x) => x.id === id) ?? null;
    if (kind === "order") return orderById.get(id) ?? null;
    return null;
  }
  function label(key) {
    const { kind, id } = splitKey(key);
    if (kind === "task") return taskById.get(id)?.name ?? id;
    if (kind === "cost") {
      const row = ledger ? costRow(id) : null;
      return row ? `${id} ${row.name}` : id;
    }
    if (kind === "order") {
      const order = orderById.get(id);
      return order ? `${id} ${order.supplier}` : id;
    }
    const it = item(key);
    return it && "name" in it ? it.name : id;
  }
  return {
    today,
    start,
    finish: finish2,
    weeks,
    weekOf,
    tasks,
    crews,
    equipment,
    materials,
    orders,
    cost: ledger ? {
      root: ledger.project,
      row: costRow,
      total: ledger.total(),
      contingency: ledger.contingency(),
      transactions: ledger.transactions,
      changes: ledger.changes,
      over: ledger.checks().filter((f) => f.rule === "R_BUDGET_COVERED").map((f) => f.wbs)
    } : null,
    links,
    item,
    label,
    ancestors
  };
}
function reviewOf(programme, day, progress) {
  return { ...hydrateReview(programme.review(day, progress)), statusDate: programme.statusDate };
}
function reviewDay(programme) {
  const { calendar, start, finish: finish2, statusDate } = programme;
  if (!start || !finish2) return null;
  const firstDay = calendar.nextWorkday(start);
  const lastDay = calendar.prevWorkday(finish2);
  if (!statusDate) return firstDay;
  const day = calendar.nextWorkday(statusDate < firstDay ? firstDay : statusDate > lastDay ? lastDay : statusDate);
  return day > lastDay ? lastDay : day;
}

// apps/review/src/ui/review/index.ts
import { subscribe } from "@aeco-dev/bonsaiweb";

// apps/review/src/finance/pdf.ts
async function svgToJpeg(svgText, scale = 2) {
  const url = URL.createObjectURL(new Blob([svgText], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const g = canvas.getContext("2d");
    if (!g) throw new Error("No 2D canvas");
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!blob) throw new Error("The canvas gave no JPEG");
    return { bytes: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}
function jpegPdf(image, options = {}) {
  return jpegPagesPdf([image], options);
}
function jpegPagesPdf(images, { pageWidth = 1190.55, pageHeight = 841.89, title = "", created = /* @__PURE__ */ new Date() } = {}) {
  const enc = new TextEncoder();
  const chunks = [];
  const offsets = [];
  let size = 0;
  const push = (part) => {
    const b = typeof part === "string" ? enc.encode(part) : new Uint8Array(part);
    chunks.push(b);
    size += b.length;
  };
  const object = (n, body) => {
    offsets[n] = size;
    push(`${n} 0 obj
`);
    for (const part of [body].flat()) push(part);
    push("\nendobj\n");
  };
  const pdfText = (s) => `(${s.replace(/[\\()]/g, (c) => `\\${c}`).replace(/[^\x20-\x7e]/g, "")})`;
  const content = `q ${pageWidth} 0 0 ${pageHeight} 0 0 cm /Im0 Do Q`;
  const pageObj = (i) => 4 + 3 * i;
  push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(2, `<< /Type /Pages /Kids [${images.map((_, i) => `${pageObj(i)} 0 R`).join(" ")}] /Count ${images.length} >>`);
  object(3, `<< /Title ${pdfText(title)} /Producer (Construction Protocol review) /CreationDate (D:${created.toISOString().replace(/[-:T]/g, "").slice(0, 14)}) >>`);
  images.forEach(({ bytes, width, height }, i) => {
    const n = pageObj(i);
    object(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /XObject << /Im0 ${n + 1} 0 R >> >> /Contents ${n + 2} 0 R >>`);
    object(n + 1, [`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>
stream
`, bytes, "\nendstream"]);
    object(n + 2, `<< /Length ${content.length} >>
stream
${content}
endstream`);
  });
  const count = pageObj(images.length);
  const xref = size;
  push(`xref
0 ${count}
0000000000 65535 f 
${offsets.slice(1, count).map((o) => `${String(o).padStart(10, "0")} 00000 n 
`).join("")}`);
  push(`trailer
<< /Size ${count} /Root 1 0 R /Info 3 0 R >>
startxref
${xref}
%%EOF
`);
  return new Blob(chunks, { type: "application/pdf" });
}
async function savePdf(pdf, fileName) {
  const picker = window;
  if (picker.showSaveFilePicker) {
    try {
      const handle = await picker.showSaveFilePicker({ suggestedName: fileName, types: [{ description: "PDF", accept: { "application/pdf": [".pdf"] } }] });
      const stream = await handle.createWritable();
      await stream.write(pdf);
      await stream.close();
      return handle.name;
    } catch (error) {
      if (typeof error === "object" && error !== null && "name" in error && error.name === "AbortError") return null;
      console.warn("[cash flow] save dialog not available, download instead", error);
    }
  }
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(pdf), download: fileName });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
  return fileName;
}

// apps/review/src/finance/cash-flow.ts
var parse2 = (day) => Date.parse(`${day}T00:00:00Z`);
var iso2 = (ms2) => new Date(ms2).toISOString().slice(0, 10);
var DAY2 = 864e5;
var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
var monthLabel = (key) => `${MONTHS[Number(key.slice(5, 7)) - 1]} ${key.slice(2, 4)}`;
var FONT = "Montserrat, 'Segoe UI', system-ui, sans-serif";
var SCREEN = { done: "#7fbf6a", bg: "transparent", ink: "#f3f4ea", dim: "rgba(243,244,234,0.58)", grid: "rgba(228,230,208,0.14)", works: "#2a9d8f", contingency: "rgba(243,244,234,0.35)", line: "#d6e632", marker: "rgba(243,244,234,0.45)", tranche: "#f2b84b" };
var SCREEN_DAY = { done: "#6aa84f", bg: "transparent", ink: "#1d2430", dim: "rgba(29,36,48,0.76)", grid: "rgba(29,36,48,0.12)", works: "#1f8275", contingency: "rgba(29,36,48,0.5)", line: "#1f3a5f", marker: "rgba(29,36,48,0.76)", tranche: "#9a5b00" };
var PRINT = { done: "#6aa84f", bg: "#ffffff", ink: "#1f3a5f", dim: "#555555", grid: "#d9d9d9", works: "#2a9d8f", contingency: "#c8c8c8", line: "#1f3a5f", marker: "#999999", tranche: "#c77d14" };
var escape = (text2) => String(text2).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
function cashFlow(review2, { calendar = null, currency: currency2 = "", contingencyAt = "end", milestones = null, skip = [] } = {}) {
  if (!review2?.tasks?.length) return null;
  const workday = calendar?.isWorkday;
  const isWorkday = workday ? (day) => workday.call(calendar, day) : (day) => new Date(parse2(day)).getUTCDay() !== 0;
  const status2 = review2.statusDate ?? review2.today ?? "";
  const works = /* @__PURE__ */ new Map();
  const done = /* @__PURE__ */ new Map();
  const byTask = /* @__PURE__ */ new Map();
  let worksEnd = status2;
  const spread = (t, amount2, from, to, into) => {
    const days2 = [];
    for (let d = parse2(from); d <= parse2(to); d += DAY2) if (isWorkday(iso2(d))) days2.push(iso2(d));
    if (!days2.length) days2.push(to > from ? to : from);
    const last = days2[days2.length - 1];
    if (into === works && last > worksEnd) worksEnd = last;
    for (const day of days2) {
      const key = day.slice(0, 7);
      into.set(key, (into.get(key) ?? 0) + amount2 / days2.length);
      let list2 = byTask.get(key);
      if (!list2) byTask.set(key, list2 = /* @__PURE__ */ new Map());
      let row = list2.get(t.id);
      if (!row) list2.set(t.id, row = { id: t.id, name: t.name, amount: 0 });
      row.amount += amount2 / days2.length;
    }
  };
  for (const t of review2.tasks) {
    const budget = t.cost?.budget ?? 0;
    if (!budget || !t.start || !t.finish) continue;
    const completion = Math.min(1, Math.max(0, t.completion ?? 0));
    if (completion > 0) spread(t, budget * completion, t.start <= status2 ? t.start : status2, t.finish < status2 ? t.finish : status2, done);
    if (completion < 1) spread(t, budget * (1 - completion), t.start > status2 ? t.start : iso2(parse2(status2) + DAY2), t.finish, works);
  }
  if (!works.size) return null;
  const contingency = review2.cost?.contingency?.remaining ?? 0;
  const contingencyDay = iso2(parse2(worksEnd) + DAY2);
  const lump = contingencyAt === "end" && contingency > 0 ? contingencyDay.slice(0, 7) : null;
  const keys = [.../* @__PURE__ */ new Set([...works.keys(), ...done.keys(), ...lump ? [lump] : []])].sort();
  const firstKey = keys[0];
  const lastKey = keys[keys.length - 1];
  const months = [];
  for (let y = Number(firstKey.slice(0, 4)), m = Number(firstKey.slice(5, 7)); ; m++) {
    if (m > 12) {
      m = 1;
      y++;
    }
    const key = `${y}-${String(m).padStart(2, "0")}`;
    months.push(key);
    if (key >= lastKey) break;
  }
  const remaining = [...works.values()].reduce((a, b) => a + b, 0);
  const dated = [...done.values()].reduce((a, b) => a + b, 0);
  const toDate = dated || (review2.cost?.total?.actual ?? 0);
  const before = toDate - dated;
  let run = before;
  const rows = months.map((key) => {
    const w = works.get(key) ?? 0;
    const dn = done.get(key) ?? 0;
    const c = lump ? key === lump ? contingency : 0 : remaining ? contingency * w / remaining : 0;
    run += dn + w + c;
    return { key, label: monthLabel(key), done: dn, works: w, contingency: c, total: dn + w + c, cumulative: run, tasks: [...byTask.get(key)?.values() ?? []].sort((a, b) => b.amount - a.amount) };
  });
  const marks = [];
  if (milestones) {
    for (const t of review2.tasks) if (milestones.test(t.id) && t.finish && !skip.includes(t.id)) marks.push({ id: t.id, name: t.name, day: t.finish, kind: "milestone" });
  }
  for (const t of review2.tasks) if (/^Loan tranche/i.test(t.name ?? "") && t.finish) marks.push({ id: t.id, name: t.name, day: t.finish, kind: "tranche" });
  const peak = rows.reduce((a, r) => r.total > a.total ? r : a, rows[0]);
  return {
    currency: currency2,
    rate: 1,
    status: status2,
    start: review2.start,
    finish: review2.finish,
    toDate,
    before,
    remaining,
    contingency,
    contingencyDay: lump ? contingencyDay : null,
    total: run,
    budget: review2.cost?.total?.budget ?? run,
    rows,
    peak,
    marks: marks.sort((a, b) => a.day < b.day ? -1 : 1)
  };
}
function inCurrency(data, { symbol, code = null, rate = 1 }) {
  if (!data || rate === 1 && !code) return data;
  const k = (v) => v * rate;
  return {
    ...data,
    currency: symbol,
    code,
    rate,
    toDate: k(data.toDate),
    before: k(data.before ?? 0),
    remaining: k(data.remaining),
    contingency: k(data.contingency),
    total: k(data.total),
    budget: k(data.budget),
    rows: data.rows.map((r) => ({ ...r, done: k(r.done ?? 0), works: k(r.works), contingency: k(r.contingency), total: k(r.total), cumulative: k(r.cumulative), tasks: r.tasks.map((t) => ({ ...t, amount: k(t.amount) })) })),
    peak: { ...data.peak, total: k(data.peak.total) }
  };
}
function millions(data, value) {
  const m = value / 1e6;
  return `${data.currency}${m.toFixed(Math.abs(m) < 10 ? 3 : 2)}M`;
}
function niceStep(max, ticks = 5) {
  const raw = max / ticks;
  const p = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= raw) ?? NaN;
}
function cashFlowSvg(data, { width = 1e3, height = 380, theme = SCREEN, font = 12, x0 = 0, y0 = 0, standalone = true, part = "both" } = {}) {
  const bars = part !== "line";
  const line = part !== "bars";
  const pad = { left: 62 * font / 12, right: (part === "both" ? 74 : 24) * font / 12, top: 16 + font * (part === "line" ? 3 : 9), bottom: font * 3.2 };
  const W2 = width - pad.left - pad.right;
  const H2 = height - pad.top - pad.bottom;
  const n = data.rows.length;
  const slot = W2 / n;
  const barMax = Math.max(...data.rows.map((r) => r.total)) * (part === "bars" ? 1.16 : 1);
  const barStep = niceStep(barMax);
  const barTop = Math.ceil(barMax / barStep) * barStep;
  const cumStep = niceStep(data.total);
  const cumTop = Math.ceil(data.total * 1.08 / cumStep) * cumStep;
  const X = (i) => x0 + pad.left + slot * (i + 0.5);
  const Yb = (v) => y0 + pad.top + H2 * (1 - v / barTop);
  const Yc = (v) => y0 + pad.top + H2 * (1 - v / cumTop);
  const firstRow = data.rows[0];
  const lastRow = data.rows[n - 1];
  const first = parse2(`${firstRow.key}-01`);
  const end = Date.UTC(Number(lastRow.key.slice(0, 4)), Number(lastRow.key.slice(5, 7)), 1);
  const Xd = (day) => x0 + pad.left + W2 * (parse2(day) - first) / (end - first);
  const out = [];
  const text2 = (x, y, s, { size = font, fill = theme.ink, anchor = "middle", weight = 400, rotate = null } = {}) => {
    out.push(`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" font-weight="${weight}"${rotate != null ? ` transform="rotate(${rotate} ${x.toFixed(1)} ${y.toFixed(1)})"` : ""}>${escape(s)}</text>`);
  };
  const [gTop, gStep, gY] = bars ? [barTop, barStep, Yb] : [cumTop, cumStep, Yc];
  for (let v = 0; v <= gTop + 1e-6; v += gStep) {
    out.push(`<line x1="${x0 + pad.left}" x2="${x0 + pad.left + W2}" y1="${gY(v).toFixed(1)}" y2="${gY(v).toFixed(1)}" stroke="${theme.grid}" stroke-width="1"/>`);
    text2(x0 + pad.left - 6, gY(v) + font * 0.35, (v / 1e6).toFixed(gStep < 1e5 ? 2 : 1), { anchor: "end", fill: theme.dim });
  }
  if (part === "both") for (let v = 0; v <= cumTop + 1e-6; v += cumStep) text2(x0 + pad.left + W2 + 6, Yc(v) + font * 0.35, (v / 1e6).toFixed(cumStep < 1e5 ? 2 : 1), { anchor: "start", fill: theme.dim });
  text2(x0 + 14, y0 + pad.top + H2 / 2, bars ? `${data.currency} million per month` : `${data.currency} million, cumulative`, { rotate: -90, fill: theme.dim });
  if (part === "both") text2(x0 + width - 12, y0 + pad.top + H2 / 2, `${data.currency} million, cumulative`, { rotate: 90, fill: theme.dim });
  const groups = [];
  for (const mk of data.marks) {
    const x = Xd(mk.day);
    if (x < x0 + pad.left || x > x0 + pad.left + W2) continue;
    const colour = mk.kind === "tranche" ? theme.tranche : theme.marker;
    out.push(`<line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${y0 + pad.top}" y2="${y0 + pad.top + H2}" stroke="${colour}" stroke-width="1" stroke-dasharray="2 3"><title>${escape(`${mk.name}: ${mk.day}`)}</title></line>`);
    const label = `${mk.name.replace(/ \(bank plan\)$/, "")} ${Number(mk.day.slice(8, 10))} ${MONTHS[Number(mk.day.slice(5, 7)) - 1]}`;
    const last = groups[groups.length - 1];
    if (last && x - last.x < font * 1.05) last.labels.push(label);
    else groups.push({ x, colour, labels: [label] });
  }
  if (bars) for (const g of groups) text2(g.x - 3, y0 + pad.top + 4, g.labels.join(" / "), { rotate: -90, anchor: "end", size: font * 0.78, fill: g.colour });
  const bw = Math.max(4, slot * 0.62);
  data.rows.forEach((r, i) => {
    const x = X(i) - bw / 2;
    const dn = r.done ?? 0;
    text2(X(i), y0 + pad.top + H2 + font * 1.4, r.label, { fill: theme.dim, size: font * (n > 24 ? 0.75 : 0.9) });
    if (!bars) return;
    if (dn > 0) out.push(`<rect x="${x.toFixed(1)}" y="${Yb(dn).toFixed(1)}" width="${bw.toFixed(1)}" height="${(Yb(0) - Yb(dn)).toFixed(1)}" fill="${theme.done}"><title>${escape(`${r.label}: works done ${millions(data, dn)}`)}</title></rect>`);
    if (r.works > 0) out.push(`<rect x="${x.toFixed(1)}" y="${Yb(dn + r.works).toFixed(1)}" width="${bw.toFixed(1)}" height="${(Yb(dn) - Yb(dn + r.works)).toFixed(1)}" fill="${theme.works}"><title>${escape(`${r.label}: works ${millions(data, r.works)}`)}</title></rect>`);
    if (r.contingency > 0) out.push(`<rect x="${x.toFixed(1)}" y="${Yb(r.total).toFixed(1)}" width="${bw.toFixed(1)}" height="${(Yb(dn + r.works) - Yb(r.total)).toFixed(1)}" fill="${theme.contingency}"><title>${escape(`${r.label}: contingency ${millions(data, r.contingency)}`)}</title></rect>`);
    if (part === "bars" && r.total > 0) {
      const v = r.total;
      const label = `${data.currency}${v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(v >= 1e5 ? 0 : 1)}k` : Math.round(v)}`;
      if (slot < font * 5.2) text2(X(i) + font * 0.3, Yb(v) - 4, label, { rotate: -90, anchor: "start", size: font * 0.78, weight: 600 });
      else text2(X(i), Yb(v) - 5, label, { size: font * 0.8, weight: 600 });
    }
  });
  const hasDone = data.rows.some((r) => (r.done ?? 0) > 0);
  if (hasDone && data.status) {
    const xs = Xd(data.status);
    if (xs > x0 + pad.left && xs < x0 + pad.left + W2) {
      out.push(`<line x1="${xs.toFixed(1)}" x2="${xs.toFixed(1)}" y1="${y0 + pad.top}" y2="${y0 + pad.top + H2}" stroke="${theme.ink}" stroke-width="1.2"><title>${escape(`Status date ${data.status}`)}</title></line>`);
      text2(xs + 4, part === "bars" ? y0 + pad.top + font : y0 + pad.top + H2 - 6, "Today", { anchor: "start", size: font * 0.8, weight: 600 });
    }
  }
  const pts = !line ? [] : [[x0 + pad.left, Yc(data.before ?? 0)], ...data.rows.map((r, i) => [X(i), Yc(r.cumulative)])];
  if (line) out.push(`<polyline points="${pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")}" fill="none" stroke="${theme.line}" stroke-width="${font / 5}"/>`);
  if (line) data.rows.forEach((r, i) => {
    out.push(`<circle cx="${X(i).toFixed(1)}" cy="${Yc(r.cumulative).toFixed(1)}" r="${font / 4}" fill="${theme.line}"><title>${escape(`${r.label}: cumulative ${millions(data, r.cumulative)}`)}</title></circle>`);
    if (i % 3 === 0 || i === n - 1) {
      text2(X(i), Yc(r.cumulative) - font * 0.9, millions(data, r.cumulative), { size: font * 0.85, weight: 600 });
    }
  });
  const ly = y0 + font * 1.2;
  let lx = x0 + pad.left;
  const key = (draw, label) => {
    out.push(draw(lx, ly));
    text2(lx + font * 1.6, ly + font * 0.4, label, { anchor: "start", size: font * 0.9 });
    lx += font * 1.6 + label.length * font * 0.55 + font * 1.5;
  };
  if (bars && hasDone) key((x, y) => `<rect x="${x}" y="${y - font * 0.45}" width="${font * 1.1}" height="${font * 0.9}" fill="${theme.done}"/>`, "Works done");
  if (bars) key((x, y) => `<rect x="${x}" y="${y - font * 0.45}" width="${font * 1.1}" height="${font * 0.9}" fill="${theme.works}"/>`, "Works, cost to complete");
  if (bars) key((x, y) => `<rect x="${x}" y="${y - font * 0.45}" width="${font * 1.1}" height="${font * 0.9}" fill="${theme.contingency}"/>`, data.contingencyDay ? "Contingency (after the last works)" : "Contingency (pro rata)");
  if (line) key((x, y) => `<line x1="${x}" x2="${x + font * 1.1}" y1="${y}" y2="${y}" stroke="${theme.line}" stroke-width="${font / 5}"/>`, "Cumulative, including the work done");
  if (bars) key((x, y) => `<line x1="${x + font * 0.55}" x2="${x + font * 0.55}" y1="${y - font * 0.5}" y2="${y + font * 0.5}" stroke="${theme.marker}" stroke-dasharray="2 3"/>`, "Milestone");
  if (bars && data.marks.some((m) => m.kind === "tranche")) key((x, y) => `<line x1="${x + font * 0.55}" x2="${x + font * 0.55}" y1="${y - font * 0.5}" y2="${y + font * 0.5}" stroke="${theme.tranche}" stroke-dasharray="2 3"/>`, "Loan tranche date");
  const body = out.join("");
  return standalone ? `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="${FONT}"><rect width="100%" height="100%" fill="${theme.bg}"/>${body}</svg>` : body;
}
function cashFlowPage(data, { title = "Cash flow planning", subtitle = "", notes = [] } = {}) {
  const W2 = 1587;
  const H2 = 1123;
  const M = 48;
  const t = PRINT;
  const parts = [];
  const text2 = (x, y, s, { size: size2 = 12, fill = t.ink, anchor = "start", weight = 400 } = {}) => {
    parts.push(`<text x="${x}" y="${y}" font-size="${size2}" fill="${fill}" text-anchor="${anchor}" font-weight="${weight}">${escape(s)}</text>`);
  };
  text2(M, M + 10, title, { size: 24, weight: 700 });
  if (subtitle) text2(M, M + 36, subtitle, { size: 13, fill: t.dim });
  parts.push(cashFlowSvg(data, { width: W2 - 2 * M, height: 640, theme: t, font: 13, x0: M, y0: M + 52, standalone: false }));
  const top = M + 52 + 640 + 24;
  const labelW = 150;
  const colW = (W2 - 2 * M - labelW) / data.rows.length;
  const kd = Math.max(...data.rows.map((r) => r.total)) < 1e6 ? 1 : 0;
  const kk = (v) => (v / 1e3).toLocaleString("en-GB", { minimumFractionDigits: kd, maximumFractionDigits: kd });
  const lines = [
    ["Month", (r) => r.label, true],
    [`Works done (${data.currency}k)`, (r) => r.done ? kk(r.done) : ""],
    [`Works to do (${data.currency}k)`, (r) => r.works ? kk(r.works) : ""],
    [`Contingency (${data.currency}k)`, (r) => r.contingency ? kk(r.contingency) : ""],
    [`Total (${data.currency}k)`, (r) => kk(r.total), true],
    [`Cumulative (${data.currency}M)`, (r) => (r.cumulative / 1e6).toFixed(3)]
  ];
  const rowH = 22;
  const size = data.rows.length > 24 ? 8.5 : data.rows.length > 20 ? 9.5 : 11;
  lines.forEach(([label, value, bold], j) => {
    const y = top + j * rowH;
    if (j === 0) parts.push(`<rect x="${M}" y="${y - 15}" width="${W2 - 2 * M}" height="${rowH}" fill="${t.ink}"/>`);
    else if (j % 2 === 0) parts.push(`<rect x="${M}" y="${y - 15}" width="${W2 - 2 * M}" height="${rowH}" fill="#f2f5f9"/>`);
    const fill = j === 0 ? "#ffffff" : t.ink;
    text2(M + 6, y, label, { size, fill, weight: bold ? 700 : 400 });
    data.rows.forEach((r, i) => text2(M + labelW + colW * (i + 1) - 6, y, value(r), { size, fill, anchor: "end", weight: bold ? 700 : 400 }));
  });
  let ny = top + lines.length * rowH + 22;
  for (const note of notes) {
    text2(M, ny, note, { size: 11, fill: t.dim });
    ny += 17;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W2}" height="${H2}" viewBox="0 0 ${W2} ${H2}" font-family="${FONT}"><rect width="100%" height="100%" fill="#ffffff"/>${parts.join("")}</svg>`;
}
async function saveCashFlowPdf(data, { title, subtitle, notes, fileName = "Cash flow.pdf" } = {}) {
  const page = cashFlowPage(data, { title, subtitle, notes });
  const pdf = jpegPdf(await svgToJpeg(page, 2.5), { title });
  return savePdf(pdf, fileName);
}

// apps/review/src/finance/money.ts
var SYMBOLS = { GBP: "\xA3", USD: "$", EUR: "\u20AC", GHS: "GH\u20B5", NGN: "\u20A6", KES: "KSh ", ZAR: "R", JPY: "\xA5", CNY: "\xA5", INR: "\u20B9", CHF: "CHF ", CAD: "C$", AUD: "A$", XOF: "CFA ", MAD: "MAD ", AED: "AED " };
var UNITS = ["1", "k", "M"];
function moneyOf(code, display = null, unit = "1") {
  const base = code || "GBP";
  const rate = display?.rate ?? 0;
  return {
    code: base,
    display: display?.code && display.code !== base && rate > 0 ? { code: display.code, rate } : null,
    unit: isUnit(unit) ? unit : "1"
  };
}
var isUnit = (unit) => unit != null && UNITS.includes(unit);
var symbolOf = (code) => code ? SYMBOLS[code] ?? `${code} ` : null;
var currency = (money) => symbolOf(money.code) ?? "\xA3";
var currencyCode = (money) => money.code;
var knownCodes = () => Object.keys(SYMBOLS);
var shownCurrency = (money) => money.display ? { code: money.display.code, symbol: symbolOf(money.display.code) ?? "", rate: money.display.rate, converted: true } : { code: money.code, symbol: currency(money), rate: 1, converted: false };
var shown = (money, value) => (value ?? 0) * (money.display?.rate ?? 1);
var shownSymbol = (money) => money.display ? symbolOf(money.display.code) ?? "" : currency(money);
var shownUnit = (money) => money.unit;
function amountText(money, v, { symbol = shownSymbol(money), unit: u = money.unit } = {}) {
  const a = Math.abs(v ?? 0);
  const body = u === "M" ? `${(a / 1e6).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}M` : u === "k" ? `${(a / 1e3).toLocaleString("en-US", { maximumFractionDigits: 1 })}k` : Math.round(a).toLocaleString("en-US");
  return `${(v ?? 0) < 0 ? "\u2212" : ""}${symbol}${body}`;
}

// apps/review/src/ui/dom.ts
function append(node, children) {
  for (const child of children) {
    if (child == null || child === false) continue;
    if (Array.isArray(child)) append(node, child);
    else node.append(typeof child === "string" || typeof child === "number" ? document.createTextNode(String(child)) : child);
  }
}
function setProps(node, props) {
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === "className") node.setAttribute("class", String(value));
    else if (key === "style" && typeof value === "object") Object.assign(node.style, value);
    else if (key === "dataset" && typeof value === "object") Object.assign(node.dataset, value);
    else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key in node && key !== "list" && key !== "style" && !(node instanceof SVGElement)) node[key] = value;
    else node.setAttribute(key, value === true ? "" : String(value));
  }
}
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  setProps(node, props);
  append(node, children);
  return node;
}
function svgEl(tag, props = {}, ...children) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  setProps(node, props);
  append(node, children);
  return node;
}

// apps/review/src/ui/review/state.ts
var isNumber = (v) => typeof v === "number" && Number.isFinite(v);
function prefsOf(context) {
  const p = reviewData(context).prefs;
  const out = {};
  if (p.theme === "day" || p.theme === "night") out.theme = p.theme;
  if (typeof p.groupBy === "string") out.groupBy = p.groupBy;
  if (isNumber(p.side)) out.side = p.side;
  if (isNumber(p.label)) out.label = p.label;
  if (Array.isArray(p.hiddenCols)) out.hiddenCols = p.hiddenCols.filter((c) => typeof c === "string");
  if (typeof p.sideHidden === "boolean") out.sideHidden = p.sideHidden;
  if (typeof p.navClosed === "boolean") out.navClosed = p.navClosed;
  if (typeof p.unit === "string") out.unit = p.unit;
  return out;
}
function setPrefs(context, change) {
  const next = { ...reviewData(context).prefs, ...change };
  for (const key of Object.keys(next)) if (next[key] === void 0) delete next[key];
  editReview(context, { prefs: next });
}
var themeOf = (prefs) => prefs.theme ?? (globalThis.matchMedia?.("(prefers-color-scheme: light)").matches ? "day" : "night");
function fxOf(context, rates) {
  const fx = reviewData(context).fx;
  return { code: fx.code, rates: { ...rates, ...fx.rates } };
}
function moneyNow(context, programme, rates) {
  const fx = fxOf(context, rates);
  return moneyOf(programme.currency, fx.code ? { code: fx.code, rate: fx.rates[fx.code] } : null, prefsOf(context).unit ?? "1");
}
function stateClass(key, selected, links) {
  if (!links) return "";
  if (key === selected) return " is-selected";
  if (links.keys.has(key)) return " is-linked";
  if (links.logic.has(key)) return " is-logic";
  return " is-other";
}
function viewState(extraTabs) {
  return {
    open: false,
    tab: extraTabs.find((x) => x.start)?.id ?? extraTabs[0]?.id ?? "schedule",
    lastTab: {},
    selected: null,
    history: [],
    linkedOnly: false,
    ganttLinks: false,
    search: "",
    block: "",
    zoom: "month",
    expanded: /* @__PURE__ */ new Set(),
    collapsedGroups: /* @__PURE__ */ new Set(),
    pendingScroll: null,
    firstSchedule: true,
    note: null,
    pendingCode: null,
    colsOpen: false,
    colsFocus: null,
    scheduleKey: null
  };
}

// apps/review/src/ui/review/cash-flow.ts
async function saveCash(view, save, status2) {
  const m = view.review();
  const data = m ? view.cash(m) : null;
  if (!data) return;
  const money = view.money();
  const shown3 = shownCurrency(money);
  const base = currencyCode(money);
  const name = view.project.name || "Project";
  save.disabled = true;
  status2.textContent = "Making the PDF\u2026";
  try {
    const saved = await saveCashFlowPdf(data, {
      title: `${name} - cash flow planning`,
      subtitle: `Status date ${data.status}. Works to complete ${millions(data, data.remaining)} + contingency ${millions(data, data.contingency)}. Cost to date ${millions(data, data.toDate)}. Total ${millions(data, data.total)}. Peak month ${data.peak.label}: ${millions(data, data.peak.total)}.`,
      notes: [
        "Works done: the budget of each complete task (or its complete part), spread evenly over its working days to the status date. The dates of the work done come from the programme.",
        "Works to do: the budget of each task that is not complete, spread evenly over its working days (site calendar). Contingency: " + (data.contingencyDay ? "none is spent to date; it is one amount on the day after the last works." : "phased pro rata to the works to do of each month."),
        "Cumulative: from zero, the work done, then the works and the contingency of each month. Amounts from the cost plan and the programme of the IFC model.",
        shown3.converted ? `Amounts in ${shown3.code} at 1 ${base} = ${shown3.rate} ${shown3.code} (rate set in the review). The cost plan is in ${base}.` : `Amounts in ${base}, the currency of the cost plan.`,
        `Made ${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)} in the project review.`
      ],
      fileName: `${name} - Cash Flow ${shown3.code} (${data.status}).pdf`
    });
    status2.textContent = saved ? `Saved: ${saved}` : "Not saved";
  } catch (error) {
    console.error(error);
    status2.textContent = `The PDF failed: ${error.message}`;
  } finally {
    save.disabled = false;
  }
}
function renderCashFlow(view, m) {
  const data = view.cash(m);
  if (!data) return el("div", { className: "cp-cf-empty" }, "No priced task with dates still to do: no cash flow to show.");
  const box = el("div", { className: "cp-cf" });
  const facts2 = [
    ["Cost to date", millions(data, data.toDate)],
    ["Works to complete", millions(data, data.remaining)],
    ["Contingency", millions(data, data.contingency)],
    ["Total", millions(data, data.total)],
    [`Peak month (${data.peak.label})`, millions(data, data.peak.total)],
    ["Months", String(data.rows.length)]
  ];
  box.append(el(
    "div",
    { className: "cp-cf-bar" },
    ...facts2.map(([k2, v]) => el("span", { className: "cp-cf-fact" }, el("small", {}, k2), el("b", {}, v)))
  ));
  const chart = el("div", { className: "cp-cf-chart" });
  const chartLine = el("div", { className: "cp-cf-chart is-line" });
  const theme = themeOf(view.prefs()) === "day" ? SCREEN_DAY : SCREEN;
  const draw = () => {
    const width = Math.max(640, (view.main.clientWidth || 1e3) - 32);
    chart.innerHTML = cashFlowSvg(data, { width, height: 400, theme, part: "bars" });
    chartLine.innerHTML = cashFlowSvg(data, { width, height: 280, theme, part: "line" });
  };
  draw();
  requestAnimationFrame(draw);
  box.append(chart, chartLine);
  const table = el("table", { className: "cp-cf-table" });
  table.append(el("thead", {}, el("tr", {}, ...["Month", "Works done", "Works to do", "Contingency", "Total", "Cumulative", "Main tasks in the month"].map((h) => el("th", {}, h)))));
  const tbody = el("tbody");
  const k = (v) => {
    const a = Math.abs(v);
    return a >= 1e6 ? `${data.currency}${(a / 1e6).toFixed(2)}M` : a >= 1e3 ? `${data.currency}${(a / 1e3).toFixed(a >= 1e5 ? 0 : 1)}k` : `${data.currency}${Math.round(a)}`;
  };
  for (const r of data.rows) {
    const top = r.tasks.slice(0, 3);
    tbody.append(el(
      "tr",
      {},
      el("td", {}, r.label),
      el("td", {}, r.done ? k(r.done) : ""),
      el("td", {}, r.works ? k(r.works) : ""),
      el("td", {}, r.contingency ? k(r.contingency) : ""),
      el("td", {}, el("b", {}, k(r.total))),
      el("td", {}, millions(data, r.cumulative)),
      el("td", { className: "cp-cf-tasks" }, ...top.map((t) => el("button", { type: "button", className: "cp-cf-task", title: `${t.id}: ${k(t.amount)} in ${r.label}`, onclick: () => view.select(`task:${t.id}`, { jump: true }) }, `${t.name} (${k(t.amount)})`)))
    ));
  }
  table.append(tbody);
  box.append(table);
  return box;
}

// apps/review/src/ui/review/format.ts
var DAY3 = 864e5;
var parse3 = (day) => Date.parse(`${day}T00:00:00Z`);
var short = (day) => day ? new Date(parse3(day)).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "\u2014";
var dmy = (day) => day ? `${day.slice(8, 10)}-${day.slice(5, 7)}-${day.slice(2, 4)}` : "\u2014";
var amount = (money, v) => amountText(money, shown(money, v));
var kindOf = (key) => key.slice(0, key.indexOf(":"));
var idOf2 = (key) => key.slice(key.indexOf(":") + 1);
var text = (...parts) => parts.filter(Boolean).join(" ").toLowerCase();
var TAB_OF = { task: "schedule", cost: "cost", crew: "resources", equip: "resources", mat: "resources", order: "orders" };
var WORKS_SECTION = "Construction planning";
var SECTION_INFO = {
  "Project development": { who: "Directors and investors", icon: "chart" },
  Sales: { who: "Sales team", icon: "tag" },
  "Construction planning": { who: "Technical team", icon: "crane" }
};
var KIND_LABEL = { task: "Task", cost: "Cost line", crew: "Crew", equip: "Equipment", mat: "Material", order: "Work order" };
var PHASE = { FRAME: "Frame", ENVELOPE: "Envelope", FIT_OUT: "Fit-out", SETUP: "Set-up", CLEARANCE: "Clearance" };
var ORDER = { SUBCONTRACT: "Subcontract", HIRE_ORDER: "Hire order", PURCHASE_ORDER: "Purchase order", WORK_ORDER: "Work order", VARIATION: "Variation" };
var ZOOM = { week: 84, month: 26 };
var COLUMNS = [
  { id: "wbs", label: "WBS code", icon: "\u{1F522}", width: 118 },
  { id: "start", label: "Start", icon: "\u25B6\uFE0F", width: 64 },
  { id: "end", label: "End", icon: "\u{1F3C1}", width: 64 },
  { id: "duration", label: "Duration", icon: "\u23F1\uFE0F", width: 66 },
  { id: "float", label: "Float", icon: "\u{1F6DF}", width: 40 },
  { id: "progress", label: "Progress", icon: "\u{1F4CA}", width: 74 }
];
var svgIcon = (body) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
var ICONS = {
  chart: svgIcon('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/><path d="M3 13h18"/>'),
  tag: svgIcon('<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.6"/>'),
  crane: svgIcon('<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2"/><path d="M10 21v-3h4v3"/>'),
  close: svgIcon('<path d="M11 6l-6 6 6 6"/><path d="M19 6l-6 6 6 6"/>'),
  sun: svgIcon('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  moon: svgIcon('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>'),
  panel: svgIcon('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/>'),
  open: svgIcon('<path d="M13 6l6 6-6 6"/><path d="M5 6l6 6-6 6"/>'),
  dot: svgIcon('<circle cx="12" cy="12" r="4"/>')
};
var titleOf = (title) => title?.trim() || "Project review";
function shortTitle(title) {
  const words = title.split(/\s+/).filter(Boolean);
  const first = words[0] ?? "";
  if (/^[A-Z0-9]{1,3}$/.test(first)) return first;
  return words.slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");
}

// apps/review/src/ui/gantt-print.ts
var FONT2 = "Montserrat, 'Segoe UI', system-ui, sans-serif";
var DAY4 = 864e5;
var W = 1587;
var H = 1123;
var C = {
  ink: "#111111",
  head: "#1F3A5F",
  line: "#9AA6B4",
  rule: "#D5DBE3",
  faint: "#EEF1F4",
  sum: "#DCE6F2",
  headBg: "#F3F5F8",
  month: "#8C9AAB",
  week: "#E4E8ED",
  done: "#6AA84F",
  critical: "#C0392B",
  float: "#2A9D8F",
  bar: "#2B3440",
  summary: "#1B1F24",
  link: "#4A5563",
  status: "#C0392B",
  hatch: "#AEB8C6",
  dim: "#444444"
};
var MONTHS2 = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
var KEY_MILESTONE = /\.M\d+$/;
var SUM_FILL = ["#A9C0DE", "#C5D5EA", "#DCE6F2", "#EEF3F9"];
var indent = (level) => "\u2003".repeat(level ?? 0);
var esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
var ms = (day) => Date.parse(`${day}T00:00:00Z`);
var dmy2 = (day) => {
  const d = new Date(ms(day));
  return `${String(d.getUTCDate()).padStart(2, "0")} ${MONTHS2[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}`;
};
var isDated = (t) => Boolean(t.start && t.finish);
var firstStart = (tasks) => tasks.reduce((a, t) => t.start != null && t.start < a ? t.start : a, "9999");
var lastFinish = (tasks) => tasks.reduce((a, t) => t.finish != null && t.finish > a ? t.finish : a, "0000");
function phaseOf(t) {
  if (t.milestone) return KEY_MILESTONE.test(t.id) ? { code: "~key", name: "Key milestones" } : { code: "~ms", name: "Work package milestones: completion of each package" };
  const parts = t.id.split(".");
  const name = String(t.phase ?? "Other work").replace(/^(Building|Site) - /, "");
  return { code: parts.length > 3 ? parts[2] : name, name };
}
function rowsOf(tasks, phaseOrder) {
  const groups = /* @__PURE__ */ new Map();
  for (const t of tasks) {
    const p = phaseOf(t);
    let g = groups.get(p.code);
    if (!g) groups.set(p.code, g = { ...p, tasks: [] });
    g.tasks.push(t);
  }
  const first = (g) => firstStart(g.tasks);
  const rank = (g) => g.code === "~key" ? -1 : g.code === "~ms" ? 1e6 : phaseOrder?.includes(g.code) ? phaseOrder.indexOf(g.code) : 1e5;
  const list2 = [...groups.values()].sort((a, b) => rank(a) - rank(b) || (first(a) < first(b) ? -1 : 1));
  const rows = [];
  for (const g of list2) {
    const sorted = [...g.tasks].sort((a, b) => a.start < b.start ? -1 : a.start > b.start ? 1 : a.finish < b.finish ? -1 : a.finish > b.finish ? 1 : a.id < b.id ? -1 : 1);
    rows.push({ kind: "sum", level: 0, name: g.name, code: "", tasks: sorted });
    for (const t of sorted) rows.push({ kind: "task", level: 1, task: t, title: t.name });
  }
  return rows;
}
function paginate(rows, perPage) {
  const pages = [];
  let cur = [];
  for (const r of rows) {
    if (cur.length === perPage || r.kind === "sum" && cur.length >= perPage - 2 - (r.level ?? 0)) {
      pages.push(cur);
      cur = [];
    }
    cur.push(r);
  }
  if (cur.length) pages.push(cur);
  return pages;
}
function ganttPages(tasks, { links = [], showLinks = false, statusDate = null, workingDays = null, money = (v) => String(Math.round(v)), title = "Construction programme", subtitle = "", note = "", phaseOrder = null, rows: given = null, groupedBy = null } = {}) {
  const dated = tasks.filter(isDated);
  if (!dated.length) return [];
  const rows = (given ?? rowsOf(dated, phaseOrder)).filter((r) => r.kind === "sum" || r.task.start && r.task.finish);
  rows.forEach((r, i) => r.id = i + 1);
  const perPage = 74;
  const pages = paginate(rows, perPage);
  const startDay = firstStart(dated);
  const endDay = lastFinish(dated);
  const s0 = new Date(ms(startDay));
  const e0 = new Date(ms(endDay));
  const lo = Date.UTC(s0.getUTCFullYear(), s0.getUTCMonth(), 1);
  const hi = Date.UTC(e0.getUTCFullYear(), e0.getUTCMonth() + 1, 1);
  let gap = null;
  if (statusDate) {
    const next = firstStart(dated.filter((t) => !t.milestone && t.start > statusDate));
    if (next !== "9999" && (ms(next) - ms(statusDate)) / DAY4 > 7) gap = [ms(statusDate) + DAY4, ms(next)];
  }
  const L = 18;
  const R = W - 18;
  const tableW = 0.37 * (R - L);
  const gx0 = L + tableW;
  const gx1 = R;
  const top = 78;
  const hr = 14;
  const y0 = top + 3 * hr;
  const rh = (H - y0 - 46) / perPage;
  const pxDay = (gx1 - gx0) / ((hi - lo) / DAY4);
  const X = (t) => gx0 + (t - lo) / DAY4 * pxDay;
  const cols = [
    ["Code", 0, 0.19, "start"],
    ["Task name", 0.19, 0.665, "start"],
    ["Dur.", 0.665, 0.73, "end"],
    ["Start", 0.73, 0.815, "end"],
    ["Finish", 0.815, 0.9, "end"],
    ["Budget", 0.9, 1, "end"]
  ].map(([name, a, b, anchor]) => ({ name, x0: L + a * tableW, x1: L + b * tableW, anchor }));
  const linksTo = /* @__PURE__ */ new Map();
  for (const l of links) {
    let list2 = linksTo.get(l.to);
    if (!list2) linksTo.set(l.to, list2 = []);
    list2.push(l);
  }
  return pages.map((chunk, pi) => {
    const p = [];
    const n = chunk.length;
    const yb = y0 + n * rh;
    const text2 = (x, y, s, { size = 7.2, fill = C.ink, anchor = "start", weight = 400, clip = null } = {}) => {
      p.push(`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" font-weight="${weight}" dominant-baseline="central"${clip ? ` clip-path="url(#${clip})"` : ""}>${esc(s)}</text>`);
    };
    const line = (x1, y1, x2, y2, stroke, w = 0.5, extra = "") => {
      p.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${stroke}" stroke-width="${w}"${extra}/>`);
    };
    const rect = (x, y, w, h, fill, extra = "") => {
      p.push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(0, w).toFixed(1)}" height="${h.toFixed(1)}" fill="${fill}"${extra}/>`);
    };
    const defs = [`<pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" stroke="${C.hatch}" stroke-width="1.4"/></pattern>`];
    cols.forEach((c, i) => defs.push(`<clipPath id="c${i}"><rect x="${c.x0 + 2}" y="0" width="${c.x1 - c.x0 - 4}" height="${H}"/></clipPath>`));
    text2(L, 26, title, { size: 16, weight: 700, fill: C.head });
    const sub = [subtitle, groupedBy && `grouped by: ${groupedBy.toLowerCase()}`].filter(Boolean).join(" \xB7 ");
    if (sub) text2(L, 48, sub, { size: 9.3, fill: C.dim });
    text2(R, 26, `Gantt chart, page ${pi + 1} of ${pages.length}`, { size: 10.5, fill: C.head, anchor: "end" });
    rect(L, top, R - L, 3 * hr, C.headBg, ` stroke="${C.line}" stroke-width="0.6"`);
    for (const c of cols) {
      text2(c.anchor === "end" ? c.x1 - 3 : c.x0 + 3, top + 1.5 * hr, c.name, { size: 8.2, weight: 700, fill: C.head, anchor: c.anchor });
      line(c.x0, top, c.x0, yb, C.line, 0.45);
    }
    line(gx0, top, gx0, yb, C.line, 0.7);
    for (let y = new Date(lo).getUTCFullYear(); Date.UTC(y, 0, 1) < hi; y++) {
      const a = Math.max(lo, Date.UTC(y, 0, 1));
      const b = Math.min(hi, Date.UTC(y + 1, 0, 1));
      rect(X(a), top, X(b) - X(a), hr, "none", ` stroke="${C.line}" stroke-width="0.6"`);
      text2((X(a) + X(b)) / 2, top + hr / 2, String(y), { size: 8.4, weight: 700, fill: C.head, anchor: "middle" });
    }
    for (let m = lo; m < hi; ) {
      const d = new Date(m);
      const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
      rect(X(m), top + hr, X(next) - X(m), hr, "none", ` stroke="${C.line}" stroke-width="0.5"`);
      text2((X(m) + X(next)) / 2, top + 1.5 * hr, MONTHS2[d.getUTCMonth()], { size: 7.5, fill: C.head, anchor: "middle" });
      line(X(m), y0, X(m), yb, C.month, 0.6);
      m = next;
    }
    const firstMonday = lo + (8 - new Date(lo).getUTCDay()) % 7 * DAY4;
    for (let w = firstMonday; w < hi; w += 7 * DAY4) {
      line(X(w), top + 2 * hr, X(w), yb, C.week, 0.4);
      if (X(w) + 7 * pxDay <= gx1 + 0.1) text2(X(w) + 3.5 * pxDay, top + 2.5 * hr, String(new Date(w).getUTCDate()).padStart(2, "0"), { size: 4.6, fill: "#555555", anchor: "middle" });
    }
    const pos = /* @__PURE__ */ new Map();
    chunk.forEach((r, i) => r.kind === "task" && pos.set(r.task.id, i));
    chunk.forEach((r, i) => {
      if (r.kind === "sum") rect(L, y0 + i * rh, R - L, rh, SUM_FILL[Math.min(r.level ?? 0, 3)]);
      line(L, y0 + (i + 1) * rh, gx0, y0 + (i + 1) * rh, C.rule, 0.35);
      line(gx0, y0 + (i + 1) * rh, gx1, y0 + (i + 1) * rh, C.faint, 0.3);
    });
    if (gap) {
      rect(X(gap[0]), y0, X(gap[1]) - X(gap[0]), n * rh, "url(#hatch)");
      p.push(`<text x="${((X(gap[0]) + X(gap[1])) / 2).toFixed(1)}" y="${(y0 + 6).toFixed(1)}" font-size="5.6" fill="#6B7686" text-anchor="end" transform="rotate(-90 ${((X(gap[0]) + X(gap[1])) / 2).toFixed(1)} ${(y0 + 6).toFixed(1)})" dominant-baseline="central">site closed</text>`);
    }
    const bars = [];
    chunk.forEach((r, i) => {
      const yc = y0 + (i + 0.5) * rh;
      let vals;
      let weight = 400;
      if (r.kind === "sum") {
        const s = firstStart(r.tasks);
        const f = lastFinish(r.tasks);
        const amount2 = r.tasks.reduce((a, t) => a + (t.cost?.budget ?? 0), 0);
        const wd = workingDays?.(s, f);
        vals = [r.code ?? "", indent(r.level) + r.name, wd != null ? `${wd} d` : "", dmy2(s), dmy2(f), amount2 ? money(amount2) : ""];
        weight = 700;
        const x0 = X(ms(s));
        const x1 = X(ms(f) + DAY4);
        const k = Math.min(4, (x1 - x0) / 3);
        const th = [3.2, 2.8, 2.2, 1.6][Math.min(r.level ?? 0, 3)];
        bars.push(`<path d="M${x0.toFixed(1)} ${(yc - th).toFixed(1)} H${x1.toFixed(1)} V${(yc + 3.8).toFixed(1)} L${(x1 - k).toFixed(1)} ${(yc + 0.8).toFixed(1)} H${(x0 + k).toFixed(1)} L${x0.toFixed(1)} ${(yc + 3.8).toFixed(1)} Z" fill="${(r.level ?? 0) >= 3 ? C.link : C.summary}"/>`);
      } else {
        const t = r.task;
        const amount2 = t.cost?.budget ?? 0;
        vals = [t.id.replace(/^[A-Z]+\./, ""), indent(r.level ?? 1) + (r.title ?? t.name), t.milestone ? "" : `${t.duration} d`, t.milestone ? "" : dmy2(t.start), dmy2(t.finish), amount2 ? money(amount2) : ""];
        const done = (t.completion ?? 0) >= 0.999;
        if (t.milestone) {
          const x = X(ms(t.finish) + DAY4 / 2);
          const d = 3.6;
          bars.push(`<path d="M${x.toFixed(1)} ${(yc - d).toFixed(1)} l${d} ${d} l${-d} ${d} l${-d} ${-d} Z" fill="${done ? C.summary : "#ffffff"}" stroke="${C.summary}" stroke-width="1"/>`);
          bars.push(`<text x="${(x + 6).toFixed(1)}" y="${yc.toFixed(1)}" font-size="5.9" fill="#333333" dominant-baseline="central">${esc(dmy2(t.finish).slice(0, 6))}</text>`);
        } else {
          const fill = done ? C.done : t.critical ? C.critical : C.float;
          const x0 = X(ms(t.start));
          bars.push(`<rect x="${x0.toFixed(1)}" y="${(yc - 0.27 * rh).toFixed(1)}" width="${Math.max(1, X(ms(t.finish) + DAY4) - x0).toFixed(1)}" height="${(0.54 * rh).toFixed(1)}" fill="${fill}" stroke="${C.bar}" stroke-width="0.4"/>`);
        }
        if (showLinks) for (const l of linksTo.get(t.id) ?? []) {
          const j = pos.get(l.from);
          const type = String(l.type ?? "FINISH_START");
          if (j == null || !["FINISH_START", "START_START"].includes(type)) continue;
          const q = chunk[j].task;
          if (q.milestone && KEY_MILESTONE.test(q.id)) continue;
          const xp = type === "FINISH_START" ? X(ms(q.finish) + DAY4) : X(ms(q.start));
          const xs = X(ms(t.start)) + (t.milestone ? 0.5 : 1.2) * pxDay;
          const xv = Math.max(xp + 1.2 * pxDay, xs);
          const down = i > j;
          const yp = y0 + (j + 0.5) * rh;
          const ye = down ? yc - 0.32 * rh : yc + 0.32 * rh;
          p.push(`<path d="M${xp.toFixed(1)} ${yp.toFixed(1)} H${xv.toFixed(1)} V${ye.toFixed(1)}" fill="none" stroke="${C.link}" stroke-width="0.4" opacity="0.75"/>`);
          p.push(`<path d="M${(xv - 1.4).toFixed(1)} ${(ye - (down ? 2 : -2)).toFixed(1)} L${(xv + 1.4).toFixed(1)} ${(ye - (down ? 2 : -2)).toFixed(1)} L${xv.toFixed(1)} ${ye.toFixed(1)} Z" fill="${C.link}"/>`);
        }
      }
      cols.forEach((c, ci) => text2(c.anchor === "end" ? c.x1 - 3 : c.x0 + 3, yc, vals[ci], { size: 6.8, weight, anchor: c.anchor, clip: `c${ci}` }));
    });
    p.push(...bars);
    if (statusDate) {
      const xs = X(ms(statusDate));
      line(xs, top + 2 * hr, xs, yb, C.status, 1.1, ' stroke-dasharray="5 2.5"');
      text2(xs, yb + 8, `status ${dmy2(statusDate)}`, { size: 6.6, fill: C.status, anchor: "middle" });
    }
    const ky = H - 22;
    if (note) text2(L, ky, note, { size: 7.8, fill: C.dim });
    let kx = gx0;
    for (const [label, fill] of [["Complete", C.done], ["Critical (no float)", C.critical], ["Has float", C.float]]) {
      rect(kx, ky - 4, 24, 8, fill, ` stroke="${C.bar}" stroke-width="0.4"`);
      text2(kx + 29, ky, label, { size: 7.8 });
      kx += 112;
    }
    p.push(`<path d="M${kx} ${ky - 3} h20 v6 l-3 -3 h-14 l-3 3 Z" fill="${C.summary}"/>`);
    text2(kx + 25, ky, "phase summary", { size: 7.8 });
    kx += 96;
    p.push(`<path d="M${kx + 4} ${ky - 4} l4 4 l-4 4 l-4 -4 Z" fill="${C.summary}"/>`);
    text2(kx + 12, ky, "milestone reached", { size: 7.8 });
    kx += 98;
    p.push(`<path d="M${kx + 4} ${ky - 4} l4 4 l-4 4 l-4 -4 Z" fill="#ffffff" stroke="${C.summary}" stroke-width="1"/>`);
    text2(kx + 12, ky, "milestone to come", { size: 7.8 });
    kx += 100;
    if (showLinks) {
      p.push(`<path d="M${kx} ${ky - 4} H${kx + 6} V${ky + 3}" fill="none" stroke="${C.link}" stroke-width="0.7"/><path d="M${kx + 4.6} ${ky + 1.5} L${kx + 7.4} ${ky + 1.5} L${kx + 6} ${ky + 4} Z" fill="${C.link}"/>`);
      text2(kx + 12, ky, "link between tasks", { size: 7.8 });
      kx += 100;
    }
    line(kx + 3, ky - 6, kx + 3, ky + 6, C.status, 1.1, ' stroke-dasharray="3 2"');
    text2(kx + 9, ky, "status date", { size: 7.8 });
    kx += 66;
    if (gap) {
      rect(kx, ky - 5, 14, 10, "url(#hatch)");
      text2(kx + 19, ky, "site closed", { size: 7.8 });
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT2}"><defs>${defs.join("")}</defs><rect width="100%" height="100%" fill="#ffffff"/>${p.join("")}</svg>`;
  });
}

// apps/review/src/ui/review/group.ts
function groupModes(m, grouping) {
  const out = [{ id: "programme", label: "Phase (as planned)" }, { id: "ifc", label: "Work schedule of the IFC (original nesting)" }];
  if (grouping?.length) for (const g of grouping) out.push({ id: `code:${g.parts.join(",")}`, label: g.label, parts: g.parts, none: g.none ?? "Other", place: Boolean(g.place) });
  else {
    const n = Math.max(0, ...m.tasks.map((t) => t.id.split(".").length));
    for (let i = 1; i < n; i++) {
      const values = [...new Set(m.tasks.map((t) => t.id.split(".")[i]).filter(Boolean))];
      if (values.length > 1 && values.length < m.tasks.length / 2) out.push({ id: `code:${i}`, label: `Code part ${i + 1} (${values.slice(0, 3).join(", ")}\u2026)`, parts: [i], none: "Other" });
    }
  }
  if (m.tasks.some((t) => t.package)) out.push({ id: "package", label: "Work package (cost code)" });
  return out;
}
function groupMode(m, grouping, id) {
  const modes = groupModes(m, grouping);
  return modes.find((g) => g.id === id) ?? modes[0];
}
function groupOf(t, mode) {
  if (mode.id === "package") return t.package ? { id: String(t.package), code: String(t.package), name: String(t.packageName ?? t.package) } : { id: "", code: "", name: "Milestones and work with no cost" };
  if (t.milestone) return { id: "~", code: "", name: "Milestones" };
  const parts = t.id.split(".");
  const values = (mode.parts ?? []).map((i) => parts[i]);
  return values.some((v) => v == null) ? { id: "", code: "", name: mode.none ?? null } : { id: values.join("."), code: values.join("."), name: null };
}
function groupKeys(t, mode) {
  if (mode.id === "programme") return [`b:${t.block}`, `p:${t.block}|${t.phase}`, `k:${t.block}|${t.phase}|${t.workPackage}`];
  if (mode.id === "ifc") return [`b:${t.block}`, `p:${t.block}|${t.phase}`];
  const key = `g:${mode.id}:${groupOf(t, mode).id}`;
  return [key, `${key}|${t.phase}`];
}
function commonName(list2, place = false) {
  const cut = (t) => t.name.indexOf(" - ");
  const heads = new Set(list2.map((t) => cut(t) > 0 ? t.name.slice(0, cut(t)) : null));
  const tails = new Set(list2.map((t) => cut(t) > 0 ? t.name.slice(cut(t) + 3) : t.name));
  const head = heads.size === 1 && !heads.has(null) ? [...heads][0] ?? null : null;
  const tail = tails.size === 1 ? [...tails][0] ?? null : null;
  return place ? head ?? tail : tail ?? head;
}
function titleIn(t, groupName) {
  if (groupName && t.name.startsWith(`${groupName} - `)) return t.name.slice(groupName.length + 3);
  if (groupName && t.name.endsWith(` - ${groupName}`)) return t.name.slice(0, -groupName.length - 3);
  return t.name;
}
function scheduleTree(tasks) {
  const blocks = /* @__PURE__ */ new Map();
  for (const t of tasks) {
    let block = blocks.get(t.block);
    if (!block) blocks.set(t.block, block = { id: t.block, name: t.blockName, phases: /* @__PURE__ */ new Map(), tasks: [] });
    block.tasks.push(t);
    let phase = block.phases.get(t.phase);
    if (!phase) block.phases.set(t.phase, phase = { id: t.phase, packages: /* @__PURE__ */ new Map(), tasks: [] });
    phase.tasks.push(t);
    let pkg = phase.packages.get(t.workPackage);
    if (!pkg) phase.packages.set(t.workPackage, pkg = { id: t.workPackage, tasks: [] });
    pkg.tasks.push(t);
  }
  return blocks;
}
function bounds(list2) {
  const first = list2[0];
  let start = first.start;
  let finish2 = first.finish;
  let weighted = 0;
  let duration = 0;
  for (const t of list2) {
    if (t.start < start) start = t.start;
    if (t.finish > finish2) finish2 = t.finish;
    weighted += t.completion * t.duration;
    duration += t.duration;
  }
  if (!duration) return { start, finish: finish2, done: list2.filter((t) => t.completion >= 1).length / list2.length };
  return { start, finish: finish2, done: weighted / Math.max(1, duration) };
}
function wbsUpTo(task, token) {
  if (!task?.wbs || token == null || token === "") return null;
  const parts = task.wbs.split(".");
  const i = parts.lastIndexOf(String(token));
  return i >= 0 ? parts.slice(0, i + 1).join(".") : null;
}
function packageTitle(list2) {
  const t = list2[0];
  const match = t.name.match(/^(.*) L\d{2} (.+)$/);
  if (match && match[1] === t.blockName) return match[2];
  if (t.workPackage === "INSTALL") return "Installation";
  if (t.workPackage === "DISMANTLE") return "Dismantling";
  return t.workPackage == null ? null : String(t.workPackage);
}
var taskCode = (t) => t.storey == null ? "" : `L${String(t.storey).padStart(2, "0")}`;
function taskTitle(t) {
  const match = t.name.match(/ L\d{2} (.+)$/);
  return match ? match[1] : t.name;
}
var phaseTitle = (id) => ((id != null ? PHASE[id] : null) ?? id ?? "Other work").replace(/^(Building|Site|Milestones) - /, "");
var byStart = (x, y) => x.start < y.start ? -1 : x.start > y.start ? 1 : x.finish < y.finish ? -1 : x.finish > y.finish ? 1 : 0;
function codeGroups(tasks, mode) {
  const groups = /* @__PURE__ */ new Map();
  for (const t of tasks) {
    const g = groupOf(t, mode);
    let group = groups.get(g.id);
    if (!group) groups.set(g.id, group = { ...g, tasks: [] });
    group.tasks.push(t);
  }
  const first = (g) => g.tasks.reduce((d, t) => t.start < d ? t.start : d, "9999");
  const last = (g) => g.id === "" || g.id === "~" ? 1 : 0;
  return [...groups.values()].sort((x, y) => last(x) - last(y) || (mode.id === "package" ? x.id.localeCompare(y.id) : first(x) < first(y) ? -1 : first(x) > first(y) ? 1 : 0));
}
function codeGroupName(g, mode) {
  const sameWork = !mode.place && new Set(g.tasks.map((t) => t.activityName)).size === 1 ? g.tasks[0]?.activityName ?? null : null;
  return g.name ?? commonName(g.tasks, mode.place) ?? (sameWork != null ? String(sameWork) : null) ?? g.code;
}
function phasesOf(tasks) {
  const phases = /* @__PURE__ */ new Map();
  for (const t of tasks) {
    let list2 = phases.get(t.phase);
    if (!list2) phases.set(t.phase, list2 = []);
    list2.push(t);
  }
  return phases;
}
function rootCode(m) {
  if (m.cost?.root) return m.cost.root;
  const firsts = new Set(m.tasks.map((t) => t.id.includes(".") ? t.id.split(".")[0] : ""));
  return firsts.size === 1 ? [...firsts][0] ?? "" : "";
}
function ganttRows(m, mode, scheduleName2) {
  const rows = [];
  const group = (level, name, code, tasks2) => {
    rows.push({ kind: "sum", level, name: name && name !== "null" ? name : "Other work", code: code ?? "", tasks: tasks2 });
  };
  const task = (level, t, title = null) => {
    rows.push({ kind: "task", level, task: t, title: title ?? t.name });
  };
  const tasks = m.tasks.filter((t) => t.start && t.finish);
  if (mode.id === "programme" || mode.id === "ifc") {
    for (const block of scheduleTree(tasks).values()) {
      group(0, block.name, String(block.id).replace(/^[A-Z]+\./, ""), block.tasks);
      for (const phase of block.phases.values()) {
        const own = phase.id === block.name || phase.id == null;
        if (!own) group(1, phaseTitle(phase.id), phase.tasks[0].id.split(".").slice(1, 3).join("."), phase.tasks);
        const d = own ? 1 : 2;
        if (mode.id === "ifc" || own) {
          for (const t of phase.tasks) task(d, t);
          continue;
        }
        for (const pkg of phase.packages.values()) {
          if (pkg.tasks.length === 1) {
            task(d, pkg.tasks[0]);
            continue;
          }
          const name = packageTitle(pkg.tasks);
          if (!name || name === "null") {
            for (const t of pkg.tasks) task(d, t);
            continue;
          }
          group(d, name, "", pkg.tasks);
          for (const t of pkg.tasks) task(d + 1, t, titleIn(t, name));
        }
      }
    }
  } else {
    for (const g of codeGroups(tasks, mode)) {
      const name = codeGroupName(g, mode);
      if (g.tasks.length === 1) {
        task(0, g.tasks[0]);
        continue;
      }
      group(0, name, g.code, g.tasks);
      const phases = phasesOf(g.tasks);
      for (const [phase, list2] of phases) {
        if (phases.size > 1) group(1, phaseTitle(phase), "", list2);
        for (const t of [...list2].sort(byStart)) task(phases.size > 1 ? 2 : 1, t, titleIn(t, name));
      }
    }
  }
  for (const r of rows) r.level = (r.level ?? 0) + 1;
  rows.unshift({ kind: "sum", level: 0, name: scheduleName2, code: rootCode(m), tasks });
  return rows;
}

// apps/review/src/ui/review/timeline.ts
function axis(view, m) {
  const label = parseFloat(getComputedStyle(view.root).getPropertyValue("--rv-label")) || 260;
  const width = view.main.clientWidth || 900;
  const tail = 64;
  const pxWeek = view.ui.zoom === "fit" ? Math.max(1.5, (width - label - tail - 16) / m.weeks.length) : ZOOM[view.ui.zoom];
  const pxDay = pxWeek / 7;
  const origin = parse3(m.weeks[0]);
  const x = (day) => (parse3(day) - origin) / DAY3 * pxDay;
  const xMs = (ms2) => (ms2 - origin) / DAY3 * pxDay;
  return { label, tail, pxWeek, pxDay, origin, x, xMs, span: m.weeks.length * pxWeek };
}
var markerDay = (m) => m.today ? parse3(m.today) : null;
function labelGrip(view) {
  const grip = el("i", { className: "cp-rv-label-grip", title: "Drag to resize the columns. Double-click: default width." });
  grip.addEventListener("dblclick", (e) => {
    e.stopPropagation();
    view.setPrefs({ label: void 0 });
  });
  grip.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    event.stopPropagation();
    grip.setPointerCapture(event.pointerId);
    const startX = event.clientX;
    const startW = parseFloat(getComputedStyle(view.root).getPropertyValue("--rv-label")) || 600;
    let width = null;
    const move = (e) => {
      width = Math.round(Math.max(380, Math.min(view.main.clientWidth - 120, startW + e.clientX - startX)));
      view.root.style.setProperty("--rv-label", `${width}px`);
    };
    const up = () => {
      grip.removeEventListener("pointermove", move);
      grip.removeEventListener("pointerup", up);
      if (width != null) view.setPrefs({ label: width });
    };
    grip.addEventListener("pointermove", move);
    grip.addEventListener("pointerup", up);
  });
  return grip;
}
function timeHeader(view, m, a, { dated = false } = {}) {
  const months = el("div", { className: "cp-rv-months", style: { width: `${a.span}px` } });
  let current = "";
  const every = Math.max(1, Math.ceil(46 / (a.pxWeek * 4.35)));
  let count = -1;
  m.weeks.forEach((w, i) => {
    const month = w.slice(0, 7);
    if (month !== current) {
      current = month;
      count++;
      if (count % every) return;
      const d = new Date(parse3(w));
      months.append(el("span", { style: { left: `${i * a.pxWeek}px` } }, d.toLocaleDateString("en-GB", { month: "short", year: a.pxWeek > 20 || every > 1 || d.getUTCMonth() === 0 ? "2-digit" : void 0, timeZone: "UTC" })));
    }
  });
  const weeks = el("div", { className: "cp-rv-weeks", style: { width: `${a.span}px` } });
  if (a.pxWeek >= 40) m.weeks.forEach((w, i) => weeks.append(el("span", { style: { left: `${i * a.pxWeek}px`, width: `${a.pxWeek}px` } }, short(w))));
  const legend = "Baseline (thin) \xB7 live (bar) \xB7 today";
  const label = dated ? el(
    "div",
    { className: "cp-rv-label cp-rv-colhead", title: legend },
    el("span", { className: "cp-rv-col is-wbs" }, "WBS code"),
    el("span", { className: "cp-rv-name" }, el("span", { className: "cp-rv-title" }, "Task")),
    el("span", { className: "cp-rv-when is-start" }, "Start"),
    el("span", { className: "cp-rv-when is-end" }, "End"),
    el("span", { className: "cp-rv-col is-duration", title: "Duration, working days" }, "Duration"),
    el("span", { className: "cp-rv-col is-float", title: "Total float, working days" }, "Float"),
    el("span", { className: "cp-rv-col is-progress" }, "Progress"),
    labelGrip(view)
  ) : el("div", { className: "cp-rv-label" }, el("small", {}, legend));
  const at2 = markerDay(m);
  const track = el("div", { className: "cp-rv-track", style: { width: `${a.span}px` } }, months, weeks);
  if (at2 != null) track.append(el("em", { className: "cp-rv-today", style: { left: `${a.xMs(at2)}px` } }));
  return el("div", { className: "cp-rv-row cp-rv-axis" }, label, track);
}
function gridLines(m, a) {
  const layer = el("div", { className: "cp-rv-grid", style: { left: `${a.label}px`, width: `${a.span}px` } });
  let current = "";
  m.weeks.forEach((w, i) => {
    if (w.slice(0, 7) !== current) {
      current = w.slice(0, 7);
      layer.append(el("i", { style: { left: `${i * a.pxWeek}px` } }));
    }
  });
  const at2 = markerDay(m);
  if (at2 != null) layer.append(el("em", { className: "", style: { left: `${a.xMs(at2)}px` } }));
  return layer;
}

// apps/review/src/ui/review/schedule.ts
var modeOf = (view, m) => groupMode(m, view.project.grouping, view.prefs().groupBy ?? "programme");
var scheduleName = (view) => view.programme.schedule ?? "Construction programme";
var matches = (view, haystack) => !view.ui.search || haystack.includes(view.ui.search.toLowerCase());
var visible = (view, key, links) => !view.ui.linkedOnly || !links || key === view.ui.selected || links.keys.has(key) || links.logic.has(key);
var taskMatches = (view, t) => matches(view, text(t.id, t.name, t.wbs, t.trade, t.workPackage));
function columns(view, { wbs = "", start, finish: finish2, duration = view.workingDays(start, finish2), float = null, done = 0, critical = false, milestone = false }) {
  if (milestone) return [
    el("span", { className: "cp-rv-col is-wbs", title: wbs }, wbs ? el("code", {}, wbs) : ""),
    el("span", { className: "cp-rv-when is-start" }, ""),
    el("span", { className: "cp-rv-when is-end" }, dmy(finish2)),
    el("span", { className: "cp-rv-col is-duration is-mile", title: "Milestone: a date, no duration" }, "\u25C6"),
    el("span", { className: "cp-rv-col is-float" }, ""),
    el("span", { className: `cp-rv-col is-progress is-text${done >= 1 ? " is-done" : ""}` }, done >= 1 ? "Reached" : "To come")
  ];
  return [
    el("span", { className: "cp-rv-col is-wbs", title: wbs }, wbs ? el("code", {}, wbs) : ""),
    el("span", { className: "cp-rv-when is-start" }, dmy(start)),
    el("span", { className: "cp-rv-when is-end" }, dmy(finish2)),
    el("span", { className: "cp-rv-col is-duration", title: duration == null ? "" : `${duration} working days` }, duration == null ? "" : `${duration}d`),
    el("span", { className: `cp-rv-col is-float${critical ? " is-critical" : ""}`, title: critical ? "Critical: no float" : "" }, float == null ? "" : `${float}d`),
    el(
      "span",
      { className: `cp-rv-col is-progress${done >= 1 ? " is-done" : ""}` },
      el("i", {}, el("b", { style: { width: `${Math.round(done * 100)}%` } })),
      `${Math.round(done * 100)}%`
    )
  ];
}
function nameCell(depth, { twist, code = null, title, meta = null }) {
  return el(
    "span",
    { className: "cp-rv-name", style: { paddingLeft: `${depth * 14}px` } },
    el(
      "span",
      { className: "cp-rv-line" },
      twist,
      code ? el("code", {}, code) : null,
      el("span", { className: "cp-rv-title" }, title)
    ),
    meta ? el("small", {}, meta) : null
  );
}
function taskRow(view, t, a, links, depth = 1, title = null) {
  const state = stateClass(t.key, view.ui.selected, links);
  if (t.milestone) {
    const reached = t.completion >= 1;
    const cols2 = columns(view, { wbs: t.id, finish: t.finish, done: t.completion, milestone: true });
    const tip = `Milestone: ${t.name}
${dmy(t.finish)} \xB7 ${reached ? "reached" : "to come"}`;
    return el(
      "div",
      { className: `cp-rv-row cp-rv-task is-milestone${state}`, dataset: { key: t.key }, onclick: () => view.select(t.key) },
      el(
        "div",
        { className: "cp-rv-label", title: tip },
        cols2[0],
        nameCell(depth, { twist: el("i", { className: "cp-rv-twist cp-rv-mile" }, "\u25C6"), title: title ?? taskTitle(t) }),
        ...cols2.slice(1)
      ),
      el(
        "div",
        { className: "cp-rv-track", style: { width: `${a.span}px` } },
        el("i", { className: `cp-rv-diamond${reached ? " done" : ""}`, style: { left: `${a.x(t.finish) + a.pxDay / 2}px` }, title: tip }),
        el("span", { className: "cp-rv-bar-label", style: { left: `${a.x(t.finish) + a.pxDay / 2 + 11}px` } }, short(t.finish))
      )
    );
  }
  const money = view.money();
  const w = (from, to) => Math.max(3, a.x(to) - a.x(from) + a.pxDay);
  const cls = ["live", t.critical ? "critical" : "", t.slip > 0 ? "late" : "", t.completion >= 1 ? "done" : ""].filter(Boolean).join(" ");
  const cols = columns(view, { wbs: t.id, start: t.start, finish: t.finish, duration: t.duration ?? void 0, float: t.float, done: t.completion, critical: t.critical });
  return el(
    "div",
    { className: `cp-rv-row cp-rv-task${state}`, dataset: { key: t.key }, onclick: () => view.select(t.key) },
    el(
      "div",
      { className: "cp-rv-label", title: `${t.name}${t.wbs ? `
Cost WBS ${t.wbs}` : ""}${t.slip > 0 ? `
${t.slip} days late` : ""}` },
      cols[0],
      nameCell(depth, { twist: el("i", { className: "cp-rv-twist" }), code: taskCode(t), title: title ?? taskTitle(t) }),
      ...cols.slice(1)
    ),
    el(
      "div",
      { className: "cp-rv-track", style: { width: `${a.span}px` } },
      el("i", { className: "cp-rv-base", style: { left: `${a.x(t.baselineStart)}px`, width: `${w(t.baselineStart, t.baselineFinish)}px` } }),
      el(
        "i",
        { className: `cp-rv-bar ${cls}`, style: { left: `${a.x(t.start)}px`, width: `${w(t.start, t.finish)}px` }, title: `${t.name}
Live ${dmy(t.start)} \u2013 ${dmy(t.finish)} \xB7 baseline ${dmy(t.baselineStart)} \u2013 ${dmy(t.baselineFinish)}
${t.trade} \xB7 ${t.equipment.join(", ") || "no lifting"}
${t.wbs} \xB7 budget ${amount(money, t.cost?.budget)}` },
        el("b", { style: { width: `${t.completion * 100}%` } })
      ),
      t.cost ? el("span", { className: "cp-rv-bar-label", style: { left: `${a.x(t.finish) + a.pxDay + 4}px` } }, amount(money, t.cost.budget)) : null
    )
  );
}
function linkLayer(view, wrap, m, a) {
  if (!wrap.isConnected) return;
  const head = wrap.querySelector(".cp-rv-axis .cp-rv-track");
  const left = head ? head.offsetLeft : a.label;
  const grid = wrap.querySelector(":scope > .cp-rv-grid");
  if (grid) grid.style.left = `${left}px`;
  wrap.querySelector(":scope > svg.cp-rv-links")?.remove();
  if (!view.ui.ganttLinks) return;
  const byId = new Map(m.tasks.map((t) => [t.id, t]));
  const rowY = /* @__PURE__ */ new Map();
  for (const row of wrap.querySelectorAll(":scope > .cp-rv-task[data-key]")) rowY.set(row.dataset.key ?? "", row.offsetTop + row.offsetHeight / 2);
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "cp-rv-links");
  Object.assign(svg.style, { left: `${left}px`, width: `${a.span}px`, height: `${wrap.scrollHeight}px` });
  const paths = [];
  for (const l of view.programme.links) {
    const type = String(l.type ?? "FINISH_START");
    if (!["FINISH_START", "START_START"].includes(type)) continue;
    const p = byId.get(l.from);
    const s = byId.get(l.to);
    if (!p || !s || !p.start || !s.start) continue;
    const yp = rowY.get(p.key);
    const ys = rowY.get(s.key);
    if (yp == null || ys == null) continue;
    const xp = type === "FINISH_START" ? a.x(p.finish) + a.pxDay : a.x(p.start);
    const xs = a.x(s.start) + (s.milestone ? a.pxDay / 2 : Math.min(6, a.pxDay));
    const xv = Math.max(xp + 4, xs);
    const down = ys > yp;
    const ye = ys + (down ? -7 : 7);
    paths.push(
      `<path d="M${xp.toFixed(1)} ${yp.toFixed(1)} H${xv.toFixed(1)} V${ye.toFixed(1)}"/>`,
      `<path class="tip" d="M${(xv - 3).toFixed(1)} ${(ye - (down ? 4 : -4)).toFixed(1)} L${(xv + 3).toFixed(1)} ${(ye - (down ? 4 : -4)).toFixed(1)} L${xv.toFixed(1)} ${ye.toFixed(1)} Z"/>`
    );
  }
  svg.innerHTML = paths.join("");
  wrap.append(svg);
}
function renderSchedule(view, m, links) {
  const { ui } = view;
  const a = axis(view, m);
  const wrap = el("div", { className: "cp-rv-sheet is-dated", style: { width: `${a.label + a.span + a.tail}px` } });
  wrap.append(timeHeader(view, m, a, { dated: true }), gridLines(m, a));
  const tasks = m.tasks.filter((t) => (!ui.block || t.block === ui.block) && taskMatches(view, t) && visible(view, t.key, links));
  const summary = (start, finish2, done2) => el("i", {
    className: "cp-rv-summary",
    style: { left: `${a.x(start)}px`, width: `${Math.max(3, a.x(finish2) - a.x(start) + a.pxDay)}px` }
  }, el("b", { style: { width: `${done2 * 100}%` } }));
  const row = (t, depth = 1, title = null) => taskRow(view, t, a, links, depth + 1, title);
  const branch = (key, level, code, title, list2, costKey, shownCode = null) => {
    const depth = level + 1;
    const open = !ui.collapsedGroups.has(key) || Boolean(ui.search);
    const { start, finish: finish2, done: done2 } = bounds(list2);
    const cols = columns(view, { wbs: shownCode ?? (/^[\w-]+(\.[\w-]+)+$/.test(code ?? "") ? code ?? "" : ""), start, finish: finish2, done: done2 });
    wrap.append(el(
      "div",
      { className: `cp-rv-row cp-rv-group${costKey ? stateClass(`cost:${costKey}`, ui.selected, links) : ""}` },
      el(
        "div",
        {
          className: "cp-rv-label",
          onclick: () => {
            if (ui.collapsedGroups.has(key)) ui.collapsedGroups.delete(key);
            else ui.collapsedGroups.add(key);
            view.renderMain(view.review());
          }
        },
        cols[0],
        nameCell(depth, {
          twist: el("i", { className: "cp-rv-twist" }, open ? "\u25BE" : "\u25B8"),
          title: `${title && title !== "null" ? title : "Other work"} (${list2.length})`
        }),
        ...cols.slice(1)
      ),
      el("div", { className: "cp-rv-track", style: { width: `${a.span}px` } }, summary(start, finish2, done2))
    ));
    return open;
  };
  const done = () => {
    requestAnimationFrame(() => linkLayer(view, wrap, m, a));
    return wrap;
  };
  const root = rootCode(m);
  if (tasks.length && !branch("root", -1, root, scheduleName(view), tasks, null, root)) return done();
  const mode = modeOf(view, m);
  if (mode.id !== "programme" && mode.id !== "ifc") {
    for (const g of codeGroups(tasks, mode)) {
      const name = codeGroupName(g, mode);
      const key = `g:${mode.id}:${g.id}`;
      if (g.tasks.length === 1) {
        wrap.append(row(g.tasks[0], 0));
        continue;
      }
      if (!branch(key, 0, g.code, name, g.tasks, null, g.code)) continue;
      const phases = phasesOf(g.tasks);
      for (const [phase, list2] of phases) {
        if (phases.size > 1 && !branch(`${key}|${phase}`, 1, "", phaseTitle(phase), list2, null)) continue;
        for (const t of [...list2].sort(byStart)) wrap.append(row(t, phases.size > 1 ? 2 : 1, titleIn(t, name)));
      }
    }
  } else for (const block of scheduleTree(tasks).values()) {
    if (!branch(`b:${block.id}`, 0, block.id, block.name, block.tasks, wbsUpTo(block.tasks[0], block.id))) continue;
    for (const phase of block.phases.values()) {
      const phaseName = (phase.id != null ? PHASE[phase.id] : null) ?? phase.id ?? "Other work";
      const own = phase.id === block.name;
      if (!own && !branch(`p:${block.id}|${phase.id}`, 1, phase.id, phaseName, phase.tasks, wbsUpTo(phase.tasks[0], phase.id))) continue;
      const d = own ? 1 : 2;
      if (mode.id === "ifc" || own) {
        for (const t of phase.tasks) wrap.append(row(t, d));
        continue;
      }
      for (const pkg of phase.packages.values()) {
        const name = packageTitle(pkg.tasks);
        if (!name || name === "null") {
          for (const t of pkg.tasks) wrap.append(row(t, d));
          continue;
        }
        if (!branch(`k:${block.id}|${phase.id}|${pkg.id}`, d, String(pkg.id), name, pkg.tasks, wbsUpTo(pkg.tasks[0], pkg.id))) continue;
        for (const t of pkg.tasks) wrap.append(row(t, d + 1));
      }
    }
  }
  if (!tasks.length) wrap.append(el("p", { className: "cp-muted cp-rv-empty" }, "No task matches."));
  return done();
}
function ganttSvgPages(view) {
  const m = view.review();
  if (!m?.tasks.length) return [];
  const { programme, project } = view;
  const money = view.money();
  const statusDate = programme.statusDate;
  const handover = m.tasks.filter((t) => t.milestone && /handover/i.test(t.name)).map((t) => t.finish).sort().pop();
  const cur = shownCurrency(money);
  const mode = modeOf(view, m);
  return ganttPages(m.tasks, {
    rows: ganttRows(m, mode, scheduleName(view)),
    groupedBy: mode.label,
    links: programme.links,
    showLinks: view.ui.ganttLinks,
    statusDate,
    workingDays: view.workingDays,
    money: (v) => amountText(money, shown(money, v), { unit: "k" }),
    phaseOrder: project.gantt?.phases ?? null,
    title: `${(project.name || "Project").toUpperCase()} \xB7 CONSTRUCTION PROGRAMME (GANTT CHART)`,
    subtitle: [statusDate && `status date ${short(statusDate)} ${statusDate.slice(0, 4)}`, handover && `handover ${short(handover)} ${handover.slice(0, 4)}`, project.gantt?.calendar ?? "Dur. = working days of the site calendar"].filter(Boolean).join(" \xB7 "),
    note: `Budget = cost plan amount of the task, ${cur.code}${cur.converted ? ` at 1 ${currencyCode(money)} = ${cur.rate} ${cur.code}` : ""}. Made ${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)} in the project review.`
  });
}
async function saveGantt(view, save, status2) {
  save.disabled = true;
  status2.textContent = "Making the PDF\u2026";
  try {
    const pages = ganttSvgPages(view);
    if (!pages.length) throw new Error("no task with dates");
    const images = [];
    for (const [i, svg] of pages.entries()) {
      status2.textContent = `Making the PDF\u2026 page ${i + 1} of ${pages.length}`;
      images.push(await svgToJpeg(svg, 3));
    }
    const title = `${view.project.name || "Project"} - Construction Schedule (Gantt)`;
    const name = await savePdf(jpegPagesPdf(images, { title }), `${title}${view.ui.ganttLinks ? " with links" : ""}.pdf`);
    status2.textContent = name ? `Saved: ${name}` : "Not saved";
  } catch (error) {
    console.error(error);
    status2.textContent = `The PDF failed: ${error.message}`;
  } finally {
    save.disabled = false;
  }
}

// apps/review/src/ui/review/cost.ts
function renderCost(view, m, links) {
  const cost = m.cost;
  if (!cost) return el("p", { className: "cp-muted cp-rv-empty" }, "No cost plan.");
  const { ui } = view;
  const money = view.money();
  const total = cost.total;
  const wrap = el("div", { className: "cp-rv-cost" });
  wrap.append(el(
    "div",
    { className: "cp-rv-cost-row head" },
    el("span", {}, "WBS"),
    el("span", {}, "Budget"),
    el("span", {}, "Committed"),
    el("span", {}, "Spent"),
    el("span", {}, "Forecast"),
    el("span", {}, "Variance"),
    el("span", {}, "Spent \xB7 committed of budget")
  ));
  const matches2 = (haystack) => !ui.search || haystack.includes(ui.search.toLowerCase());
  const filtering = Boolean(ui.search) || Boolean(ui.block);
  const blockOk = (code) => !ui.block || !code.startsWith(`${cost.root}.01.`) || code.split(".").length < 3 || code.split(".")[2] === ui.block;
  const subtreeMatch = /* @__PURE__ */ new Map();
  const anyMatch = (code) => {
    const known2 = subtreeMatch.get(code);
    if (known2 !== void 0) return known2;
    const row = cost.row(code);
    const ok = blockOk(code) && (matches2(text(code, row?.name)) || (row?.children ?? []).some(anyMatch));
    subtreeMatch.set(code, ok);
    return ok;
  };
  const add2 = (code) => {
    const r = cost.row(code);
    if (!r || !blockOk(code)) return;
    if (filtering && !anyMatch(code)) return;
    const key = `cost:${code}`;
    if (visible(view, key, links)) {
      const open = ui.expanded.has(code) || Boolean(ui.search) && !r.leaf;
      const pct = (v) => `${Math.max(0, Math.min(100, v / Math.max(1, r.budget) * 100))}%`;
      wrap.append(el(
        "div",
        { className: `cp-rv-cost-row${stateClass(key, ui.selected, links)}${r.over ? " over" : ""}${r.leaf ? "" : " branch"}${open ? " open" : ""}`, dataset: { key }, onclick: () => view.select(key) },
        el(
          "span",
          { style: { paddingLeft: `${Math.max(0, r.level - 1) * 12}px` } },
          r.leaf ? el("i", { className: "cp-rv-twist" }) : el("i", {
            className: "cp-rv-twist",
            title: open ? "Close" : "Open",
            onclick: (e) => {
              e.stopPropagation();
              if (ui.expanded.has(code)) ui.expanded.delete(code);
              else ui.expanded.add(code);
              view.renderMain(view.review());
            }
          }, open ? "\u25BE" : "\u25B8"),
          el("code", {}, code.split(".").slice(-1)[0]),
          ` ${r.name}`,
          r.task ? el("small", { className: "cp-rv-tag" }, "task") : null,
          r.lineType && r.lineType !== "SUMMARY" && r.lineType !== "WORKS" ? el("small", { className: "cp-rv-tag" }, String(r.lineType).toLowerCase()) : null
        ),
        el("span", {}, amount(money, r.budget)),
        el("span", {}, amount(money, r.committed)),
        el("span", {}, amount(money, r.actual)),
        el("span", {}, amount(money, r.forecast)),
        el("span", { className: r.variance < 0 ? "neg" : r.variance > 0 ? "pos" : "" }, amount(money, r.variance)),
        el(
          "span",
          { className: "cp-rv-meter", title: `Spent ${amount(money, r.actual)} \xB7 committed ${amount(money, r.committed)} \xB7 budget ${amount(money, r.budget)}` },
          el("i", { className: "committed", style: { width: pct(r.committed) } }),
          el("i", { className: "spent", style: { width: pct(r.actual) } }),
          r.headroom < 0 ? el("i", { className: "overrun" }) : null
        )
      ));
      if (!open) return;
    }
    for (const child of r.children) add2(child);
  };
  for (const section of cost.row(cost.root)?.children ?? []) add2(section);
  if (total) wrap.append(el(
    "div",
    { className: "cp-rv-cost-row total" },
    el("span", {}, `Total \xB7 contingency left ${amount(money, cost.contingency?.remaining)}`),
    el("span", {}, amount(money, total.budget)),
    el("span", {}, amount(money, total.committed)),
    el("span", {}, amount(money, total.actual)),
    el("span", {}, amount(money, total.forecast)),
    el("span", { className: total.variance < 0 ? "neg" : "pos" }, amount(money, total.variance)),
    el("span", {})
  ));
  return wrap;
}

// apps/review/src/ui/review/head.ts
function navItem(iconName, label, props) {
  const icon = el("span", { className: "cp-nav-icon", "aria-hidden": "true" });
  icon.innerHTML = ICONS[iconName] ?? ICONS.dot ?? "";
  return el("button", { type: "button", ...props }, icon, el("span", { className: "cp-nav-text" }, label));
}
function renderNav(view, sections, section, tabList, { home, controls, day }) {
  const { ui, nav } = view;
  nav.hidden = false;
  const prefs = view.prefs();
  const closed = Boolean(prefs.navClosed);
  const switchItem = (label, iconName, onclick, { on = false, title = "", cls = "" } = {}) => navItem(iconName, label, {
    className: `cp-nav-item${cls ? ` ${cls}` : ""}${on ? " is-on" : ""}`,
    title: closed ? title || label : title,
    "aria-pressed": cls ? String(on) : null,
    onclick
  });
  nav.replaceChildren(
    el(
      "button",
      { type: "button", className: `cp-nav-brand${home && ui.tab === home ? " is-on" : ""}`, title: "Dashboard", "aria-current": home && ui.tab === home ? "page" : null, onclick: () => {
        if (!home || ui.tab === home) return;
        ui.tab = home;
        view.render();
      } },
      el("b", { className: "cp-nav-short", "aria-hidden": "true" }, shortTitle(view.title)),
      el("b", { className: "cp-nav-text" }, view.title)
    ),
    ...sections.map((name) => {
      const on = name === section;
      return navItem(SECTION_INFO[name]?.icon ?? "dot", name, {
        className: `cp-nav-item${on ? " is-on" : ""}`,
        title: closed ? name : "",
        "aria-current": on ? "page" : null,
        onclick: () => {
          if (on) return;
          ui.tab = ui.lastTab[name] ?? tabList.find((x) => x.section === name && x.id !== home)?.id ?? ui.tab;
          if (ui.selected) ui.pendingScroll = ui.selected;
          view.render();
        }
      });
    }),
    el("span", { className: "cp-review-spacer" }),
    ...controls.length ? [el("div", { className: "cp-nav-foot cp-nav-text" }, ...controls)] : [],
    switchItem(day ? "Night mode" : "Day mode", day ? "moon" : "sun", () => view.setPrefs({ theme: day ? "night" : "day" }), { title: day ? "Change to night mode" : "Change to day mode" }),
    switchItem("Details panel", "panel", () => view.setPrefs({ sideHidden: !prefs.sideHidden }), { on: !prefs.sideHidden, cls: "is-switch", title: "Show or hide the details panel at the right" }),
    navItem(closed ? "open" : "close", "Collapse", { className: "cp-nav-item cp-nav-toggle", title: closed ? "Expand the side bar" : "Collapse the side bar", "aria-expanded": String(!closed), onclick: () => view.setPrefs({ navClosed: !prefs.navClosed }) })
  );
}
function columnsMenu(view) {
  const { ui } = view;
  const hidden = new Set(view.prefs().hiddenCols ?? []);
  const panel = el(
    "div",
    { className: "cp-rv-cols-panel", hidden: true, role: "group", "aria-label": "Columns to show" },
    el("b", { className: "cp-rv-cols-head" }, "Which columns do you want to see?")
  );
  const button = el(
    "button",
    { type: "button", className: "cp-review-icon cp-rv-cols-btn", "aria-expanded": "false", title: "Show or hide the columns of the list" },
    el("span", { "aria-hidden": "true" }, "\u25A6 "),
    "Columns"
  );
  const setOpen = (open) => {
    ui.colsOpen = open;
    panel.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    button.classList.toggle("is-on", open);
  };
  button.onclick = () => setOpen(panel.hidden);
  const apply = (focus2) => {
    ui.colsFocus = focus2;
    view.setPrefs({ hiddenCols: [...hidden] });
  };
  let focus = null;
  for (const c of COLUMNS) {
    const on = !hidden.has(c.id);
    const node = el(
      "button",
      {
        type: "button",
        className: "cp-rv-cols-item",
        role: "switch",
        "aria-checked": String(on),
        onclick: () => {
          if (hidden.has(c.id)) hidden.delete(c.id);
          else hidden.add(c.id);
          apply(c.id);
        }
      },
      el("span", { className: "cp-rv-cols-icon", "aria-hidden": "true" }, c.icon),
      el("span", { className: "cp-rv-cols-name" }, c.label),
      el("span", { className: "cp-rv-cols-word" }, on ? "Shown" : "Hidden"),
      el("i", { className: "cp-rv-cols-knob", "aria-hidden": "true" })
    );
    if (ui.colsFocus === c.id) focus = node;
    panel.append(node);
  }
  const all = el("button", {
    type: "button",
    className: "cp-rv-cols-all",
    disabled: hidden.size === 0,
    onclick: () => {
      hidden.clear();
      apply("all");
    }
  }, "Show all columns");
  if (ui.colsFocus === "all") focus = hidden.size ? all : button;
  panel.append(all);
  button.classList.toggle("has-hidden", hidden.size > 0);
  setOpen(ui.colsOpen);
  ui.colsFocus = null;
  const wrap = el("span", { className: "cp-rv-cols" }, button, panel);
  wrap.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || panel.hidden) return;
    event.preventDefault();
    event.stopPropagation();
    setOpen(false);
    button.focus();
  });
  return { wrap, focus };
}
async function saveProgress(view) {
  if (!view.progress) return;
  try {
    const done = await view.progress.save();
    const count = Number(done?.tasks);
    view.ui.note = done ? `Saved: ${done.tasks} task${count > 1 ? "s" : ""} written in ${done.name}.` : null;
  } catch (error) {
    console.error(error);
    view.ui.note = `The file was not saved: ${error.message}`;
  }
  view.render();
}
function currencyBox(view, base) {
  const { ui } = view;
  const fx = view.fx();
  const rateText = (r) => r != null && r > 0 ? String(Number(r.toPrecision(6))) : "";
  const codeInput = el("input", { className: "cp-fx-code", list: "cp-fx-codes", value: fx.code ?? base, maxlength: "3", title: `Currency to show the amounts in (${base} = the cost plan)`, "aria-label": "Currency" });
  const rateInput = el("input", { className: "cp-fx-rate", type: "number", min: "0", step: "any", value: fx.code ? rateText(fx.rates[fx.code]) : 1, disabled: !fx.code, title: `Units of the currency for 1 ${base}`, "aria-label": "Exchange rate" });
  const note = el("span", { className: "cp-fx-note" });
  const set = () => {
    const code = codeInput.value.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(code)) {
      note.textContent = "Type a 3-letter code";
      return;
    }
    const rate = Number(rateInput.value);
    const rates = { ...view.fx().rates };
    if (code !== base && rate > 0) rates[code] = rate;
    if (code !== base && !((rates[code] ?? 0) > 0)) {
      rateInput.disabled = false;
      rateInput.value = "";
      note.textContent = `Type the rate: ${code} for 1 ${base}`;
      rateInput.focus();
      ui.pendingCode = code;
      return;
    }
    ui.pendingCode = null;
    view.setFx({ code: code === base ? null : code, rates });
  };
  codeInput.addEventListener("change", () => {
    const code = codeInput.value.trim().toUpperCase();
    rateInput.value = code === base ? "1" : rateText(view.fx().rates[code]);
    set();
  });
  rateInput.addEventListener("change", () => {
    if (ui.pendingCode) codeInput.value = ui.pendingCode;
    set();
  });
  return el(
    "span",
    { className: "cp-fx", title: "The currency of all the amounts in the review and in the PDF" },
    el("small", {}, "Currency"),
    codeInput,
    el("small", {}, `1 ${base} =`),
    rateInput,
    note,
    el("datalist", { id: "cp-fx-codes" }, ...knownCodes().map((c) => el("option", { value: c })))
  );
}
function renderHead(view, m) {
  const { ui, head, extraTabs } = view;
  const prefs = view.prefs();
  const money = view.money();
  head.replaceChildren();
  const zoom = el(
    "div",
    { className: "cp-review-seg", title: "Time scale" },
    ...[["week", "Weeks"], ["month", "Months"], ["fit", "Fit"]].map(([id, label]) => el("button", {
      type: "button",
      className: ui.zoom === id ? "is-on" : "",
      onclick: () => {
        ui.zoom = id;
        ui.pendingScroll = ui.selected ?? "today";
        view.render();
      }
    }, label))
  );
  const tab = (id, label, count) => el("button", {
    type: "button",
    className: `cp-review-tab${ui.tab === id ? " is-on" : ""}`,
    onclick: () => {
      ui.tab = id;
      if (ui.selected) ui.pendingScroll = ui.selected;
      view.render();
    }
  }, label, count != null ? el("small", {}, String(count)) : null);
  const links = ui.selected ? m.links(ui.selected) : null;
  const linkedCount = (kinds) => links ? [...links.keys].filter((k) => kinds.includes(kindOf(k))).length : null;
  const search = el("input", { type: "search", placeholder: "Type to find a task, a code, a crew\u2026", value: ui.search, className: "cp-review-search" });
  search.addEventListener("input", () => {
    ui.search = search.value;
    view.renderMain(view.review());
  });
  const blocks = [...new Set(m.tasks.map((t) => t.block))];
  const blockSelect = el(
    "select",
    { className: "cp-review-select", title: "Block" },
    el("option", { value: "" }, "Whole project"),
    ...blocks.map((b) => el("option", { value: b, selected: ui.block === b }, m.tasks.find((t) => t.block === b)?.blockName ?? b))
  );
  blockSelect.addEventListener("change", () => {
    ui.block = blockSelect.value;
    const mine = m.tasks.filter((t) => !ui.block || t.block === ui.block);
    ui.pendingScroll = ui.selected ?? (mine.find((t) => t.running) ?? mine[0])?.key ?? null;
    view.render();
  });
  const fxBox = currencyBox(view, money.code);
  const icon = (label, title, onclick, on = false) => el("button", { type: "button", className: `cp-review-icon${on ? " is-on" : ""}`, title, onclick }, label);
  const day = themeOf(prefs) === "day";
  const sectioned = extraTabs.some((x) => x.section);
  const works = [
    { id: "schedule", label: "Schedule", count: linkedCount(["task"]) ?? m.tasks.length },
    { id: "cost", label: "Cost", count: linkedCount(["cost"]) },
    { id: "orders", label: "Work orders", count: linkedCount(["order"]) ?? m.orders.length },
    { id: "resources", label: "Resources", count: linkedCount(["crew", "equip", "mat"]) ?? m.crews.length + m.equipment.length + m.materials.length }
  ];
  const tabList = [
    ...extraTabs.map((x) => ({ id: x.id, label: x.label, count: null, section: x.section ?? WORKS_SECTION })),
    ...sectioned ? [] : [{ id: "cashflow", label: "Cash flow", count: null }],
    ...works,
    ...sectioned ? [{ id: "cashflow", label: "Works by month", count: null }] : []
  ].map((x) => ({ section: WORKS_SECTION, ...x }));
  const home = extraTabs.find((x) => x.home)?.id ?? null;
  const sections = [...new Set(tabList.filter((x) => x.id !== home).map((x) => x.section))];
  const section = tabList.find((x) => x.id === ui.tab)?.section ?? WORKS_SECTION;
  if (ui.tab !== home) ui.lastTab[section] = ui.tab;
  const sym = shownSymbol(money).trim();
  const unitBox = el(
    "span",
    { className: "cp-fx", title: "Show the amounts whole, in thousands or in millions (all the tabs)" },
    el("small", {}, "Amounts in"),
    el("div", { className: "cp-review-seg" }, ...[["1", sym], ["k", `${sym}k`], ["M", `${sym}M`]].map(([id, label]) => el("button", { type: "button", className: shownUnit(money) === id ? "is-on" : "", onclick: () => view.setPrefs({ unit: id }) }, label)))
  );
  const lookButtons = [
    icon(day ? "\u263E Night" : "\u2600 Day", day ? "Change to night mode" : "Change to day mode", () => view.setPrefs({ theme: day ? "night" : "day" })),
    icon(prefs.sideHidden ? "Show details" : "Hide details", "Show or hide the details panel at the right", () => view.setPrefs({ sideHidden: !prefs.sideHidden }), !prefs.sideHidden)
  ];
  for (const item of lookButtons) item.classList.add("is-look");
  if (sectioned) renderNav(view, sections, ui.tab === home ? null : section, tabList, { home, controls: [fxBox, unitBox], day });
  else view.nav.hidden = true;
  const global = el(
    "div",
    { className: "cp-review-row is-global" },
    sectioned ? ui.tab === home ? el("b", { className: "cp-review-page-title" }, extraTabs.find((x) => x.id === home)?.label ?? "Dashboard") : el("nav", { className: "cp-review-tabs is-sub", "aria-label": `Tabs of ${section}` }, ...tabList.filter((x) => x.section === section && x.id !== home).map((x) => tab(x.id, x.label, x.count))) : [el("b", { className: "cp-review-title" }, view.title), el("nav", { className: "cp-review-tabs" }, ...tabList.map((x) => tab(x.id, x.label, x.count)))],
    el("span", { className: "cp-review-spacer" }),
    view.openFile ? icon("Open IFC\u2026", "Open an IFC file of this computer (you can also drop it on the page)", view.openFile) : null,
    ...sectioned ? [] : [fxBox, unitBox, ...lookButtons]
  );
  const extra = extraTabs.find((x) => x.id === ui.tab);
  const listTab = ui.tab !== "cashflow" && !extra;
  const tools = el("div", { className: "cp-review-row is-tools" });
  let focus = null;
  if (listTab) tools.append(search, blockSelect);
  if (ui.tab === "schedule") {
    const modes = groupModes(m, view.project.grouping);
    const current = modeOf(view, m);
    const groupSelect = el(
      "select",
      { className: "cp-review-select", title: "How the list of tasks is grouped", "aria-label": "Group the tasks by" },
      ...modes.map((g) => el("option", { value: g.id, selected: current.id === g.id }, g.label))
    );
    groupSelect.addEventListener("change", () => {
      ui.collapsedGroups.clear();
      ui.pendingScroll = ui.selected ?? "today";
      view.setPrefs({ groupBy: groupSelect.value });
    });
    if (modes.length > 1) tools.append(el("small", { className: "cp-review-lbl" }, "Group by"), groupSelect);
  }
  if (listTab && ui.selected) tools.append(el(
    "label",
    { className: "cp-review-check", title: "Hide everything that is not linked to the line you selected" },
    el("input", {
      type: "checkbox",
      checked: ui.linkedOnly,
      onchange: (e) => {
        ui.linkedOnly = e.target.checked;
        view.render();
      }
    }),
    " Show only what is linked to my selection"
  ));
  if (ui.tab === "schedule" || ui.tab === "resources") tools.append(el("small", { className: "cp-review-lbl" }, "Scale"), zoom);
  if (ui.tab === "schedule") {
    const menu = columnsMenu(view);
    focus = menu.focus;
    tools.append(menu.wrap);
    const status2 = el("span", { className: "cp-cf-status" });
    const save = el("button", { type: "button", className: "cp-review-icon is-primary", title: "Make the A3 Gantt chart of the whole programme (task table and timeline) and save it as a PDF" }, "Gantt PDF");
    save.onclick = () => saveGantt(view, save, status2);
    tools.append(el(
      "label",
      { className: "cp-review-check", title: "Draw the links between the tasks (on the schedule and on the Gantt PDF)" },
      el("input", { type: "checkbox", checked: ui.ganttLinks, onchange: (e) => {
        ui.ganttLinks = e.target.checked;
        view.render();
      } }),
      " Show links"
    ), save, status2);
  }
  if (extra?.tools) append(tools, extra.tools(m, view.tabContext()));
  else tools.append(el("span", { className: "cp-review-spacer" }));
  if (ui.selected) tools.append(icon("Clear selection", "Clear the selection", () => view.select(null)));
  if (ui.tab === "cashflow") {
    const status2 = el("span", { className: "cp-cf-status" });
    const save = el("button", { type: "button", className: "cp-review-icon is-primary", title: "Make the A3 cash flow page and save it as a PDF" }, "Save as PDF");
    save.onclick = () => saveCash(view, save, status2);
    tools.append(status2, save);
  }
  const progress = view.progress;
  const edits = progress?.edits() ?? [];
  const target = progress?.target() ?? null;
  const unsaved = el("div", { className: "cp-review-row is-unsaved" });
  if (progress && edits.length) unsaved.append(
    el("span", {}, `You changed the progress of ${edits.length} task${edits.length > 1 ? "s" : ""}. The change is kept on this computer only.`),
    el("button", { type: "button", className: "cp-rv-save", title: target ? `Replace ${target} with the new progress` : "Choose the IFC file of the project one time. The next saves replace it.", onclick: () => saveProgress(view) }, target ? `Save (replace ${target})` : "Save in the IFC file\u2026"),
    target ? el("button", { type: "button", className: "cp-rv-undo", title: "Save in a different file, and use that file from now on", onclick: async () => {
      await progress.forget();
      await saveProgress(view);
    } }, "Save in another file\u2026") : el("span", { className: "cp-muted" }, "The first time, choose the IFC file of the project. After that, one click replaces it."),
    el("button", { type: "button", className: "cp-rv-undo", title: "Go back to the progress that is in the IFC file", onclick: () => {
      ui.note = null;
      progress.undoAll();
      view.render();
    } }, "Undo my changes")
  );
  else if (ui.note) unsaved.append(el("span", { className: "cp-rv-saved" }, ui.note));
  const toolItems = [...tools.childNodes].filter((n) => !(n instanceof Element && n.classList.contains("cp-review-spacer")));
  if (ui.tab === "schedule") ui.scheduleKey = el(
    "span",
    { className: "cp-rv-key" },
    el("span", {}, el("i", { className: "k-done" }), "Done"),
    el("span", {}, el("i", { className: "k-todo" }), "To do"),
    el("span", {}, el("i", { className: "k-crit" }), "To do, no spare time"),
    el("span", {}, el("i", { className: "k-mile" }), "Milestone"),
    el("span", {}, el("i", { className: "k-today" }), "Today")
  );
  global.querySelector(":scope > .cp-review-spacer")?.before(...toolItems);
  head.append(global, unsaved);
  focus?.focus();
}

// apps/review/src/ui/review/inspector.ts
function chip(view, key, m, extra = "") {
  const money = view.money();
  const it = m.item(key);
  const kind = kindOf(key);
  let sub = "";
  if (kind === "task" && it) {
    const t = it;
    sub = t.milestone ? `\u25C6 ${dmy(t.finish)}` : `${dmy(t.start)} \u2013 ${dmy(t.finish)}${t.completion >= 1 ? " \xB7 done" : ""}`;
  }
  if (kind === "cost" && it) sub = `${amount(money, it.actual)} of ${amount(money, it.budget)}`;
  if (kind === "order" && it) sub = amount(money, it.value);
  return el(
    "button",
    { type: "button", className: `cp-rv-chip k-${kind}${extra}`, title: `Go to ${m.label(key)}`, onclick: () => view.select(key, { jump: true }) },
    el("span", {}, kind === "cost" ? idOf2(key) : kind === "order" ? `${idOf2(key)} \xB7 ${it?.supplier ?? ""}` : m.label(key)),
    sub ? el("small", {}, sub) : null
  );
}
function linkSection(view, title, keys, m, { limit = 12, cls = "" } = {}) {
  if (!keys.length) return null;
  const box = el("div", { className: "cp-rv-links" }, el("h5", {}, `${title} \xB7 ${keys.length}`));
  const list2 = el("div", { className: "cp-rv-chips" });
  keys.slice(0, limit).forEach((k) => list2.append(chip(view, k, m, cls)));
  if (keys.length > limit) {
    list2.append(el("button", {
      type: "button",
      className: "cp-rv-chip more",
      onclick: () => {
        list2.replaceChildren(...keys.map((k) => chip(view, k, m, cls)));
      }
    }, `+${keys.length - limit} more`));
  }
  box.append(list2);
  return box;
}
function facts(rows) {
  return el("dl", { className: "cp-rv-facts" }, ...rows.flatMap((row) => row ? [el("dt", {}, row[0]), el("dd", {}, row[1])] : []));
}
function progressBox(view, it) {
  const progress = view.progress;
  if (!progress) return null;
  const apply = (percent) => {
    view.ui.note = null;
    progress.set(it.id, percent == null ? null : Math.min(100, Math.max(0, Number(percent) || 0)) / 100);
    view.render();
  };
  const pct = Math.round(it.completion * 100);
  const quick = (label, value) => el("button", { type: "button", className: `cp-rv-pbtn${pct === value ? " on" : ""}`, onclick: () => apply(value) }, label);
  const source = it.edited ? el(
    "p",
    { className: "cp-rv-pnote is-edited" },
    `You changed this. Value in the IFC file: ${Math.round(it.savedProgress * 100)}%. `,
    el("button", { type: "button", className: "cp-rv-plink", onclick: () => apply(null) }, "Put it back")
  ) : el("p", { className: "cp-rv-pnote" }, it.measured ? "This value was entered by a person and saved." : "This value comes from the dates of the plan. Change it if the site is ahead or late.");
  if (it.milestone) return el(
    "div",
    { className: "cp-rv-progress" },
    el("h5", {}, "Is this milestone reached?"),
    el("div", { className: "cp-rv-pbtns" }, quick("Yes, reached", 100), quick("Not yet", 0)),
    source
  );
  const range = el("input", { type: "range", min: 0, max: 100, step: 5, value: pct, "aria-label": "Progress of the task" });
  const number = el("input", { type: "number", min: 0, max: 100, step: 1, value: pct, "aria-label": "Progress in percent" });
  range.addEventListener("input", () => {
    number.value = range.value;
  });
  range.addEventListener("change", () => apply(range.value));
  number.addEventListener("change", () => apply(number.value));
  return el(
    "div",
    { className: "cp-rv-progress" },
    el("h5", {}, "How much of this task is done?"),
    el("div", { className: "cp-rv-prow" }, range, number, el("b", {}, "%")),
    el("div", { className: "cp-rv-pbtns" }, quick("Not started", 0), quick("Half", 50), quick("Done", 100)),
    source
  );
}
function renderInspector(view, m) {
  const { ui, inspector } = view;
  const money = view.money();
  inspector.replaceChildren();
  if (!ui.selected) {
    const t = m.cost?.total;
    const running = m.tasks.filter((x) => x.running);
    inspector.append(...[
      el("h4", {}, "Project at a glance"),
      facts([
        m.today && ["Today", dmy(m.today)],
        ["End", dmy(m.finish)],
        t && ["Budget", amount(money, t.budget)],
        t && ["Work done", `${amount(money, t.actual)} (${Math.round(100 * t.actual / Math.max(1, t.budget))}%)`],
        t && ["Still to pay", amount(money, t.budget - t.actual)]
      ]),
      el("p", { className: "cp-muted cp-rv-howto" }, "Click any line in the list. Its details come here, with buttons to go to what is linked to it."),
      linkSection(view, "Next milestones", m.tasks.filter((x) => x.milestone && x.completion < 1 && /\.M\d+$/.test(x.id)).sort((x, y) => x.finish < y.finish ? -1 : 1).slice(0, 6).map((x) => x.key), m),
      linkSection(view, "Running today", running.map((x) => x.key), m),
      linkSection(view, "Lines over budget", (m.cost?.over ?? []).map((c) => `cost:${c}`), m)
    ].filter((x) => x != null));
    return;
  }
  const key = ui.selected;
  const kind = kindOf(key);
  const it = m.item(key);
  const links = m.links(key);
  const task = kind === "task" ? it : null;
  const top = el(
    "div",
    { className: "cp-rv-insp-head" },
    ui.history.length ? el("button", { type: "button", className: "cp-review-icon cp-rv-back", title: "Go back to the line you looked at before (Backspace)", onclick: view.back }, "\u2190 Back") : null,
    el("small", { className: `cp-rv-kind k-${kind}` }, task?.milestone ? "\u25C6 Milestone" : KIND_LABEL[kind] ?? kind)
  );
  inspector.append(top, el("h4", {}, m.label(key)));
  if (!it) return;
  if (task) {
    const moved = task.baselineStart !== task.start || task.baselineFinish !== task.finish;
    if (task.milestone) inspector.append(facts([
      ["Code", task.id],
      ["Date", dmy(task.finish)],
      ["Status", task.completion >= 1 ? "Reached" : "To come"],
      moved && ["First plan", dmy(task.baselineFinish)]
    ]), progressBox(view, task) ?? "");
    else inspector.append(progressBox(view, task) ?? "", facts([
      ["Code", task.id],
      ["Dates", `${dmy(task.start)} \u2013 ${dmy(task.finish)}${task.slip > 0 ? ` (${task.slip} days late)` : ""}`],
      moved && ["First plan", `${dmy(task.baselineStart)} \u2013 ${dmy(task.baselineFinish)}`],
      ["Duration", `${task.duration} working days`],
      ["Progress", `${Math.round(task.completion * 100)}%${task.completion >= 1 ? " \xB7 done" : task.critical ? " \xB7 no spare time (critical)" : task.float != null ? ` \xB7 ${task.float} days of spare time` : ""}`],
      ["Work", [task.quantity && task.unit ? `${task.quantity} ${task.unit}` : null, task.gangs && task.gangSize ? `${task.gangs} gang${Number(task.gangs) > 1 ? "s" : ""} of ${task.gangSize}` : null, task.trade].filter(Boolean).join(" \xB7 ")],
      task.cost && ["Cost", `budget ${amount(money, task.cost.budget)} \xB7 done ${amount(money, task.cost.budget * task.completion)}`],
      task.packageName ? ["Package", String(task.packageName)] : null
    ]));
    const seq = (title, ids, sort) => linkSection(view, title, [...new Set(ids)].map((x) => m.item(`task:${x}`)).filter((x) => Boolean(x)).sort(sort).map((x) => x.key), m, { limit: 8, cls: " logic" });
    const before = seq("\u2190 Before this (must come first)", links.before, (x, y) => x.finish > y.finish ? -1 : 1);
    const after = seq("After this (comes next) \u2192", links.after, (x, y) => x.start < y.start ? -1 : 1);
    inspector.append(el(
      "div",
      { className: "cp-rv-seq" },
      before ?? el("p", { className: "cp-muted" }, "Nothing comes before this: it is a start of the plan."),
      after ?? el("p", { className: "cp-muted" }, "Nothing comes after this: it is an end of the plan.")
    ));
  } else if (kind === "cost") {
    const row = it;
    inspector.append(facts([
      ["Line", `${row.lineType && row.lineType !== "SUMMARY" ? ` \xB7 ${String(row.lineType).toLowerCase()}` : ""}`],
      ["Budget", `${amount(money, row.budget)}${row.changes ? ` (${amount(money, row.original)} ${row.changes > 0 ? "+" : ""}${amount(money, row.changes)} moved)` : ""}`],
      ["Committed", amount(money, row.committed)],
      ["Spent", amount(money, row.actual)],
      ["Forecast", `${amount(money, row.forecast)} \xB7 variance ${amount(money, row.variance)}`],
      ["Uncommitted", amount(money, row.headroom)]
    ]));
    const txs = (m.cost?.transactions ?? []).filter((t) => t.wbs === idOf2(key) && t.unplanned).slice(-5);
    if (txs.length) inspector.append(el("div", { className: "cp-rv-links" }, el("h5", {}, "Extras charged here"), ...txs.map((t) => el("p", { className: "cp-rv-tx" }, el("b", {}, amount(money, t.amount)), ` ${t.description}`, el("small", {}, ` ${t.date}${t.commitment ? ` \xB7 ${t.commitment}` : ""}${t.task ? ` \xB7 ${t.task}` : ""}`)))));
  } else if (kind === "crew") {
    const crew = it;
    inspector.append(facts([["Subcontractor", String(crew.supplier ?? "not let")], ["Work order", crew.order ?? "\u2014"], ["Gang", `${crew.gangSize ?? "?"} operatives`], ["Today", `${crew.today} gangs`], ["Cost", `budget ${amount(money, crew.cost.budget)} \xB7 committed ${amount(money, crew.cost.committed)} \xB7 spent ${amount(money, crew.cost.actual)}`]]));
  } else if (kind === "equip") {
    const eq = it;
    inspector.append(facts([["Type", eq.cls], ["On site", `${short(eq.mobilise)} \u2013 ${short(eq.demobilise)}`], ["Serves", eq.serves.join(", ") || "\u2014"], ["Hire line", eq.hire ?? "\u2014"], eq.cost && ["Hire", `budget ${amount(money, eq.cost.budget)} \xB7 spent ${amount(money, eq.cost.actual)}`], ["Today", `${eq.today} tasks`]]));
  } else if (kind === "mat") {
    const mat = it;
    inspector.append(facts([["Supplier", mat.supplier ?? "\u2014"], ["In all", `${Math.round(mat.total).toLocaleString("en-GB")} ${mat.unit}`], ["Today", `${mat.today} ${mat.unit}`]]));
  } else if (kind === "order") {
    const o = it;
    inspector.append(facts([["Type", ORDER[String(o.type)] ?? String(o.type)], ["Supplier", String(o.supplier)], ["Value", amount(money, o.value)], ["Raised", o.date == null ? "\u2014" : String(o.date)], o.varies && ["Varies", o.varies], o.costCode ? ["Cost code", String(o.costCode)] : null]));
  }
  const others = (list2, k) => list2.map((x) => `${k}:${x}`).filter((x) => x !== key);
  const leafCost = links.cost.filter((c) => kind !== "cost" || m.cost?.row(c)?.leaf || c === idOf2(key));
  inspector.append(...[
    linkSection(view, "Tasks", others(links.tasks, "task"), m),
    linkSection(view, "Cost lines", others(leafCost, "cost"), m),
    linkSection(view, "Work orders", others(links.orders, "order"), m),
    linkSection(view, "Crews", others(links.crews, "crew").filter((k) => !/notdefined$/i.test(k)), m),
    linkSection(view, "Equipment", others(links.equipment, "equip"), m),
    linkSection(view, "Materials", others(links.materials, "mat"), m)
  ].filter((x) => x != null));
}

// apps/review/src/ui/review/orders.ts
var RANK = { SUBCONTRACT: 0, HIRE_ORDER: 1, PURCHASE_ORDER: 2, WORK_ORDER: 3, VARIATION: 4 };
var rankOf = (o) => RANK[String(o.type)] ?? NaN;
function renderOrders(view, m, links) {
  const { ui } = view;
  const money = view.money();
  const wrap = el("div", { className: "cp-rv-cost cp-rv-orders" });
  wrap.append(el("div", { className: "cp-rv-order-row head" }, el("span", {}, "Work order"), el("span", {}, "Type"), el("span", {}, "Supplier"), el("span", {}, "Value"), el("span", {}, "Lines"), el("span", {}, "Raised")));
  const matches2 = (haystack) => !ui.search || haystack.includes(ui.search.toLowerCase());
  const blockOk = (o) => !ui.block || o.lines.some((l) => !l.task || m.item(`task:${l.task}`)?.block === ui.block);
  const tops = m.orders.filter((o) => !o.varies).sort((x, y) => rankOf(x) - rankOf(y) || x.id.localeCompare(y.id));
  const add2 = (o, depth) => {
    if (!blockOk(o) || !matches2(text(o.id, o.supplier, o.title, o.type, ...o.lines.map((l) => l.wbs))) || !visible(view, o.key, links)) return;
    wrap.append(el(
      "div",
      { className: `cp-rv-order-row${stateClass(o.key, ui.selected, links)}`, dataset: { key: o.key }, onclick: () => view.select(o.key), title: o.title },
      el("span", { style: { paddingLeft: `${depth * 14}px` } }, depth ? "\u21B3 " : "", el("code", {}, o.id), ` ${o.title}`),
      el("span", {}, ORDER[String(o.type)] ?? String(o.type)),
      el("span", {}, String(o.supplier)),
      el("span", {}, amount(money, o.value)),
      el("span", {}, o.lines.length === 1 ? o.lines[0]?.wbs ?? null : `${o.lines.length} lines`),
      el("span", {}, short(o.date == null ? null : String(o.date)))
    ));
  };
  for (const o of tops) {
    add2(o, 0);
    for (const v of m.orders.filter((x) => x.varies === o.id)) add2(v, 1);
  }
  return wrap;
}

// apps/review/src/ui/review/resources.ts
function loadStrip(m, values, a, { onSite = null, unit = "", max = null } = {}) {
  const top = max ?? Math.max(1, ...values);
  const h = 26;
  const s = svgEl("svg", { width: a.span, height: h, class: "cp-rv-load" });
  if (onSite) onSite.forEach((on, i) => on && s.append(svgEl("rect", { x: i * a.pxWeek, y: 0, width: a.pxWeek, height: h, class: "site" })));
  values.forEach((v, i) => {
    if (!v) return;
    const bh = Math.max(1, v / top * (h - 3));
    s.append(svgEl(
      "rect",
      { x: i * a.pxWeek + 1, y: h - bh, width: Math.max(1, a.pxWeek - 2), height: bh, class: "bar" },
      svgEl("title", {}, `w/c ${short(m.weeks[i])}: ${Math.round(v * 10) / 10} ${unit}`)
    ));
  });
  return s;
}
function renderResources(view, m, links) {
  const { ui } = view;
  const a = axis(view, m);
  const wrap = el("div", { className: "cp-rv-sheet", style: { width: `${a.label + a.span + a.tail}px` } });
  wrap.append(timeHeader(view, m, a), gridLines(m, a));
  const matches2 = (haystack) => !ui.search || haystack.includes(ui.search.toLowerCase());
  const blockOk = (r) => !ui.block || r.tasks.some((id) => m.item(`task:${id}`)?.block === ui.block);
  const section = (title, rows, meta, opts) => {
    const list2 = rows.filter((r) => blockOk(r) && matches2(text(r.id, r.name, "supplier" in r ? r.supplier : null, "cls" in r ? r.cls : null)) && visible(view, r.key, links));
    if (!list2.length) return;
    wrap.append(el("div", { className: "cp-rv-row cp-rv-group" }, el("div", { className: "cp-rv-label" }, el("span", {}, title), el("small", {}, `${list2.length}`)), el("div", { className: "cp-rv-track", style: { width: `${a.span}px` } })));
    for (const r of list2) {
      wrap.append(el(
        "div",
        { className: `cp-rv-row cp-rv-res${stateClass(r.key, ui.selected, links)}`, dataset: { key: r.key }, onclick: () => view.select(r.key) },
        el("div", { className: "cp-rv-label", title: r.name }, el("span", {}, r.name), el("small", {}, meta(r))),
        el("div", { className: "cp-rv-track", style: { width: `${a.span}px` } }, loadStrip(m, r.load, a, opts(r)))
      ));
    }
  };
  section("Crews \xB7 gangs on site", m.crews, (r) => `${r.supplier ?? "not let"} \xB7 ${r.tasks.length} tasks \xB7 ${r.today} gangs today`, () => ({ unit: "gangs" }));
  section("Equipment \xB7 tasks served", m.equipment, (r) => `${r.cls.replace(/([a-z])([A-Z])/g, "$1 $2")} \xB7 ${short(r.mobilise)}\u2013${short(r.demobilise)} \xB7 ${r.today} tasks today`, (r) => ({ onSite: r.onSite, unit: "tasks" }));
  section("Materials \xB7 used per week", m.materials, (r) => `${r.supplier ?? ""} \xB7 ${Math.round(r.total).toLocaleString("en-GB")} ${r.unit} in all`, (r) => ({ unit: r.unit }));
  return wrap;
}

// apps/review/src/ui/review/index.ts
function mountReview({ context, programme, review: review2, project, rates = {}, extraTabs = [], progress = null, openFile: openFile2 = null }) {
  const ui = viewState(extraTabs);
  const title = titleOf(project.title);
  const root = el("section", { className: "cp-review", hidden: true, "aria-label": title });
  const head = el("header", { className: "cp-review-head" });
  const main2 = el("div", { className: "cp-review-main", tabindex: "0" });
  const inspector = el("aside", { className: "cp-review-inspector" });
  const split = el("div", { className: "cp-review-split", title: "Drag to resize the details. Double-click: default width.", role: "separator", "aria-orientation": "vertical" });
  const nav = el("nav", { className: "cp-review-nav", hidden: true, "aria-label": "Main sections" });
  root.append(el(
    "div",
    { className: "cp-review-shell" },
    nav,
    el("div", { className: "cp-review-pane" }, head, el("div", { className: "cp-review-body" }, main2, split, inspector))
  ));
  const spans = /* @__PURE__ */ new Map();
  const workingDays = (start, finish2) => {
    if (!start || !finish2) return null;
    const key = `${start}|${finish2}`;
    const known2 = spans.get(key);
    if (known2 !== void 0) return known2;
    let n = 0;
    for (let ms2 = parse3(start), end = parse3(finish2); ms2 <= end; ms2 += DAY3) if (programme.calendar.isWorkday(new Date(ms2).toISOString().slice(0, 10))) n++;
    spans.set(key, n);
    return n;
  };
  let cashCache = null;
  const cash = (m) => {
    const c = shownCurrency(view.money());
    const key = `${c.code}|${c.symbol}|${c.rate}`;
    if (cashCache?.m !== m || cashCache.key !== key) {
      const milestones = project.cashflow?.milestones ? new RegExp(project.cashflow.milestones) : null;
      const data = cashFlow(m, { calendar: programme.calendar, milestones, skip: project.cashflow?.skip ?? [] });
      cashCache = { m, key, data: inCurrency(data, { symbol: c.symbol, code: c.code, rate: c.rate }) };
    }
    return cashCache.data;
  };
  const view = {
    context,
    programme,
    project,
    extraTabs,
    progress,
    openFile: openFile2,
    review: review2,
    ui,
    root,
    nav,
    head,
    main: main2,
    inspector,
    title,
    prefs: () => prefsOf(context),
    setPrefs: (change) => setPrefs(context, change),
    fx: () => fxOf(context, rates),
    setFx: (fx) => editReview(context, { fx }),
    money: () => moneyNow(context, programme, rates),
    select,
    back,
    render,
    renderMain,
    tabContext: () => ({
      rerender: render,
      showTab,
      calendar: programme.calendar,
      theme: root.classList.contains("is-day") ? "day" : "night",
      money: view.money()
    }),
    workingDays,
    cash
  };
  const applyLook = () => {
    const prefs = view.prefs();
    const theme = themeOf(prefs);
    root.classList.toggle("is-day", theme === "day");
    document.documentElement.dataset.cpTheme = theme;
    root.classList.toggle("is-side-hidden", Boolean(prefs.sideHidden));
    root.classList.toggle("is-nav-closed", Boolean(prefs.navClosed));
    root.style.setProperty("--rv-side", `${prefs.side ?? 280}px`);
    for (const c of COLUMNS) root.classList.toggle(`no-col-${c.id}`, (prefs.hiddenCols ?? []).includes(c.id));
  };
  applyLook();
  root.classList.add("is-page");
  split.addEventListener("dblclick", () => view.setPrefs({ side: void 0 }));
  split.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    split.setPointerCapture(event.pointerId);
    const body = split.parentElement.getBoundingClientRect();
    let side = null;
    const move = (e) => {
      side = Math.round(Math.max(200, Math.min(body.width * 0.6, body.right - e.clientX)));
      root.style.setProperty("--rv-side", `${side}px`);
    };
    const up = () => {
      split.removeEventListener("pointermove", move);
      split.removeEventListener("pointerup", up);
      if (side != null) view.setPrefs({ side });
    };
    split.addEventListener("pointermove", move);
    split.addEventListener("pointerup", up);
  });
  document.body.append(root);
  function select(key, { jump = false, record = true } = {}) {
    if (record && ui.selected && ui.selected !== key) ui.history.push(ui.selected);
    if (ui.history.length > 30) ui.history.shift();
    ui.selected = key;
    const m = review2();
    if (key && m) {
      const links = m.links(key);
      if (jump && TAB_OF[kindOf(key)] !== ui.tab) ui.expanded.clear();
      const leaves = links.cost.filter((c) => m.cost?.row(c)?.leaf);
      const deep = leaves.length <= 24;
      for (const code of links.costPath) {
        const row = m.cost?.row(code);
        if (row && !row.leaf && (deep || code.split(".").length <= 4)) ui.expanded.add(code);
      }
      if (kindOf(key) === "cost") ui.expanded.add(idOf2(key));
      if (kindOf(key) === "task") {
        const task = m.item(key);
        if (task) {
          for (const g of groupKeys(task, modeOf(view, m))) ui.collapsedGroups.delete(g);
          if (jump && ui.block && task.block !== ui.block) ui.block = "";
          if (jump && ui.search && !text(task.id, task.name, task.wbs, task.trade, task.workPackage).includes(ui.search.toLowerCase())) ui.search = "";
        }
      }
      if (jump) ui.tab = TAB_OF[kindOf(key)] ?? ui.tab;
      ui.pendingScroll = key;
    }
    if (key && view.prefs().sideHidden) view.setPrefs({ sideHidden: false });
    else render();
  }
  function back() {
    const key = ui.history.pop();
    if (key) select(key, { jump: true, record: false });
  }
  function renderMain(m) {
    if (!m) return;
    const prefs = view.prefs();
    if (ui.tab !== "schedule") ui.scheduleKey = null;
    root.classList.toggle("is-schedule", ui.tab === "schedule");
    const viewW = main2.clientWidth || 1e3;
    const shownCols = COLUMNS.filter((c) => !(prefs.hiddenCols ?? []).includes(c.id)).reduce((sum, c) => sum + c.width + 8, 0);
    const autoLabel = Math.round(Math.min(Math.max(380, viewW - 160), 12 + Math.max(200, Math.min(260, viewW * 0.2)) + shownCols));
    if (ui.tab === "schedule") root.style.setProperty("--rv-label", `${prefs.label ?? autoLabel}px`);
    else root.style.removeProperty("--rv-label");
    const links = ui.selected ? m.links(ui.selected) : null;
    const keep = { top: main2.scrollTop, left: main2.scrollLeft };
    main2.replaceChildren();
    main2.classList.toggle("has-selection", Boolean(links));
    const extra = extraTabs.find((x) => x.id === ui.tab);
    const tab = ui.tab === "schedule" ? renderSchedule(view, m, links) : ui.tab === "cost" ? renderCost(view, m, links) : ui.tab === "resources" ? renderResources(view, m, links) : ui.tab === "orders" ? renderOrders(view, m, links) : ui.tab === "cashflow" ? renderCashFlow(view, m) : extra ? extra.render(m, view.tabContext()) : renderSchedule(view, m, links);
    append(main2, [tab]);
    if (ui.scheduleKey && ui.tab === "schedule") main2.append(el("div", { className: "cp-rv-keybar" }, ui.scheduleKey));
    main2.scrollTop = keep.top;
    main2.scrollLeft = keep.left;
    const target = ui.pendingScroll ?? (ui.tab === "schedule" && ui.firstSchedule ? "today" : null);
    ui.pendingScroll = null;
    if (ui.tab === "schedule") ui.firstSchedule = false;
    if (!target) return;
    requestAnimationFrame(() => {
      const node = target === "today" ? null : main2.querySelector(`[data-key="${CSS.escape(target)}"]`) ?? (links ? [...main2.querySelectorAll("[data-key]")].find((n) => links.keys.has(n.dataset.key ?? "")) ?? null : null);
      if (node) {
        const box = node.getBoundingClientRect();
        const viewBox = main2.getBoundingClientRect();
        if (box.top < viewBox.top + 40 || box.bottom > viewBox.bottom) main2.scrollTop += box.top - viewBox.top - viewBox.height / 3;
      }
      if (ui.tab === "schedule" || ui.tab === "resources") {
        const a = axis(view, m);
        const t = target.startsWith("task:") ? m.item(target) : null;
        const day = t?.start ?? m.today;
        if (day) main2.scrollLeft = Math.max(0, a.x(day) - (main2.clientWidth - a.label) / 3);
      }
    });
  }
  function render() {
    if (!ui.open) return;
    applyLook();
    const m = review2();
    if (!m) {
      head.replaceChildren(el("b", { className: "cp-review-title" }, title), el("span", { className: "cp-review-spacer" }));
      main2.replaceChildren(el("p", { className: "cp-muted cp-rv-empty" }, "No construction programme loaded."));
      inspector.replaceChildren();
      return;
    }
    if (ui.selected && !m.item(ui.selected)) ui.selected = null;
    renderHead(view, m);
    renderMain(m);
    renderInspector(view, m);
  }
  function open(key = null) {
    ui.open = true;
    root.hidden = false;
    if (key) select(key, { jump: true });
    else render();
  }
  function showTab(id) {
    ui.tab = id;
    render();
  }
  document.addEventListener("pointerdown", (event) => {
    const menu = head.querySelector(".cp-rv-cols");
    if (!ui.colsOpen || !menu || menu.contains(event.target)) return;
    ui.colsOpen = false;
    const panel = menu.querySelector(".cp-rv-cols-panel");
    const button = menu.querySelector(".cp-rv-cols-btn");
    if (panel) panel.hidden = true;
    button?.setAttribute("aria-expanded", "false");
    button?.classList.remove("is-on");
  });
  document.addEventListener("keydown", (event) => {
    if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target;
    if (target?.closest?.("input, textarea, select") || target?.isContentEditable) return;
    if (ui.open && event.key === "Escape") {
      event.preventDefault();
      if (ui.selected) select(null);
    } else if (ui.open && event.key === "Backspace" && ui.history.length) {
      event.preventDefault();
      back();
    }
  }, true);
  subscribe(context, (c) => reviewData(c), () => render());
  window.addEventListener("resize", () => {
    if (ui.open && ui.zoom === "fit") renderMain(review2());
  });
  return { root, open, showTab };
}

// apps/review/src/finance/sales-plan.ts
var DAY5 = 864e5;
var parseDay = (day) => Date.parse(`${day}T00:00:00Z`);
var isoDay = (ms2) => new Date(ms2).toISOString().slice(0, 10);
var addDays = (day, n) => isoDay(parseDay(day) + n * DAY5);
var MONTHS3 = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function programmeSpend(review2, { calendar = null, contingencyAt = "prorata" } = {}) {
  const workday = calendar?.isWorkday;
  const isWorkday = workday ? (day) => workday.call(calendar, day) : (day) => new Date(parseDay(day)).getUTCDay() !== 0;
  const status2 = review2.statusDate ?? review2.today ?? "";
  const spend = /* @__PURE__ */ new Map();
  const past = /* @__PURE__ */ new Map();
  let works = 0;
  for (const t of review2.tasks ?? []) {
    const budget = t.cost?.budget ?? 0;
    if (!budget || !t.start || !t.finish) continue;
    const completion = t.completion ?? 0;
    if (completion > 0) {
      const amount2 = budget * Math.min(1, completion);
      const first = t.start <= status2 ? t.start : status2;
      const last = t.finish < status2 ? t.finish : status2;
      const days3 = [];
      for (let d = parseDay(first); d <= parseDay(last); d += DAY5) if (isWorkday(isoDay(d))) days3.push(isoDay(d));
      if (!days3.length) days3.push(last);
      for (const day of days3) past.set(day, (past.get(day) ?? 0) + amount2 / days3.length);
    }
    if (completion >= 1) continue;
    const left = budget * (1 - completion);
    const from = t.start > status2 ? t.start : addDays(status2, 1);
    const days2 = [];
    for (let d = parseDay(from); d <= parseDay(t.finish); d += DAY5) if (isWorkday(isoDay(d))) days2.push(isoDay(d));
    if (!days2.length) days2.push(t.finish > from ? t.finish : from);
    for (const day of days2) spend.set(day, (spend.get(day) ?? 0) + left / days2.length);
    works += left;
  }
  const contingency = review2.cost?.contingency?.remaining ?? 0;
  const worksEnd = [...spend.keys()].sort().at(-1) ?? status2;
  if (contingencyAt !== "end" && works && contingency) for (const [day, v] of spend) spend.set(day, v * (1 + contingency / works));
  return { spend, past, status: status2, works, contingency, worksEnd };
}
function paymentsOf(price, saleDay, terms) {
  const spa = addDays(saleDay, terms.spaDays ?? 0);
  const fee = Math.min(terms.reservation ?? 0, price * (terms.deposit ?? 0));
  const out = [];
  if (fee) out.push({ stage: "reservation", day: saleDay, amount: fee });
  out.push({ stage: "deposit", day: spa, amount: price * (terms.deposit ?? 0) - fee });
  for (const s of terms.stages ?? []) out.push({ stage: s.id, day: s.day && s.day > spa ? s.day : spa, amount: price * s.share });
  return { spa, payments: out };
}
var ORDERS = {
  floor: (a, b) => a.floor - b.floor || a.price - b.price,
  top: (a, b) => b.floor - a.floor || b.price - a.price,
  cheap: (a, b) => a.price - b.price || a.floor - b.floor,
  dear: (a, b) => b.price - a.price || a.floor - b.floor,
  list: (a, b) => a.index - b.index
};
var isOrder = (order) => Object.hasOwn(ORDERS, order);
function saleQueue(units, order) {
  return queueOf(units, order);
}
function queueOf(units, order) {
  return [...units].map((u, index) => ({ index, ...u })).sort(isOrder(order) ? ORDERS[order] : ORDERS.floor);
}
var byDay = (a, b) => a.day < b.day ? -1 : a.day > b.day ? 1 : b.amount - a.amount;
function cashOf(input, sales) {
  const events = [];
  for (const [day, amount2] of input.spend) events.push({ day, kind: "works", amount: -amount2 });
  for (const c of input.costs ?? []) if (c.amount) events.push({ day: c.day < input.start ? input.start : c.day, kind: "costs", name: c.name, amount: -c.amount });
  let capLeft = input.equityCap ?? Infinity;
  const pots = (input.equity ?? []).map((e) => {
    const amount2 = Math.max(0, Math.min(e.amount ?? 0, capLeft));
    capLeft -= amount2;
    return { ...e, amount: amount2, left: amount2 };
  });
  if (input.equityMode !== "needed") {
    for (const e of pots) if (e.amount) events.push({ day: e.day < input.start ? input.start : e.day, kind: "equity", name: e.name, amount: e.amount });
  }
  for (const s of sales) {
    for (const p of s.payments) events.push({ day: p.day < input.start ? input.start : p.day, kind: p.stage, unit: s.unit.id, amount: p.amount });
    if (input.commission) events.push({ day: s.spa < input.start ? input.start : s.spa, kind: "commission", unit: s.unit.id, amount: -s.unit.price * input.commission });
  }
  events.sort(byDay);
  const days2 = [];
  const draws = [];
  let cash = input.opening ?? 0;
  const buffer = input.buffer ?? 0;
  const owed = new Map(pots.map((p) => [p.name, 0]));
  for (const [name, amount2] of Object.entries(input.owedStart ?? {})) owed.set(name, (owed.get(name) ?? 0) + amount2);
  const repay = input.repay ?? "none";
  let lastCheck = null;
  for (let i = 0; i < events.length; ) {
    const day = events[i].day;
    for (; i < events.length && events[i].day === day; i++) {
      const e = events[i];
      cash += e.amount;
      if (e.kind === "equity") owed.set(e.name, (owed.get(e.name) ?? 0) + e.amount);
    }
    if (input.equityMode === "needed" && cash < buffer) {
      let need = buffer - cash;
      const coverMonths = input.coverMonths ?? 0;
      if (coverMonths > 0) {
        const end = addDays(day, Math.round(coverMonths * 30.44));
        let p = cash;
        for (let j = i; j < events.length && events[j].day < end; j++) {
          p += events[j].amount;
          need = Math.max(need, buffer - p);
        }
      }
      for (const pot of pots) {
        if (need <= 0.5) break;
        const take = Math.min(pot.left, need);
        if (take <= 0) continue;
        pot.left -= take;
        cash += take;
        need -= take;
        owed.set(pot.name, (owed.get(pot.name) ?? 0) + take);
        draws.push({ day, kind: "equity", name: pot.name, amount: take });
      }
    }
    const period = repay === "month" ? day.slice(0, 7) : repay === "quarter" ? `${day.slice(0, 4)}Q${Math.floor((Number(day.slice(5, 7)) - 1) / 3)}` : repay === "end" && i >= events.length ? "end" : null;
    const cashOwed = (name, amount2) => Math.max(0, amount2 - (input.kindCapital?.[name] ?? 0));
    const totalOwed = [...owed].reduce((a, [name, amount2]) => a + cashOwed(name, amount2), 0);
    if (period && period !== lastCheck && totalOwed > 0.5) {
      lastCheck = period;
      let low = cash;
      let p = cash;
      for (let j = i; j < events.length; j++) {
        p += events[j].amount;
        low = Math.min(low, p);
      }
      const back = Math.min(totalOwed, low - buffer);
      if (back >= Math.min(1e3, totalOwed)) {
        for (const [name, amount2] of owed) {
          const part = back * cashOwed(name, amount2) / totalOwed;
          if (part <= 0) continue;
          owed.set(name, amount2 - part);
          cash -= part;
          draws.push({ day, kind: "repay", name, amount: -part });
        }
      }
    }
    days2.push({ day, cash });
  }
  if (draws.length) {
    events.push(...draws);
    events.sort(byDay);
  }
  const equityUsed = events.filter((e) => e.kind === "equity").reduce((a, e) => a + e.amount, 0);
  const repaid = -events.filter((e) => e.kind === "repay").reduce((a, e) => a + e.amount, 0);
  const lastRepay = events.filter((e) => e.kind === "repay").at(-1)?.day ?? null;
  const owedAtStart = Object.values(input.owedStart ?? {}).reduce((a, b) => a + b, 0);
  const inKindCapital = Object.values(input.kindCapital ?? {}).reduce((a, b) => a + b, 0);
  const repayDone = repaid > 0.5 && repaid >= equityUsed + owedAtStart - inKindCapital - 0.5 ? lastRepay : null;
  return { events, days: days2, equityUsed, repaid, repayDone, equityAvailable: pots.reduce((a, p) => a + p.amount, 0) };
}
function saleOf(unit, day, terms) {
  const { spa, payments } = paymentsOf(unit.price, day, terms);
  return { unit, day, spa, payments, fixed: Boolean(unit.soldOn) };
}
function solveSales(input, { order = "floor", maxPerMonth = Infinity } = {}) {
  const queue = queueOf(input.units, order);
  const sales = queue.filter((u) => u.soldOn).map((u) => saleOf(u, u.soldOn, input.terms));
  const free = queue.filter((u) => !u.soldOn);
  const buffer = input.buffer ?? 0;
  let last = input.salesFrom ?? input.start;
  let gap = null;
  for (let guard = 0; guard < 500; guard++) {
    const { days: days2 } = cashOf(input, sales);
    const short2 = days2.find((d) => d.cash < buffer - 0.5);
    if (!short2) break;
    const unit = free.shift();
    if (!unit) {
      gap = { day: short2.day, amount: buffer - short2.cash, reason: "All units are sold and the cash is still short." };
      break;
    }
    let day = addDays(short2.day, -(input.terms.spaDays ?? 0));
    if (day < last) day = last;
    while (Number.isFinite(maxPerMonth) && sales.filter((s) => !s.fixed && s.day > addDays(day, -30) && s.day <= day).length >= maxPerMonth) day = addDays(day, 1);
    last = day;
    sales.push(saleOf(unit, day, input.terms));
  }
  return finish(input, sales, gap);
}
function equityForFirstSale(input, day, options = {}) {
  const total = (input.equity ?? []).reduce((a, e) => a + (e.amount ?? 0), 0);
  const first = (cap) => solveSales({ ...input, equityCap: cap }, options).sales.find((x) => !x.fixed)?.day ?? "9999-12-31";
  if (first(total) <= day) return total;
  let lo = 0;
  let hi = total;
  for (let i = 0; i < 40 && hi - lo > 500; i++) {
    const mid = (lo + hi) / 2;
    if (first(mid) <= day) lo = mid;
    else hi = mid;
  }
  return Math.floor(lo / 1e3) * 1e3;
}
function paceSales(input, { order = "floor", count = 1, every = "month", from = null } = {}) {
  const queue = queueOf(input.units, order);
  const sales = queue.filter((u) => u.soldOn).map((u) => saleOf(u, u.soldOn, input.terms));
  let day = from ?? input.salesFrom ?? input.start;
  if (every !== "week") day = `${day.slice(0, 8)}15`;
  let n = 0;
  const step2 = every === "week" ? 7 : null;
  for (const unit of queue.filter((u) => !u.soldOn)) {
    sales.push(saleOf(unit, day, input.terms));
    if (++n % Math.max(1, count) === 0) day = step2 ? addDays(day, step2) : nextMonth(day);
  }
  return finish(input, sales, null);
}
function nextMonth(day) {
  const d = new Date(parseDay(day));
  d.setUTCMonth(d.getUTCMonth() + 1);
  return isoDay(d.getTime());
}
function finish(input, sales, gap) {
  sales.sort((a, b) => a.day < b.day ? -1 : 1);
  const cash = cashOf(input, sales);
  const low = cash.days.reduce((a, d) => d.cash < a.cash ? d : a, cash.days[0] ?? { day: input.start, cash: input.opening ?? 0 });
  const collected = (before) => cash.events.filter((e) => e.unit && e.amount > 0 && e.day <= before).reduce((s, e) => s + e.amount, 0);
  const soldBy = (before) => sales.filter((s) => s.day <= before).length;
  const gdv = input.units.reduce((s, u) => s + u.price, 0);
  if (!gap && low.cash < (input.buffer ?? 0) - 0.5) gap = { day: low.day, amount: (input.buffer ?? 0) - low.cash, reason: "The rhythm does not keep the cash above the buffer." };
  const equityByDay = /* @__PURE__ */ new Map();
  for (const e of cash.events) if (e.kind === "equity" || e.kind === "repay") equityByDay.set(e.day, (equityByDay.get(e.day) ?? 0) + e.amount);
  let equity = input.equityIn ?? 0;
  const kind = (day) => input.kindValue && input.kindDay && day >= input.kindDay ? input.kindValue : 0;
  const net = cash.days.map((d) => {
    equity += equityByDay.get(d.day) ?? 0;
    return { day: d.day, net: d.cash - equity + kind(d.day) };
  });
  let lastBelow = -1;
  for (let i = net.length - 1; i >= 0; i--) if (net[i].net < -0.5) {
    lastBelow = i;
    break;
  }
  const breakEven = lastBelow < 0 ? net[0]?.day ?? null : net[lastBelow + 1]?.day ?? null;
  const lastDay = cash.days.at(-1)?.day ?? input.end;
  return {
    sales,
    gap,
    low,
    gdv,
    net,
    breakEven,
    lastDay,
    profit: net.at(-1)?.net ?? 0,
    equityTotal: equity,
    ...cash,
    collected,
    soldBy,
    milestones: (input.marks ?? []).map((m) => ({ ...m, collected: collected(m.day), sold: soldBy(m.day) }))
  };
}
function periodOf(day, zoom) {
  if (zoom === "month") return day.slice(0, 7);
  const d = new Date(parseDay(day));
  const back = (d.getUTCDay() + 6) % 7;
  return isoDay(d.getTime() - back * DAY5);
}
function periodLabel(key, zoom) {
  if (zoom === "month") return `${MONTHS3[Number(key.slice(5, 7)) - 1]} ${key.slice(2, 4)}`;
  return `${Number(key.slice(8, 10))} ${MONTHS3[Number(key.slice(5, 7)) - 1]} ${key.slice(2, 4)}`;
}
function timeline(input, plan, zoom = "month") {
  const keys = [];
  for (let d = parseDay(input.start); d <= parseDay(input.end); d += DAY5) {
    const k = periodOf(isoDay(d), zoom);
    if (keys.at(-1) !== k) keys.push(k);
  }
  const rows = new Map(keys.map((key) => [key, { key, label: periodLabel(key, zoom), works: 0, costs: 0, commission: 0, equity: 0, repay: 0, reservation: 0, deposit: 0, stages: {}, sold: [], cash: 0 }]));
  const rowOf = (day) => rows.get(periodOf(day < input.start ? input.start : day > input.end ? input.end : day, zoom));
  for (const e of plan.events) {
    const r = rowOf(e.day);
    switch (e.kind) {
      case "works":
      case "costs":
      case "commission":
        r[e.kind] -= e.amount;
        break;
      case "repay":
        r.repay -= e.amount;
        break;
      case "equity":
      case "reservation":
      case "deposit":
        r[e.kind] += e.amount;
        break;
      default:
        r.stages[e.kind] = (r.stages[e.kind] ?? 0) + e.amount;
    }
  }
  for (const s of plan.sales) rowOf(s.day).sold.push(s);
  let cash = input.opening ?? 0;
  let sold = 0;
  let equity = input.equityIn ?? 0;
  return [...rows.values()].map((r) => {
    const out = r.works + r.costs + r.commission;
    const sales = r.reservation + r.deposit + Object.values(r.stages).reduce((a, b) => a + b, 0);
    const inflow = r.equity + sales;
    cash += inflow - out - r.repay;
    sold += r.sold.length;
    r.cash = cash;
    equity += r.equity - r.repay;
    const kind = input.kindValue && input.kindDay && periodOf(input.kindDay, zoom) <= r.key ? input.kindValue : 0;
    return Object.assign(r, { out, sales, in: inflow, kind, net: cash - equity + kind, soldTotal: sold });
  });
}

// apps/review/src/ui/business/format.ts
var monthsBefore = (day, lead) => {
  if (!day || !lead) return day;
  const d = /* @__PURE__ */ new Date(`${day}T00:00:00Z`);
  const want = d.getUTCMonth() - lead;
  d.setUTCMonth(want);
  if (((d.getUTCMonth() - want) % 12 + 12) % 12 !== 0) d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
};
var monthsBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / (30.44 * 864e5));
var rawShort = (v, sym = "$") => {
  const a = Math.abs(v);
  const s = a >= 1e6 ? `${(a / 1e6).toFixed(2)}M` : a >= 1e3 ? `${(a / 1e3).toFixed(a >= 1e5 ? 0 : 1)}k` : `${Math.round(a)}`;
  return `${v < 0 ? "-" : ""}${sym}${s}`;
};
var unitText = (v, sym = "$", unit = "1") => {
  const a = Math.abs(v);
  const body = unit === "M" ? `${(a / 1e6).toLocaleString("en-US", { minimumFractionDigits: 3, maximumFractionDigits: 3 })}M` : unit === "k" ? `${(a / 1e3).toLocaleString("en-US", { maximumFractionDigits: 1 })}k` : Math.round(a).toLocaleString("en-US");
  return `${v < 0 ? "-" : ""}${sym}${body}`;
};
var MONTHS4 = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
var dayText = (day) => day ? `${Number(day.slice(8, 10))} ${MONTHS4[Number(day.slice(5, 7)) - 1]} ${day.slice(2, 4)}` : "\u2014";
var escapeRe = (text2) => text2.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
var SYMBOLS2 = new RegExp([...new Set(knownCodes().map((code) => (symbolOf(code) ?? "").trim()).filter(Boolean))].sort((a, b) => b.length - a.length).map(escapeRe).join("|"), "g");
function parseTyped(text2) {
  const t = String(text2).trim().replace(/[$,\s]/g, "").replace(SYMBOLS2, "");
  if (!t) return null;
  const pct = t.endsWith("%");
  const n = Number(pct ? t.slice(0, -1) : t);
  return Number.isFinite(n) ? pct ? n / 100 : n : null;
}

// apps/review/src/ui/business/charts.ts
var C2 = { units: "var(--sr-units)", spend: "var(--sr-spend)", buyers: "var(--sr-buyers)", invest: "var(--sr-paid)", equity: "var(--sr-equity)", net: "var(--sr-net)" };
var STAGE_COLOURS = { deposit: "var(--sr-st1)", superstructure: "var(--sr-st2)", finishing: "var(--sr-st3)", handover: "var(--sr-st4)", keys: "var(--sr-st5)" };
var MARK_NAMES = { superstructure: "Frame", finishing: "Finishes payment", handover: "Handover", keys: "Keys" };
function ticksOf(lo, hi, count = 4) {
  const raw = (hi - lo) / count || 1;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step2 = [1, 2, 2.5, 5, 10].map((k) => k * p).find((v) => v >= raw) ?? 10 * p;
  return { step: step2, lo: Math.floor(lo / step2) * step2, hi: Math.ceil(hi / step2) * step2 };
}
function rowOfDay(rows, input, day) {
  const key = input.zoomKey(day);
  const i = rows.findIndex((_r, j) => (rows[j + 1]?.key ?? "9999") > key);
  return Math.max(0, i < 0 ? rows.length - 1 : i);
}
function miniChart(rows, input, { series, fmt, height = 180, labels = false, after = null, wide = false, ends = false }, fallback) {
  const format = fmt ?? fallback;
  const W2 = wide ? 1140 : 560;
  const H2 = height;
  const pad = { l: 54, r: ends ? 132 : 14, t: labels ? 26 : 10, b: 24 };
  const iw = W2 - pad.l - pad.r;
  const ih = H2 - pad.t - pad.b;
  const n = Math.max(1, rows.length);
  const slot = iw / n;
  let lo = 0;
  let hi = 0;
  for (const sr of series) {
    for (const r of rows) {
      if (sr.type === "stack") {
        hi = Math.max(hi, sr.parts.reduce((a, p) => a + (p.down ? 0 : p.v(r)), 0));
        lo = Math.min(lo, sr.parts.reduce((a, p) => a + (p.down ? p.v(r) : 0), 0));
        continue;
      }
      if (sr.type === "bars") {
        hi = Math.max(hi, sr.parts.reduce((a, p) => a + Math.max(0, p.v(r) || 0), 0) * (sr.values ? slot < 40 ? 1.28 : 1.12 : 1));
        lo = Math.min(lo, sr.parts.reduce((a, p) => a + Math.min(0, p.v(r) || 0), 0));
        continue;
      }
      const v = sr.type === "band" ? sr.top(r) : sr.v(r);
      hi = Math.max(hi, v);
      lo = Math.min(lo, v);
    }
  }
  const t = ticksOf(lo, hi === lo ? lo + 1 : hi);
  const y = (v) => pad.t + ih * (t.hi - v) / (t.hi - t.lo);
  const cx = (i) => pad.l + (i + 0.5) * slot;
  const parts = [];
  for (let v = t.lo; v <= t.hi + t.step / 2; v += t.step) {
    parts.push(`<line x1="${pad.l}" x2="${W2 - pad.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--rv-line)"${Math.abs(v) < t.step / 2 ? ' stroke-width="1.6"' : ""}/>`);
    parts.push(`<text x="${pad.l - 5}" y="${y(v) + 3.5}" text-anchor="end" font-size="9.5" fill="var(--rv-dim)">${format(v)}</text>`);
  }
  for (const mk of input.marks) {
    const X = cx(rowOfDay(rows, input, mk.day));
    parts.push(`<line x1="${X}" x2="${X}" y1="${pad.t - (labels ? 6 : 0)}" y2="${H2 - pad.b}" stroke="var(--rv-dim)" stroke-dasharray="2 3" opacity="0.7"/>`);
    if (labels) parts.push(`<text x="${X}" y="${pad.t - 10}" text-anchor="${mk.id === "finishing" ? "end" : mk.id === "handover" || mk.id === "keys" ? "start" : "middle"}" font-size="9.5" fill="var(--rv-dim)">${MARK_NAMES[mk.id] ?? mk.name}</text>`);
  }
  const bw = Math.max(1.5, slot * 0.68);
  for (const sr of series) {
    if (sr.type === "stack") {
      const pos = rows.map(() => 0);
      const neg = rows.map(() => 0);
      for (const p of sr.parts) {
        const base = rows.map((_r, i) => p.down ? neg[i] : pos[i]);
        const top = rows.map((r, i) => base[i] + p.v(r));
        rows.forEach((_r, i) => {
          if (p.down) neg[i] = top[i];
          else pos[i] = top[i];
        });
        const up = rows.map((_r, i) => `${cx(i)},${y(top[i])}`);
        const down = rows.map((_r, i) => `${cx(i)},${y(base[i])}`).reverse();
        parts.push(`<polygon points="${[...up, ...down].join(" ")}" fill="${p.color}" opacity="${p.opacity ?? 0.85}" stroke="var(--rv-solid)" stroke-width="1.5" stroke-linejoin="round"/>`);
      }
      continue;
    }
    if (sr.type === "band") {
      const top = rows.map((r, i) => `${cx(i)},${y(sr.top(r))}`);
      const bottom = rows.map((r, i) => `${cx(i)},${y(sr.bottom(r))}`).reverse();
      parts.push(`<polygon points="${[...top, ...bottom].join(" ")}" fill="${sr.color}" opacity="0.28"/>`);
    } else if (sr.type === "bars") {
      rows.forEach((r, i) => {
        let up = 0;
        let down = 0;
        for (const p of sr.parts) {
          const v = p.v(r) || 0;
          if (Math.abs(v) < 0.5) continue;
          const base = v > 0 ? up : down;
          const top = Math.max(base, base + v);
          const bottom = Math.min(base, base + v);
          parts.push(`<rect x="${cx(i) - bw / 2}" width="${bw}" y="${y(top)}" height="${Math.max(0.8, y(bottom) - y(top))}" fill="${p.color}" rx="2" stroke="var(--rv-solid)" stroke-width="1.5"/>`);
          if (v > 0) up += v;
          else down += v;
        }
        if (sr.values && up > 0.5 && slot >= 12) {
          const label = (sr.fmt ?? format)(up);
          const X = cx(i);
          const Y = y(up) - 4;
          parts.push(slot < 40 ? `<text transform="translate(${X + 3.2} ${Y}) rotate(-90)" font-size="9.5" font-weight="600" fill="var(--rv-ink)">${label}</text>` : `<text x="${X}" y="${Y}" text-anchor="middle" font-size="10" font-weight="600" fill="var(--rv-ink)">${label}</text>`);
        }
      });
    } else {
      const pts = rows.map((r, i) => [cx(i), y(sr.v(r))]);
      const line = sr.step ? pts.map(([x, yy], i) => i ? `${x - slot / 2},${pts[i - 1][1]} ${x - slot / 2},${yy} ${x},${yy}` : `${x - slot / 2},${yy} ${x},${yy}`).join(" ") : pts.map((p) => p.join(",")).join(" ");
      if (sr.area) parts.push(`<polygon points="${pts[0]?.[0]},${y(0)} ${line} ${pts.at(-1)?.[0]},${y(0)}" fill="${sr.color}" opacity="0.16"/>`);
      parts.push(`<polyline points="${line}" fill="none" stroke="${sr.color}" stroke-width="${sr.width ?? 2}"${sr.dash ? ` stroke-dasharray="${sr.dash}"` : ""}/>`);
      if (sr.dots) for (const [px, py] of pts) parts.push(`<circle cx="${px}" cy="${py}" r="3" fill="${sr.color}" stroke="var(--rv-solid)" stroke-width="1.5"/>`);
    }
  }
  const every = Math.max(1, Math.ceil(n / (iw / 46)));
  rows.forEach((r, i) => {
    if (i % every === 0) parts.push(`<text x="${cx(i)}" y="${H2 - 6}" text-anchor="middle" font-size="9.5" fill="var(--rv-dim)">${r.label}</text>`);
  });
  if (ends) {
    const lastRow = rows.at(-1);
    const tags = series.filter((sr) => sr.type === void 0 && Boolean(sr.name)).map((sr) => ({ sr, yy: y(sr.v(lastRow)), v: sr.v(lastRow) })).sort((a, b) => a.yy - b.yy);
    for (let k = 1; k < tags.length; k++) tags[k].yy = Math.max(tags[k].yy, tags[k - 1].yy + 14);
    const X = cx(rows.length - 1);
    for (const t2 of tags) {
      parts.push(`<circle cx="${X}" cy="${y(t2.v)}" r="4" fill="${t2.sr.color}" stroke="var(--rv-solid)" stroke-width="2"/>`);
      parts.push(`<text x="${X + 10}" y="${t2.yy + 4}" font-size="11" fill="var(--rv-ink)"><tspan font-weight="700">${format(t2.v)}</tspan> <tspan fill="var(--rv-dim)">${t2.sr.name}</tspan></text>`);
    }
  }
  if (after) parts.push(after({ cx, y, rows, slot, pad, W: W2, H: H2 }));
  parts.push(`<line class="cp-sr-hl" x1="0" x2="0" y1="${pad.t}" y2="${H2 - pad.b}" stroke="var(--rv-ink)" stroke-width="1" opacity="0.5" visibility="hidden"/>`);
  return { svg: `<svg viewBox="0 0 ${W2} ${H2}" width="100%" xmlns="http://www.w3.org/2000/svg" font-family="inherit">${parts.join("")}</svg>`, geo: { W: W2, pad, slot, n } };
}
var legendOf = (items) => el("span", { className: "cp-sr-legend" }, ...items.map(([t, c, dash]) => el("span", {}, el("i", { style: dash ? { borderTop: `2px dashed ${c}`, background: "none", height: "0" } : { background: c } }), t)));
function hoverChart(svg, geo, rows, idle, tipOf) {
  const holder = el("div", { className: "cp-sr-svg" });
  holder.innerHTML = svg;
  const tip = el("p", { className: "cp-sr-tip" }, idle);
  const svgEl2 = holder.firstElementChild;
  const line = svgEl2.querySelector(".cp-sr-hl");
  svgEl2.addEventListener("mousemove", (e) => {
    const rect = svgEl2.getBoundingClientRect();
    const xv = (e.clientX - rect.left) * geo.W / rect.width;
    const k = Math.max(0, Math.min(rows.length - 1, Math.floor((xv - geo.pad.l) / geo.slot)));
    const X = geo.pad.l + (k + 0.5) * geo.slot;
    line.setAttribute("x1", String(X));
    line.setAttribute("x2", String(X));
    line.setAttribute("visibility", "visible");
    const row = rows[k];
    tip.textContent = `${row.label}: ${tipOf(row)}`;
  });
  svgEl2.addEventListener("mouseleave", () => {
    line.setAttribute("visibility", "hidden");
    tip.textContent = idle;
  });
  return [holder, tip];
}
function chartGrid(b, rows, input, result, invShare = 0, { only = null, tabKey = "all" } = {}) {
  const { s, usd, short: short2 } = b;
  let cumOut = 0;
  let cumBuyers = 0;
  let cumEquity = 0;
  let cumRepay = 0;
  let cumDiv = 0;
  let profitSeen = 0;
  let cumDist = 0;
  const payEvery = s.repay === "quarter" ? 3 : 1;
  const buffer0 = input.buffer ?? 0;
  const dayLow = /* @__PURE__ */ new Map();
  for (const d of result.days ?? []) {
    const k3 = input.zoomKey(d.day < input.start ? input.start : d.day);
    dayLow.set(k3, Math.min(dayLow.get(k3) ?? Infinity, d.cash));
  }
  const lowAfter = new Array(rows.length + 1).fill(Infinity);
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i];
    lowAfter[i] = Math.min(lowAfter[i + 1], dayLow.get(r.key) ?? Infinity, r.cash);
  }
  rows.forEach((r, i) => {
    cumOut += r.out;
    cumBuyers += r.sales;
    cumEquity += r.equity;
    cumRepay += r.repay;
    profitSeen = Math.max(profitSeen, r.net - (r.kind ?? 0));
    const last2 = i === rows.length - 1;
    const payDay = s.repay === "end" ? last2 : s.repay !== "none" && (last2 || (s.zoom === "month" ? i % payEvery === 0 : true));
    const free = Math.min(r.cash, lowAfter[i + 1]) - buffer0 - cumDist;
    const pay = payDay ? Math.max(0, Math.min(Math.max(0, profitSeen) - cumDist, free)) : 0;
    r.div = invShare * pay;
    r.divMs = (1 - invShare) * pay;
    cumDist += pay;
    r.close = last2 ? Math.max(0, r.cash - cumDist) : 0;
    cumDist += r.close;
    cumDiv += r.div;
    Object.assign(r, { cumOut, cumBuyers, cumEquity, cumRepay, cumDiv, cumDist, cumPaid: cumRepay + cumDiv, balance: r.cash - cumDiv, flow: r.sales + r.equity - r.out - r.repay - r.div - r.divMs - r.close, bank: r.cash - cumDist });
  });
  const book = input.holders.reduce((a, e) => a + (e.plan || 0), 0);
  const limits = input.holders.reduce((a, e) => a + e.amount, 0);
  const alt = cashOf({ ...input, equityCap: null, equity: input.holders.map((e) => ({ ...e, amount: e.plan || 0 })) }, result.sales);
  const lowOf = (days2) => {
    const m3 = /* @__PURE__ */ new Map();
    for (const d of days2) {
      const k3 = input.zoomKey(d.day < input.start ? input.start : d.day);
      m3.set(k3, Math.min(m3.get(k3) ?? Infinity, d.cash));
    }
    let carry = input.opening ?? 0;
    return rows.map((r) => {
      const v = m3.get(r.key);
      if (v != null) carry = v;
      return v ?? carry;
    });
  };
  const lowMain = lowOf(result.days);
  const lowAlt = lowOf(alt.days);
  rows.forEach((r, i) => Object.assign(r, { lowMain: lowMain[i], lowAlt: lowAlt[i] }));
  const shortOf = (days2) => days2.reduce((m3, d) => d.cash < m3.cash ? d : m3, { cash: Infinity, day: null });
  const altShort = shortOf(alt.days);
  const mainShort = shortOf(result.days);
  const buffer = input.buffer ?? 0;
  const twoLines = Math.abs(book - limits) > 500 && altShort.cash < buffer - 0.5;
  const needK = input.target ?? Math.round(result.equityUsed);
  const total = input.units.length;
  const terms = input.terms;
  const upfront = (saleDay) => {
    const spa = addDays(saleDay, terms.spaDays ?? 0);
    return (terms.deposit ?? 0) + terms.stages.reduce((a, st) => a + (st.day && st.day <= spa ? st.share : 0), 0);
  };
  const avgPrice = input.units.reduce((a, u) => a + u.price, 0) / (total || 1);
  for (const r of rows) {
    r.upfront = upfront(r.key.length === 7 ? `${r.key}-15` : r.key);
    r.upfrontSold = r.sold.length ? r.sold.reduce((a, x) => a + upfront(x.day), 0) / r.sold.length : 0;
  }
  const lateSold = result.sales.filter((x) => upfront(x.day) > (terms.deposit ?? 0) + 1e-9).length;
  const pastBy = /* @__PURE__ */ new Map();
  for (const [day, v] of input.prog.past) {
    const k4 = periodOf(day, s.zoom);
    pastBy.set(k4, (pastBy.get(k4) ?? 0) + v * input.rate);
  }
  const pastTotal = [...pastBy.values()].reduce((a, b2) => a + b2, 0);
  const spendRows = [];
  if (pastBy.size) {
    const firstKey = rows[0].key;
    for (let d = [...pastBy.keys()].sort()[0]; ; ) {
      const k4 = periodOf(d.length === 7 ? `${d}-01` : d, s.zoom);
      if (k4 >= firstKey) break;
      spendRows.push(historyRow(k4, periodLabel(k4, s.zoom), pastBy.get(k4) ?? 0));
      d = s.zoom === "month" ? k4.endsWith("-12") ? `${Number(k4.slice(0, 4)) + 1}-01` : `${k4.slice(0, 5)}${String(Number(k4.slice(5, 7)) + 1).padStart(2, "0")}` : addDays(k4, 7);
    }
  }
  const historyCount = spendRows.length;
  for (const r of rows) spendRows.push(Object.assign(Object.create(r), { past: pastBy.get(r.key) ?? 0 }));
  let cumAll = 0;
  for (const r of spendRows) {
    cumAll += r.past + r.out;
    r.cumAll = cumAll;
  }
  const PAST_COLOUR = "color-mix(in srgb, var(--sr-sp1) 45%, var(--rv-solid))";
  const stageParts = [
    { v: (r) => r.reservation + r.deposit, color: STAGE_COLOURS.deposit, name: "Deposit" },
    ...input.terms.stages.map((st) => ({ v: (r) => r.stages[st.id] ?? 0, color: STAGE_COLOURS[st.id] ?? "#999", name: st.name }))
  ];
  const todayLine = (g) => {
    if (!historyCount) return "";
    const X = g.pad.l + historyCount * g.slot + (s.zoom === "month" ? g.slot * (Number(input.start.slice(8, 10)) / 31) : 0);
    return `<line x1="${X}" x2="${X}" y1="${g.pad.t}" y2="${g.H - g.pad.b}" stroke="var(--rv-ink)" stroke-width="1.2"/><text x="${X + 5}" y="${g.pad.t + 11}" font-size="10" font-weight="700" fill="var(--rv-ink)">Today</text>`;
  };
  const shortLine = (g) => {
    if (!mainShort.day || mainShort.cash >= buffer - 0.5) return "";
    const X = g.cx(rowOfDay(g.rows, input, mainShort.day));
    return `<line x1="${X}" x2="${X}" y1="${g.pad.t}" y2="${g.H - g.pad.b}" stroke="var(--rv-bad)" stroke-width="2"/><text x="${X + 6}" y="${g.pad.t + 12}" font-size="11.5" font-weight="700" fill="var(--rv-ink)">Cash short by ${usd(buffer - mainShort.cash)} on ${dayText(mainShort.day)}</text>`;
  };
  const defs = [
    {
      tab: "Sales pace",
      title: "Sales each month",
      question: "How many residences are sold in each period?",
      legend: [["Sold in the period", C2.units]],
      chart: { labels: true, fmt: (v) => String(Math.round(v)), series: [{ type: "bars", values: true, parts: [{ v: (r) => r.sold.length, color: C2.units }] }] },
      tip: (r) => `${r.sold.length ? `${r.sold.map((x) => x.unit.id).join(", ")} sold` : "no sale"} \xB7 ${r.soldTotal} of ${total} sold`,
      idle: `${total} units, ${s.mode === "pace" ? `${s.count} a ${s.every}` : "latest dates"}. Last sale ${dayText(result.sales.at(-1)?.day)}.`
    },
    {
      tab: "Spending",
      title: "Spending each month",
      question: "How much is spent in each period?",
      rows: spendRows,
      legend: [...pastTotal ? [["Works done (before today)", PAST_COLOUR]] : [], ["Construction (works + contingency)", "var(--sr-sp1)"], ["Sales commission", "var(--sr-sp3)"], ["Show residence, project contingency, other costs", "var(--sr-sp2)"]],
      chart: { labels: true, series: [
        { type: "bars", values: true, parts: [{ v: (r) => r.past, color: PAST_COLOUR }, { v: (r) => r.works, color: "var(--sr-sp1)" }, { v: (r) => r.commission, color: "var(--sr-sp3)" }, { v: (r) => r.costs, color: "var(--sr-sp2)" }] }
      ], after: todayLine },
      tip: (r) => `${r.past > 0.5 ? `works done ${short2(r.past)}${r.out > 0.5 ? " \xB7 " : ""}` : ""}${r.out > 0.5 ? `to spend ${short2(r.out)} (works ${short2(r.works)}${r.costs > 0.5 ? ` \xB7 other costs ${short2(r.costs)}` : ""}${r.commission > 0.5 ? ` \xB7 commission ${short2(r.commission)}` : ""})` : r.past > 0.5 ? "" : "no spend"} \xB7 total ${short2(r.cumAll)}`,
      idle: ""
    },
    {
      tab: "Cash flow",
      title: "Money in and out each month",
      question: "What comes in and goes out in each period?",
      legend: [["Buyer payments", C2.buyers], ["Shareholder money in", C2.equity], ["Construction (works + contingency)", "var(--sr-sp1)"], ["Sales commission", "var(--sr-sp3)"], ["Show residence, project contingency, other costs", "var(--sr-sp2)"], ["Shareholders: capital back", C2.invest], ["Shareholders: profit share", "var(--sr-net)"]],
      chart: {
        labels: true,
        series: [
          { type: "bars", parts: [
            { v: (r) => r.sales, color: C2.buyers },
            { v: (r) => r.equity, color: C2.equity },
            { v: (r) => -r.works, color: "var(--sr-sp1)" },
            { v: (r) => -r.commission, color: "var(--sr-sp3)" },
            { v: (r) => -r.costs, color: "var(--sr-sp2)" },
            { v: (r) => -r.repay, color: C2.invest },
            { v: (r) => -(r.div + r.divMs + r.close), color: "var(--sr-net)" }
          ] }
        ],
        after: shortLine
      },
      tip: (r) => {
        const ins = [["buyers", r.sales], ["shareholders", r.equity]].filter(([, v]) => v > 0.5);
        const outs = [["construction", r.works], ["commission", r.commission], ["other costs", r.costs], ["capital back", r.repay], ["profit share", r.div + r.divMs + r.close]].filter(([, v]) => v > 0.5);
        return `in ${short2(r.sales + r.equity)}${ins.length ? ` (${ins.map(([a, v]) => `${a} ${short2(v)}`).join(" + ")})` : ""} \xB7 out ${short2(r.out + r.repay + r.div + r.divMs + r.close)}${outs.length ? ` (${outs.map(([a, v]) => `${a} ${short2(v)}`).join(" + ")})` : ""} \xB7 cash in the bank ${short2(r.bank)}`;
      },
      idle: ""
    },
    {
      tab: "Money in and out",
      title: "2. Money in and money out",
      question: "Is there enough money to build?",
      legend: [["Spent on the works", C2.spend], ["Paid by buyers", C2.buyers], ["Gap: paid by the shareholders", "color-mix(in srgb, var(--sr-spend) 35%, transparent)"], ["Shareholder money in", C2.equity, true]],
      chart: { labels: true, series: [
        { type: "band", top: (r) => r.cumOut, bottom: (r) => Math.min(r.cumOut, r.cumBuyers), color: C2.spend },
        { v: (r) => r.cumEquity, color: C2.equity, dash: "5 3", name: "shareholders" },
        { v: (r) => r.cumBuyers, color: C2.buyers, name: "buyers" },
        { v: (r) => r.cumOut, color: C2.spend, name: "spent" }
      ] },
      tip: (r) => `spent ${short2(r.cumOut)} \xB7 buyers paid ${short2(r.cumBuyers)} \xB7 ${r.cumOut > r.cumBuyers ? `gap ${short2(r.cumOut - r.cumBuyers)}` : `buyers ahead by ${short2(r.cumBuyers - r.cumOut)}`} \xB7 shareholder money in ${short2(r.cumEquity)}`,
      idle: ""
    },
    {
      tab: "Funding",
      title: "3. Funding",
      question: "Where does the money come from?",
      legend: [["Buyer payments (total)", C2.buyers], ["Shareholder money in from today (total)", C2.equity], ["Paid to the shareholders: capital + profit (total)", C2.equity, true], ["Money in, less paid to the shareholders", "var(--rv-ink)"]],
      chart: { labels: true, series: [
        { v: (r) => r.cumBuyers + r.cumEquity - r.cumPaid, color: "var(--rv-ink)", area: true, width: 2.4, name: "net money in" },
        { v: (r) => r.cumEquity, color: C2.equity, width: 2.2, name: "shareholders in" },
        { v: (r) => r.cumPaid, color: C2.equity, dash: "6 4", width: 2.2, name: "paid to shareholders" },
        { v: (r) => r.cumBuyers, color: C2.buyers, width: 2.2, name: "buyers" }
      ] },
      tip: (r) => `buyers ${short2(r.cumBuyers)} \xB7 shareholder money in ${short2(r.cumEquity)} \xB7 paid to the shareholders ${short2(r.cumPaid)} (capital ${short2(r.cumRepay)} + profit ${short2(r.cumDiv)})${r.repay + r.div > 0.5 ? `, ${short2(r.repay + r.div)} this period` : ""}`,
      idle: ""
    },
    {
      tab: "Payback",
      title: "4. Payback",
      question: "When does everyone get their money back?",
      legend: [["Net: cash less the shareholder capital still in", C2.net]],
      chart: {
        labels: true,
        series: [{ v: (r) => r.net, color: C2.net, area: true, width: 2.4 }],
        after: (g) => {
          const out = [];
          if (result.breakEven) {
            const X = g.cx(rowOfDay(g.rows, input, result.breakEven));
            out.push(`<circle cx="${X}" cy="${g.y(0)}" r="4.5" fill="${C2.net}"/><text x="${X - 6}" y="${g.y(0) - 7}" text-anchor="end" font-size="10" font-weight="700" fill="var(--rv-ink)">Break-even ${dayText(result.breakEven)}</text>`);
          }
          const last2 = g.rows.length - 1;
          out.push(`<text x="${g.cx(last2)}" y="${g.y(g.rows[last2].net) - 7}" text-anchor="end" font-size="10" font-weight="700" fill="var(--rv-ink)">Profit ${short2(result.profit)}</text>`);
          return out.join("");
        }
      },
      tip: (r) => `net ${short2(r.net)}${r.net >= 0 ? " (all shareholder capital can be paid back)" : ""}`,
      idle: result.breakEven ? `Below zero: shareholder capital is still in the works. Above zero after ${dayText(result.breakEven)}: profit.` : "The net does not come back above zero."
    },
    {
      tab: "Account balance",
      title: "5. Account balance",
      question: "How much money is in the bank account?",
      legend: [["Buyer payments", C2.buyers], ["Shareholder money in", C2.equity], ["Spent", C2.spend], ["Paid to the shareholders", C2.invest], ["Account balance", "var(--rv-ink)"]],
      chart: { labels: true, series: [
        { type: "stack", parts: [
          { v: (r) => r.cumBuyers, color: C2.buyers },
          { v: (r) => r.cumEquity, color: C2.equity },
          { v: (r) => -r.cumOut, color: C2.spend, down: true },
          { v: (r) => -r.cumPaid, color: C2.invest, down: true }
        ] },
        { v: (r) => r.balance, color: "var(--rv-ink)", width: 2.6, name: "balance" }
      ] },
      tip: (r) => `buyers ${short2(r.cumBuyers)} + shareholders ${short2(r.cumEquity)} \u2212 spent ${short2(r.cumOut)} \u2212 paid to the shareholders ${short2(r.cumPaid)} = balance ${short2(r.balance)}`,
      idle: ""
    },
    {
      tab: "Buyer payments",
      title: "6. Buyer payments",
      question: "What do buyers pay each period?",
      legend: stageParts.map((p) => [p.name, p.color]),
      chart: { labels: true, series: [{ type: "bars", values: true, parts: stageParts }] },
      tip: (r) => {
        const list2 = stageParts.map((p) => [p.name, p.v(r)]).filter(([, v]) => v > 0.5);
        return list2.length ? list2.map(([a, v]) => `${a} ${short2(v)}`).join(" \xB7 ") : "no payment";
      },
      idle: "The peaks are the catch-up payments of late buyers after the frame and the finishes."
    },
    {
      tab: "Price at signing",
      title: "7. Price at signing",
      question: "How much must a new buyer pay at the SPA?",
      legend: [["Share of the price due at the SPA", "var(--rv-ink)"], ["Units sold in the period", C2.units]],
      chart: { labels: true, fmt: (v) => `${Math.round(v)}%`, series: [
        { type: "bars", parts: [{ v: (r) => r.upfrontSold * 100, color: C2.units }] },
        { v: (r) => r.upfront * 100, color: "var(--rv-ink)", step: true, area: true, name: "due at the SPA" }
      ] },
      tip: (r) => `a buyer who signs now pays ${Math.round(r.upfront * 100)}% at the SPA (about ${short2(r.upfront * avgPrice)} for the average unit)${r.sold.length ? ` \xB7 sold: ${r.sold.map((x) => x.unit.id).join(", ")}` : ""}`,
      idle: `${Math.round((terms.deposit ?? 0) * 100)}% before the frame, then the stages already done are due at the SPA; 100% after the keys. ${lateSold} of ${result.sales.length} buyers pay more than the deposit at the SPA.`
    }
  ];
  const last = rows.at(-1);
  const first = rows[0];
  const handoverDay = input.marks.find((m2) => m2.id === "handover")?.day;
  const keysDay = input.marks.find((m2) => m2.id === "keys")?.day ?? handoverDay;
  const beforeKeys = keysDay ? result.sales.filter((x) => x.day < keysDay).length : result.sales.length;
  const beforeHandover = handoverDay ? result.sales.filter((x) => x.day < handoverDay).length : result.sales.length;
  const crossAt = rows.findIndex((_r, i) => rows.slice(i).every((q) => q.cumBuyers >= q.cumOut));
  const gapTop = rows.reduce((m2, r) => r.cumOut - r.cumBuyers > m2.v ? { v: r.cumOut - r.cumBuyers, r } : m2, { v: 0, r: null });
  const lumps = rows.filter((r) => r.equity > 0.5);
  const repays = rows.filter((r) => r.repay > 0.5);
  const low = rows.reduce((m2, r) => r.net < m2.net ? r : m2, first);
  const worksEnd = handoverDay ? rows.filter((r) => r.key <= handoverDay.slice(0, r.key.length)) : rows;
  const balLow = worksEnd.length ? worksEnd.slice(1).reduce((m2, r) => r.balance < m2.balance ? r : m2, worksEnd[0]) : null;
  const balTop = rows.reduce((m2, r) => r.balance > m2.balance ? r : m2, first);
  const worksTotal = rows.reduce((a, r) => a + r.works, 0);
  const costsTotal = rows.reduce((a, r) => a + r.costs, 0);
  const commTotal = rows.reduce((a, r) => a + r.commission, 0);
  const spendTop = rows.reduce((m2, r) => r.out > m2.out ? r : m2, first);
  const half = rows.find((r) => r.cumOut >= last.cumOut / 2);
  const bankLow = (handoverDay ? rows.filter((r) => r.key <= handoverDay.slice(0, r.key.length)) : rows).slice(1).reduce((m2, r) => r.bank < m2.bank ? r : m2, { bank: Infinity, label: "\u2014" });
  const payTop = rows.reduce((m2, r) => r.sales > m2.sales ? r : m2, first);
  const pct = (v) => `${Math.round(v * 100)}%`;
  const contingencyRate = b.val(input.k.constructionRate);
  const finishing = terms.stages.find((x) => x.id === "finishing");
  const texts = [
    {
      about: "The bars show the residences sold in each period, with their number. The dotted lines are the payment dates: frame, finishes, handover and keys. The chart below shows the total sold to date.",
      read: `The rhythm is ${s.mode === "pace" ? `${s.count} sale a ${s.every}` : "the latest dates that keep the cash above the minimum"}, from ${dayText(result.sales[0]?.day)}. The last of the ${total} units is sold on ${dayText(result.sales.at(-1)?.day)}. ${beforeHandover} units are sold before handover and ${beforeKeys} before the keys (${dayText(keysDay)}). The ${result.sales.length - beforeKeys} units sold after the keys pay the full price at the SPA. To change the rhythm or the first sale, use the tools row.`
    },
    {
      about: 'The bars show the construction spend in each period, from the start of works. Left of the "Today" line: the works done, at their BOQ value, on the dates that the programme logic gives (the real dates are not recorded). Right of it: the works still to do with their construction contingency (the same rate in each work package), the project contingency pro rata to the works, the show residence and other costs, and the sales commission paid at each SPA. The value of each bar is above it. The chart below shows the total spent to date. The costs paid before today (land and fees) are not in the chart; what is still to pay of each cost (Spending tab) is.',
      read: `Construction in the business plan: ${usd(input.planConstruction ?? 0)} (BOQ + ${Math.round(contingencyRate * 1e3) / 10}% contingency). Of this, ${usd(pastTotal || (input.worksToDate ?? 0))} of works is done before today${spendRows[0]?.history ? `, from ${spendRows[0].label}` : ""}, and paid from the ${short2(input.equityIn)} already funded. Still to spend: works and contingency ${short2(worksTotal)}, show residence and other costs ${short2(costsTotal)}, commission ${short2(commTotal)}, so ${short2(last.cumOut)} from today and ${short2(pastTotal + last.cumOut)} with the works done. The highest period is ${spendTop.label} with ${short2(spendTop.out)}. ${half ? `Half of the spend is reached in ${half.label}. ` : ""}${handoverDay ? "After handover, only the commission of the late sales is left." : ""}`
    },
    {
      about: "Each bar is one period. Above zero: the money that comes in, from the buyers (aqua) and the shareholders (blue). Below zero: the money that goes out, for construction (orange), sales commission (violet), show residence and other costs (yellow), the shareholders (light blue: their capital back; green: their profit share). All shareholders follow one rule: they get only the cash that the rest of the project does not need, capital first, shared by what each is owed, then the profit by share. The chart below shows the cash in the bank.",
      read: `${mainShort.cash < buffer - 0.5 ? `The cash in the bank goes below ${buffer ? "the minimum" : "zero"}: short by ${usd(buffer - mainShort.cash)} on ${dayText(mainShort.day)} (red line). The works cannot be paid on that day. To close the gap: drag more shareholder money into the months before (Funding tab), sell earlier, or add a loan.` : `The cash in the bank stays above ${buffer ? "the minimum" : "zero"} all the time. It goes down while the works use a shareholder payment, and up when the next lump sum or the buyer stage payments come in. Its lowest point is ${Math.abs(bankLow.bank) < 1e3 ? "close to zero" : short2(bankLow.bank)} in ${bankLow.label}.`} The shareholders get ${short2(last.cumRepay)} of capital back and ${short2(last.cumDiv + last.close)} of profit share (Shareholders chart, Funding tab). Then the account is at ${Math.abs(last.bank) < 1e3 ? "zero" : short2(last.bank)}.${twoLines && altShort.cash < buffer - 0.5 ? ` With the saved shareholder amounts (${short2(book)}), the cash is short by ${usd(buffer - altShort.cash)} on ${dayText(altShort.day)}.` : ""}`
    },
    {
      about: "The orange line is the total spent: works, contingency, show residence and commission. The aqua line is the total paid by the buyers. The orange area is the spend that the buyers did not pay yet: the shareholders pay this gap. The blue dashed line is the shareholder money put in from today.",
      read: `${gapTop.r ? `The largest gap is ${short2(gapTop.v)} in ${gapTop.r.label}. ` : ""}${crossAt > 0 ? `From ${rows[crossAt].label}, the buyers have paid more than the works cost, and the gap is closed.` : "The buyers do not pay more than the works cost in this plan."}${rows.every((r) => r.cumEquity >= r.cumOut - r.cumBuyers - 0.5) ? " The blue line is always at or above the gap: the shareholder money comes in before it is needed." : ""}`
    },
    {
      about: "The aqua line is the total paid by the buyers. The solid blue line is the total shareholder money put in from today. The dashed blue line is the total paid to the shareholders: first their capital back, then their share of the profit. The white area is the money in, less the money paid to the shareholders.",
      read: `The shareholders put in ${short2(needK)} from today in ${lumps.length} payment${lumps.length === 1 ? "" : "s"} (${lumps.map((r) => `${r.label} ${short2(r.equity)}`).join(", ")}), plus ${short2(input.equityIn)} paid before today. ${repays.length ? `They get their capital back from ${repays[0].label} to ${repays.at(-1).label}, when the cash is more than the rest of the project needs, then the profit: ${short2(last.cumDiv + last.close)}. In total they get ${short2(last.cumPaid + last.close)} for ${short2(needK + input.equityIn)}.` : "The plan does not pay the shareholders back (\u2699 Settings \u2192 Pay back the shareholders)."}`
    },
    {
      about: `The net position: the cash, less the shareholder capital still in (${short2(input.equityIn)} paid before today, plus the money from today, less the capital paid back). Below zero, the money of the shareholders is still in the works. Above zero, the plan makes a profit.`,
      read: `The lowest point is ${short2(low.net)} in ${low.label}. ${result.breakEven ? `The net comes back to zero on ${dayText(result.breakEven)}, ${monthsBetween(input.start, result.breakEven)} months from today: from then, all the money put in can be paid back.` : "The net does not come back to zero."} The profit after the last buyer payment is ${short2(result.profit)} on ${dayText(result.lastDay)}.`
    },
    {
      about: `The money in the bank account, and what it is made of. Above zero: the total paid by the buyers (aqua) and by the shareholders from today (blue). Below zero: the total spent on the works and costs (orange) and paid to the shareholders, capital and profit (light blue). The white line is the balance: money in less money out.${input.opening ? ` It starts with ${short2(input.opening)} in the bank.` : ""}`,
      read: `${balLow ? `Up to handover, the balance stays low (${Math.abs(balLow.balance) < 1e3 ? "close to zero" : short2(balLow.balance)} in ${balLow.label}), because each shareholder payment pays only the next months of works. ` : ""}${repays.length ? `From ${repays[0].label}, the light blue area grows: the shareholders get their capital back, then the profit. ` : ""}${balTop !== last ? `The balance is highest in ${balTop.label} with ${short2(balTop.balance)}. ` : ""} At the end, ${short2(last.balance)} is not paid out yet; it goes to the shareholders by share in the last period.`
    },
    {
      about: `What the buyers pay in each period, by payment stage: the reservation and deposit at the SPA, then the frame (violet), finishes (yellow${finishing?.lead ? `, ${finishing.lead} month${finishing.lead > 1 ? "s" : ""} before the end of the finishes` : ""}), handover (magenta) and keys (blue) stages. The keys come after the de-snagging of each residence, the occupancy permit, the utility meters and the title split.`,
      read: `The highest period is ${payTop.label} with ${short2(payTop.sales)}${keysDay && payTop.key === keysDay.slice(0, payTop.key.length) ? ": all the earlier buyers pay the keys stage" : keysDay && payTop.key > keysDay.slice(0, payTop.key.length) ? ": after the keys, each sale pays the full price at the SPA" : ""}. Before the keys, the peaks come on the stage dates: all the earlier buyers pay that stage on the same day. A buyer who signs after a stage date pays that stage at the SPA (catch-up). The buyers pay ${short2(last.cumBuyers)} in total.`
    },
    {
      about: "The line shows the share of the price that a new buyer must pay at the SPA, if the buyer signs in that period. The bars show the share paid at the SPA by the units that were sold in that period.",
      read: `Before the frame, a buyer pays the ${pct(terms.deposit ?? 0)} deposit at the SPA. After each stage date, that stage is also due at the SPA. After the keys, the full price is due. ${lateSold} of ${result.sales.length} buyers pay more than the deposit at the SPA. A high share at signing can make a sale more difficult: an earlier first sale or a faster rhythm makes it lower.`
    }
  ];
  const follow = [
    ["Sales pace", {
      tab: "Total sold",
      joins: "Sales pace",
      title: "Total sold",
      question: "How many residences are sold to date?",
      height: 230,
      legend: [["Total sold to date", "var(--rv-ink)"]],
      chart: { labels: false, fmt: (v) => String(Math.round(v)), series: [{ v: (r) => r.soldTotal, color: "var(--rv-ink)", step: true, area: true, width: 2.4, name: "sold" }] },
      tip: (r) => `${r.soldTotal} of ${total} sold`
    }, {
      about: `The total of residences sold to date, out of ${total}.`,
      read: `${beforeHandover} of ${total} are sold before handover (${dayText(handoverDay)}) and ${beforeKeys} before the keys. The last sale is on ${dayText(result.sales.at(-1)?.day)}.`
    }],
    ["Spending", {
      tab: "Total spent",
      joins: "Spending",
      title: "Total spent to date",
      question: "How much is spent in total?",
      height: 250,
      rows: spendRows,
      legend: [["Total spent to date", "var(--rv-ink)"]],
      chart: { labels: false, series: [{ v: (r) => r.cumAll, color: "var(--rv-ink)", area: true, width: 2.4, name: "spent" }], after: todayLine },
      tip: (r) => `total spent ${short2(r.cumAll)}`
    }, {
      about: "The total of all the spend to date: the works done before today, then the plan.",
      read: `${short2(pastTotal)} is spent before today; ${short2(pastTotal + last.cumOut)} in total at the end. ${half ? `Half of the spend from today is reached in ${half.label}.` : ""}`
    }],
    ["Cash flow", {
      tab: "Cash in the bank",
      joins: "Cash flow",
      title: "Cash in the bank",
      question: "How much money is in the bank at the end of each period?",
      height: 250,
      legend: [["Cash in the bank (total in \u2212 total out)", "var(--rv-ink)"]],
      chart: { labels: false, series: [{ v: (r) => r.bank, color: "var(--rv-ink)", width: 2.4, dots: true, area: true, name: "in the bank" }], after: shortLine },
      tip: (r) => `cash in the bank ${short2(r.bank)}`
    }, {
      about: "All the money in to date less all the money out to date. It closes at zero.",
      read: mainShort.cash < buffer - 0.5 ? `The cash goes below ${buffer ? "the minimum" : "zero"} on ${dayText(mainShort.day)} (red line).` : `The cash stays above ${buffer ? "the minimum" : "zero"}. Its lowest point up to handover is ${Math.abs(bankLow.bank) < 1e3 ? "close to zero" : short2(bankLow.bank)} in ${bankLow.label}.`
    }]
  ];
  for (const [parent, d, tx] of follow) {
    const i = defs.findIndex((x) => x.tab === parent);
    if (i < 0) continue;
    defs.splice(i + 1, 0, { idle: "", ...d });
    texts.splice(i + 1, 0, tx);
  }
  const ORDER2 = ["Sales pace", "Buyer payments", "Spending", "Cash flow", "Money in and out", "Funding", "Payback", "Account balance", "Price at signing"];
  const order = only ?? ORDER2;
  const rank = (d) => d.joins ? order.indexOf(d.joins) + 0.5 : order.indexOf(d.tab);
  const pairs = defs.map((d, i) => [d, texts[i]]).filter(([d]) => order.includes(d.joins ?? d.tab)).sort((a, c) => rank(a[0]) - rank(c[0]));
  const shownDefs = pairs.map(([d]) => ({ ...d, title: d.title.replace(/^\d+\.\s*/, "") }));
  const shownTexts = pairs.map((x) => x[1]);
  const groups = [];
  shownDefs.forEach((d, i) => {
    const prev = groups.at(-1);
    if (prev && d.joins && shownDefs[prev.items[0]]?.tab === d.joins) prev.items.push(i);
    else groups.push({ tab: d.tab, items: [i] });
  });
  const shown3 = Math.min(groups.length - 1, Math.max(0, b.view.chartTabs[tabKey] ?? 0));
  const bar = el("div", { className: "cp-sr-tabs", role: "tablist" });
  const panel = el("section", { className: "cp-sr-one", role: "tabpanel" });
  const column = (i) => {
    const d = shownDefs[i];
    const text2 = shownTexts[i];
    const list2 = d.rows ?? rows;
    const { svg, geo } = miniChart(list2, input, { ...d.chart, wide: true, height: d.height ?? 340, ends: true }, short2);
    const [box, tip] = hoverChart(svg, geo, list2, "Move the pointer on the chart to see the values of a period.", d.tip);
    return el(
      "div",
      { className: "cp-sr-col" },
      el("div", { className: "cp-sr-mini-head" }, el("h4", {}, d.title), el("small", {}, d.question)),
      legendOf(d.legend),
      box,
      tip,
      el(
        "div",
        { className: "cp-sr-about" },
        el("div", {}, el("b", {}, "What it shows"), el("p", {}, text2.about)),
        el("div", {}, el("b", {}, "How to read it"), el("p", {}, text2.read))
      )
    );
  };
  const draw = (g) => {
    const items = groups[g].items;
    panel.classList.toggle("is-stack", items.length > 1);
    panel.replaceChildren(...items.map((i) => column(i)));
    [...bar.children].forEach((b2, j) => {
      b2.classList.toggle("is-on", j === g);
      b2.setAttribute("aria-selected", String(j === g));
    });
  };
  groups.forEach((grp, g) => bar.append(el("button", { type: "button", role: "tab", className: "cp-sr-tab", onclick: () => {
    b.view.chartTabs = { ...b.view.chartTabs, [tabKey]: g };
    draw(g);
  } }, el("span", {}, String(g + 1)), grp.tab)));
  draw(shown3);
  if (groups.length < 2) return el("div", { className: "cp-sr-charts" }, panel);
  return el("div", { className: "cp-sr-charts" }, bar, panel);
}
function historyRow(key, label, past) {
  return {
    key,
    label,
    past,
    works: 0,
    commission: 0,
    costs: 0,
    out: 0,
    history: true,
    equity: 0,
    repay: 0,
    reservation: 0,
    deposit: 0,
    stages: {},
    sold: [],
    cash: 0,
    sales: 0,
    in: 0,
    kind: 0,
    net: 0,
    soldTotal: 0,
    div: 0,
    divMs: 0,
    close: 0,
    cumOut: 0,
    cumBuyers: 0,
    cumEquity: 0,
    cumRepay: 0,
    cumDiv: 0,
    cumDist: 0,
    cumPaid: 0,
    balance: 0,
    flow: 0,
    bank: 0,
    lowMain: 0,
    lowAlt: 0,
    upfront: 0,
    upfrontSold: 0,
    gap: 0,
    need: 0,
    needHi: 0,
    cumAll: 0
  };
}

// apps/review/src/ui/business/controls.ts
function field2(b, label, value, onchange, { type = "number", step: step2 = "any", suffix = "", title = "", width = null, options = null } = {}) {
  let input;
  if (options) {
    input = el("select", { title }, ...options.map(([v, t]) => el("option", { value: v, selected: String(v) === String(value) }, t)));
  } else {
    const shownValue = suffix === "money" && typeof value === "number" ? Math.round(value * b.fx.factor * 100) / 100 : value;
    input = el("input", { type, step: step2, value: shownValue ?? "", title });
    if (width) input.style.width = width;
  }
  const box = input;
  const toPlan = (x) => suffix === "money" ? x / b.fx.factor : x;
  box.addEventListener("change", () => onchange(type === "number" && !options ? box.value === "" ? 0 : toPlan(Number(box.value)) : box.value));
  return el("label", { className: "cp-sr-field", title }, el("span", {}, label), el("span", { className: "cp-sr-input" }, box, suffix ? el("small", {}, suffix === "money" ? b.fx.symbol.trim() : suffix) : null));
}
function settings(b, input, which = null) {
  const { s, usd } = b;
  const set = (fn) => (v) => b.edit(fn(v));
  const num2 = (fn) => set((v) => fn(Number(v)));
  const text2 = (fn) => set((v) => fn(String(v)));
  const pctSet = (fn) => num2((v) => fn(v / 100));
  const stage = (i, change) => ({ stages: s.stages.map((x, j) => j === i ? { ...x, ...change } : x) });
  const options = input.options.map((o) => [o.id, `${o.name} (${dayText(o.day)})`]);
  const share = s.deposit + s.stages.reduce((a, st) => a + st.share, 0);
  const seg = (items, value, onpick, titles = {}) => el("div", { className: "cp-review-seg cp-sr-seg" }, ...items.map(([id, label]) => el("button", {
    type: "button",
    className: value === id ? "is-on" : "",
    title: titles[id] ?? "",
    onclick: () => onpick(id)
  }, label)));
  const group = (title, hint, ...items) => el("section", { className: "cp-sr-group" }, el("h4", {}, title), hint ? el("p", {}, hint) : null, ...items);
  const holders = input.holders;
  const parts = {};
  parts.sales = group(
    "Sales",
    'Rhythm and first sale: in the tools row. "Find the latest dates" is a check: the latest sale dates that keep the cash above the minimum.',
    el(
      "div",
      { className: "cp-review-seg cp-sr-mode" },
      el("button", { type: "button", className: s.mode === "solve" ? "is-on" : "", onclick: () => b.edit({ mode: "solve" }), title: "The latest sales that keep the cash above the minimum" }, "Find the latest dates"),
      el("button", { type: "button", className: s.mode === "pace" ? "is-on" : "", onclick: () => b.edit({ mode: "pace" }), title: "Type a rhythm and see the cash" }, "Set the rhythm")
    ),
    s.mode === "pace" ? null : field2(b, "Max. sales in 30 days", s.maxPerMonth || "", num2((v) => ({ maxPerMonth: v > 0 ? Math.round(v) : 0 })), { step: 1, title: "Empty: no limit", width: "64px" }),
    s.mode === "pace" ? null : field2(b, "First sale from", s.from ?? input.start, text2((v) => ({ from: v || null })), { type: "date" }),
    field2(b, "Sale order", s.order, text2((v) => ({ order: v })), { options: [["floor", "Lowest floor first"], ["top", "Top floor first"], ["cheap", "Lowest price first"], ["dear", "Highest price first"], ["list", "Unit number"]] })
  );
  parts.payment = group(
    "Payment terms",
    share === 1 ? "The buyer pays these shares of the list price." : `The shares make ${Math.round(share * 100)}%, not 100%.`,
    field2(b, "Reservation fee", s.reservation, num2((v) => ({ reservation: v })), { suffix: "money", width: "76px" }),
    field2(b, "SPA signature after", s.spaDays, num2((v) => ({ spaDays: Math.max(0, Math.round(v)) })), { suffix: "days", step: 1, width: "52px" }),
    field2(b, "Deposit at SPA", Math.round(s.deposit * 1e3) / 10, pctSet((v) => ({ deposit: v })), { suffix: "%", width: "52px" }),
    ...s.stages.map((st, i) => el(
      "div",
      { className: "cp-sr-stage" },
      field2(b, st.name, Math.round(st.share * 1e3) / 10, pctSet((v) => stage(i, { share: v })), { suffix: "%", width: "52px" }),
      field2(b, "when", st.at, text2((v) => stage(i, { at: v })), { options }),
      field2(b, "months before", st.lead ?? 0, num2((v) => stage(i, { lead: Math.round(v) })), { width: "46px", step: 1, title: "The payment is due this many months before the date of the schedule (0: on the date)" })
    ))
  );
  parts.funding = group(
    "Funding",
    null,
    el("span", { className: "cp-sr-label" }, "Shareholder money comes in"),
    seg([["auto", "When the cash needs it"], ["manual", "As dragged"]], s.fundMode ?? "auto", (v) => b.edit({ fundMode: v }), { auto: "Each shareholder pays when the cash would go below the minimum, in the order below, up to its limit", manual: "The amounts by month dragged in the Shareholders chart" }),
    ...s.fundMode === "manual" ? [] : b.drawOrder(holders).map((e, i) => el(
      "div",
      { className: "cp-sr-row" },
      field2(b, `${i + 1}. ${e.name}: at most`, e.cap == null ? "" : Math.round(e.cap * b.fx.factor), text2((v) => {
        const typed = v.trim();
        return { limits: { ...s.limits, [e.name]: typed === "" ? null : Math.max(0, Number(typed.replace(/[, ]/g, "")) / b.fx.factor || 0) } };
      }), { type: "text", suffix: b.fx.symbol.trim(), width: "86px", title: `The most ${e.name} puts in from today. Empty: no limit.${Object.hasOwn(s.limits, e.name) ? "" : " Now the value from the business plan."}` }),
      Object.hasOwn(s.limits, e.name) ? el("button", { type: "button", className: "cp-bp-undo", title: "Back to the value from the business plan", onclick: () => {
        const next = { ...s.limits };
        delete next[e.name];
        b.edit({ limits: next });
      } }, "\u21BA") : null
    )),
    s.fundMode === "manual" ? null : field2(b, "Each payment covers", s.coverMonths ?? 0, num2((v) => ({ coverMonths: Math.max(0, Math.min(24, v)) })), { suffix: "months", width: "56px", step: 1, title: "Each payment is a lump sum: the works and costs of the next months, less the buyer payments of that time. 0: only the shortfall, day by day." }),
    el("span", { className: "cp-sr-label" }, "Pay back the shareholders"),
    seg([["month", "Each month"], ["quarter", "Each quarter"], ["end", "At the end"], ["none", "Not shown"]], s.repay ?? "none", (v) => b.edit({ repay: v }), { month: "Each month, the cash that the rest of the project does not need goes back to the shareholders: capital first, shared by what each is owed", quarter: "The same, each quarter", end: "All at the last buyer payment", none: "The shareholder money stays in the plan" }),
    s.mode === "pace" ? null : el("span", { className: "cp-sr-label" }, "Shareholder money to use"),
    s.mode === "pace" ? null : seg([["fit", "Fit to first sale"], ["amount", "Amount"], ["all", "All"]], s.equityUse, (v) => b.edit({ equityUse: v, ...v === "amount" && s.equityCap == null ? { equityCap: input.equityCap ?? holders.reduce((a, e) => a + e.amount, 0) } : {} }), { fit: "Less investor money, so that the first sale is needed on this date", amount: "Type the investor money", all: "All the money of the investors" }),
    s.mode === "solve" && s.equityUse === "fit" ? field2(b, "First sale on", s.fitTo, text2((v) => ({ fitTo: v || null })), { type: "date", title: "The investor money is cut until the plan needs a sale on this date" }) : null,
    s.mode === "solve" && s.equityUse === "amount" ? field2(b, "Use at most", s.equityCap ?? 0, num2((v) => ({ equityCap: Math.max(0, v) })), { suffix: "money", width: "86px" }) : null,
    s.mode === "solve" && s.equityUse === "fit" && input.equityCap != null ? el("p", { className: "cp-sr-small" }, `Investor money to use: ${usd(input.equityCap)} of ${usd(holders.reduce((a, e) => a + e.amount, 0))}.`) : null,
    field2(b, "Cash at the start", Math.round(input.opening), num2((v) => ({ cashAtStart: Math.abs(v - input.cashLeft) < 1 ? null : Math.max(0, v) })), { suffix: "money", width: "86px", title: `Money in the bank on the status date, not yet spent. Computed: the equity funded before today (${usd(input.equityIn)}) less the costs paid to date (${usd(input.paidToDate)}) = ${usd(input.cashLeft)}. Type this amount again to go back to it.` }),
    field2(b, "Keep at least", s.buffer, num2((v) => ({ buffer: v })), { suffix: "money", width: "86px", title: "The lowest cash you accept" }),
    el("p", { className: "cp-sr-small" }, `Commission ${(input.commission * 100).toFixed(1)}% of the price, paid at the SPA. Other costs still to pay (Spending tab) ${usd(input.costs.reduce((a, x) => a + (x.amount ?? 0), 0))}, at today; the show residence on its day. Exchange rate 1 ${b.modelSymbol} = ${b.planSymbol}${input.rate} (business plan).`)
  );
  const reset = el("button", { type: "button", className: "cp-review-icon cp-sr-reset", title: "Put back the default settings of all the tabs", onclick: () => b.reset() }, "Default settings");
  return el("div", { className: "cp-sr-settings" }, ...which ? [parts[which]] : Object.values(parts), reset);
}
var kpi = (label, value, sub, { warn = null, bad = false } = {}) => el(
  "div",
  { className: `cp-sr-kpi${bad ? " is-bad" : ""}` },
  el("small", {}, label, warn ? el("span", { className: "cp-sr-warn", title: warn }, " \u26A0") : null),
  el("b", {}, value),
  el("span", {}, sub)
);
var kpis = (...tiles) => el("div", { className: "cp-sr-kpis" }, ...tiles);
var tile = (label, value, sub, bad = false) => el("div", { className: `cp-sr-kpi${bad ? " is-bad" : ""}` }, el("small", {}, label), el("b", {}, value), el("span", {}, sub));
var drawer = (b, v, which) => b.view.more ? el("div", { className: "cp-sr-drawer" }, settings(b, v.input, which)) : null;
var gapNote = (b, result) => result.gap ? el("p", { className: "cp-sr-gap" }, `${result.gap.reason} Short by ${b.usd(result.gap.amount)} on ${dayText(result.gap.day)}. Drag more shareholder money into the months before (Funding tab), raise a limit (\u2699 Settings), sell earlier, or add a loan.`) : null;
var rhythmText = (s) => s.mode === "pace" ? `${s.count} sale${s.count > 1 ? "s" : ""} a ${s.every}` : "the latest sale dates";
var add = (box, ...items) => {
  box.append(...items.filter((x) => Boolean(x)));
  return box;
};
function toolsOf({ rhythm = false, scale = true, more = null } = {}) {
  return (b) => {
    const { s } = b;
    const apply = (fn) => (e) => b.edit(fn(e.target.value));
    const seg = (items, value, set) => el("div", { className: "cp-review-seg" }, ...items.map(([id, label]) => el("button", { type: "button", className: value === id ? "is-on" : "", onclick: () => b.edit(set(id)) }, label)));
    const out = [];
    if (rhythm && s.mode === "pace") out.push(
      el("small", { className: "cp-review-lbl is-keep" }, "Rhythm"),
      el("input", { type: "number", min: "1", step: "1", value: s.count, className: "cp-sr-tool-num", title: "Residences sold each period", onchange: apply((x) => ({ count: Math.max(1, Math.round(Number(x) || 1)) })) }),
      el("small", { className: "cp-review-lbl is-keep" }, "a"),
      el("select", { className: "cp-review-select", onchange: apply((x) => ({ every: x })) }, el("option", { value: "month", selected: s.every === "month" }, "month"), el("option", { value: "week", selected: s.every === "week" }, "week")),
      el("small", { className: "cp-review-lbl is-keep" }, "First sale"),
      el("input", { type: "month", className: "cp-review-select", value: (s.from ?? "").slice(0, 7), onchange: apply((x) => ({ from: x ? `${x}-01` : null })) }),
      el("span", { className: "cp-review-sep" })
    );
    else if (rhythm) out.push(el("small", { className: "cp-review-lbl is-keep" }, "Check mode: the latest sale dates"), el("button", { type: "button", className: "cp-review-icon", onclick: () => b.edit({ mode: "pace" }) }, "Back to the rhythm"), el("span", { className: "cp-review-sep" }));
    else out.push(el("small", { className: "cp-review-lbl is-keep", title: "Change the rhythm on the Sales pace tab" }, `Sales: ${rhythmText(s)}${s.mode === "pace" && s.from ? ` from ${dayText(s.from)}` : ""}`), el("span", { className: "cp-review-sep" }));
    if (scale) out.push(el("small", { className: "cp-review-lbl" }, "Scale"), seg([["week", "Weeks"], ["month", "Months"]], s.zoom, (x) => ({ zoom: x })));
    out.push(el("span", { className: "cp-review-spacer" }));
    if (more) out.push(el("button", { type: "button", className: `cp-review-icon${b.view.more ? " is-on" : ""}`, title: more, onclick: () => {
      b.view.more = !b.view.more;
      b.rerender();
    } }, b.view.more ? "\u2699 Hide settings" : "\u2699 Settings"));
    return out;
  };
}

// apps/review/src/ui/business/cash.ts
function renderCash(b, m) {
  if (!m) return el("div", { className: "cp-sr2" });
  const { s, usd, short: short2 } = b;
  const v = b.salesView(m);
  const { input, result, rows, diff, checkText } = v;
  const low = result.days?.length ? result.days.reduce((a, d) => d.cash < a.cash ? d : a, result.days[0]) : null;
  const table = el("table", { className: "cp-cf-table cp-sr-table" });
  table.append(el("thead", {}, el("tr", {}, ...[s.zoom === "month" ? "Month" : "Week of", "Spend", "Investor money", "Buyers pay", "Cash at end", "Net", "Residences sold", "Total sold"].map((h) => el("th", {}, h)))));
  const body = el("tbody");
  for (const r of rows) {
    body.append(el(
      "tr",
      { className: r.cash < s.buffer - 0.5 ? "is-short" : "" },
      el("td", {}, r.label),
      el("td", {}, r.out ? short2(r.out) : ""),
      el("td", {}, [r.equity ? short2(r.equity) : "", r.repay ? `\u2212${short2(r.repay)}` : ""].filter(Boolean).join(" / ")),
      el("td", {}, r.sales ? short2(r.sales) : ""),
      el("td", {}, el("b", {}, short2(r.cash))),
      el("td", { className: r.net >= 0 ? "is-pos" : "is-neg" }, short2(r.net)),
      el("td", { className: "cp-cf-tasks" }, r.sold.map((x) => x.unit.id).join(", ")),
      el("td", {}, String(r.soldTotal))
    ));
  }
  table.append(body);
  const details = el(
    "details",
    { className: "cp-sr-details", open: Boolean(b.view.details), ontoggle: (e) => {
      b.view.details = e.target.open;
    } },
    el("summary", {}, `Details: the ${s.zoom === "month" ? "month" : "week"} table and the checks`),
    table,
    Math.abs(diff) > 1e3 ? el("p", { className: "cp-sr-check" }, checkText) : null,
    el("p", { className: "cp-bp-note" }, `Spend: the programme cost to complete (${short2(input.prog.works * input.rate)} works at 1 ${b.modelSymbol} = ${b.planSymbol}${input.rate}), each task spread over its working days, the construction contingency (${short2(input.contingency)}) and the project contingency (${short2(input.projectContingency)}) pro rata to the works to come, plus the show residence and ${(input.commission * 100).toFixed(1)}% commission at each SPA. Net: the cash less the shareholder capital still in.`)
  );
  return add(
    el("div", { className: "cp-sr2" }),
    gapNote(b, result),
    kpis(
      kpi("Break-even", result.breakEven ? dayText(result.breakEven) : "not reached", result.breakEven ? `${monthsBetween(input.start, result.breakEven)} months from today \xB7 all shareholder capital can be paid back` : "the net stays below zero", { bad: !result.breakEven }),
      kpi("Profit", usd(result.profit), `at the last payment, ${dayText(result.lastDay)}`, { warn: Math.abs(diff) > 1e3 ? checkText : null }),
      result.gap ? kpi("Cash short", usd(result.gap.amount), `on ${dayText(result.gap.day)}`, { bad: true }) : kpi("Lowest cash", low ? usd(Math.abs(low.cash) < 0.5 ? 0 : low.cash) : "\u2014", low ? `on ${dayText(low.day)} \xB7 the works can be paid all the time` : ""),
      kpi("Last buyer payment", dayText(result.lastDay), `sales: ${rhythmText(s)}`)
    ),
    chartGrid(b, rows, input, result, v.invShare, { only: ["Cash flow", "Money in and out", "Account balance"], tabKey: "cash" }),
    details
  );
}
function renderSpend(b, m) {
  const { s, usd, fx } = b;
  const v = m?.tasks?.length ? b.salesView(m) : null;
  const lines = b.costLines(m);
  const sum = (f) => lines.reduce((a, x) => a + f(x), 0);
  const budget = sum((x) => x.budget);
  const paid = sum((x) => Math.min(x.paid, x.budget));
  const over = sum((x) => Math.max(0, x.paid - x.budget));
  const pct = (a, c) => c ? Math.round(100 * a / c) : 0;
  const setPaid = (name, amount2) => b.edit({ paid: { ...s.paid, [name]: amount2 } });
  const resetPaid = (name) => {
    const next = { ...s.paid };
    delete next[name];
    b.edit({ paid: next });
  };
  const input = (value, onchange, { suffix, width = "96px", title = "" }) => {
    const k2 = suffix === "money" ? fx.factor : 1;
    const box = el("input", { type: "number", step: "any", min: "0", value: String(Math.round(value * k2 * 100) / 100), className: "cp-bp-input cp-spend-in", title });
    box.style.width = width;
    box.addEventListener("change", () => onchange((Number(box.value) || 0) / k2));
    box.addEventListener("keydown", (e) => {
      if (e.key === "Enter") box.blur();
    });
    return el("span", { className: "cp-spend-field" }, suffix === "money" ? el("small", {}, fx.symbol.trim()) : null, box, suffix === "%" ? el("small", {}, "%") : null);
  };
  const bar = (a, c) => el("span", { className: "cp-spend-bar", title: `${pct(a, c)}% paid` }, el("i", { style: { width: `${Math.min(100, pct(a, c))}%` } }));
  const body = el("tbody", {}, ...lines.map((x) => el(
    "tr",
    { className: x.derived ? "is-derived" : "" },
    el("td", {}, el("b", {}, x.name), el("small", { className: "cp-spend-how" }, x.how)),
    el("td", { className: "is-num" }, usd(x.budget)),
    el("td", { className: "is-num" }, x.derived ? el("span", { className: "cp-spend-derived", title: "Computed from the progress of the works: change it with the progress of the tasks (Construction planning > Schedule)" }, usd(x.paid), el("small", {}, " \u0192")) : input(x.paid, (a) => setPaid(x.name, a), { suffix: "money", title: "Amount paid to date" })),
    el("td", {}, el(
      "span",
      { className: "cp-spend-prog" },
      bar(x.paid, x.budget),
      x.derived ? el("b", {}, `${pct(x.paid, x.budget)}%`) : input(pct(x.paid, x.budget), (q) => setPaid(x.name, x.budget * Math.min(100, q) / 100), { suffix: "%", width: "58px", title: "Share of the budget paid to date" })
    )),
    el("td", { className: `is-num${x.paid > x.budget + 0.5 ? " is-bad" : ""}` }, x.paid > x.budget + 0.5 ? `${usd(x.paid - x.budget)} over` : el("b", {}, usd(x.budget - x.paid))),
    el("td", { className: "cp-spend-act" }, x.typed ? el("button", { type: "button", className: "cp-bp-undo", title: "Back to the default", onclick: () => resetPaid(x.name) }, "\u21BA") : null)
  )));
  const table = el(
    "table",
    { className: "cp-cf-table cp-spend-table" },
    el("thead", {}, el("tr", {}, ...["Cost", "Budget", "Paid to date", "Progress", "Still to pay", ""].map((h, i) => el("th", { className: i === 1 || i === 2 || i === 4 ? "is-num" : "" }, h)))),
    body,
    el("tfoot", {}, el(
      "tr",
      {},
      el("td", {}, el("b", {}, "Total costs")),
      el("td", { className: "is-num" }, el("b", {}, usd(budget))),
      el("td", { className: "is-num" }, el("b", {}, usd(paid))),
      el("td", {}, el("span", { className: "cp-spend-prog" }, bar(paid, budget), el("b", {}, `${pct(paid, budget)}%`))),
      el("td", { className: "is-num" }, el("b", {}, usd(budget - paid))),
      el("td", {})
    ))
  );
  const funded = b.val(b.keys().funded);
  const gap = funded - paid - over;
  const fundedLabel = b.labelCell("Business Plan", /^\s*Funded as of/i)?.v ?? "Funded before today";
  return add(
    el("div", { className: "cp-sr2" }),
    kpis(
      kpi("Total costs", usd(budget), `${lines.length} cost lines of the business plan`),
      kpi("Paid to date", usd(paid + over), `${pct(paid, budget)}% of the total costs`),
      kpi("Still to pay", usd(budget - paid), `construction ${usd((lines[0]?.budget ?? 0) - (lines[0]?.paid ?? 0))} + other costs ${usd(lines.slice(1).reduce((a, x) => a + Math.max(0, x.budget - x.paid), 0))}`),
      kpi(String(fundedLabel).replace(/^\s*Funded/, "Funded"), usd(funded), Math.abs(gap) < 1 ? "the same as the paid to date" : gap > 0 ? `${usd(gap)} not spent yet: the cash at the start` : `${usd(-gap)} less than the paid to date`, { warn: gap <= -1 ? `The costs paid to date (${usd(paid + over)}) are more than the money funded before today. Some costs paid to date are not funded.` : null })
    ),
    el(
      "section",
      { className: "cp-bp-card" },
      el("h3", {}, "Costs: paid and still to pay"),
      table,
      el("p", { className: "cp-bp-note" }, `Construction: the work done to date in the cost plan, at its BOQ value (\u0192, computed; change it with the progress of the tasks). The other costs: type the amount paid (in ${fx.code}) or the percent. What is still to pay goes into the funding and the cash flow: the other costs at today (the show residence on its day), the commission at each sale. The budgets come from the business plan. The changes stay in this page.`)
    ),
    v ? chartGrid(b, v.rows, v.input, v.result, v.invShare, { only: ["Spending"], tabKey: "spend" }) : null
  );
}

// apps/review/src/finance/business-plan.ts
var colNum = (letters) => [...letters].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
var colName = (n) => {
  let s = "";
  for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s;
  return s;
};
var splitAddr = (addr) => {
  const m = /^([A-Z]+)(\d+)$/.exec(addr);
  return m ? { col: colNum(m[1]), row: Number(m[2]), letters: m[1] } : null;
};
var addrOf = (col, row) => `${colName(col)}${row}`;
var TOKEN = /\s*(?:(\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|("(?:[^"]|"")*")|((?:'[^']+'|[A-Za-z_][A-Za-z0-9_ .]*?)!\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?)|(\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?)|([A-Z][A-Z0-9.]*)(?=\s*\()|(<>|<=|>=|[-+*/^&%(),:<>=]))/y;
function tokenize(text2) {
  const token = new RegExp(TOKEN.source, TOKEN.flags);
  const out = [];
  let i = 0;
  while (i < text2.length) {
    if (/^\s*$/.test(text2.slice(i))) break;
    token.lastIndex = i;
    const m = token.exec(text2);
    if (!m) throw new Error(`Cannot read the formula at "${text2.slice(i, i + 12)}"`);
    i = token.lastIndex;
    if (m[1]) out.push({ t: "num", v: Number(m[1]) });
    else if (m[2]) out.push({ t: "str", v: m[2].slice(1, -1).replace(/""/g, '"') });
    else if (m[3]) {
      const bang = m[3].lastIndexOf("!");
      out.push({ t: "ref", sheet: m[3].slice(0, bang).replace(/^'|'$/g, ""), v: m[3].slice(bang + 1).replace(/\$/g, "") });
    } else if (m[4]) out.push({ t: "ref", sheet: null, v: m[4].replace(/\$/g, "") });
    else if (m[5]) out.push({ t: "fn", v: m[5] });
    else out.push({ t: "op", v: m[6] });
  }
  return out;
}
function parseFormula(formula) {
  const tokens = tokenize(formula.replace(/^=/, ""));
  let p = 0;
  const peek = () => tokens[p];
  const isOp = (...ops) => {
    const tok = peek();
    return tok?.t === "op" && ops.includes(tok.v);
  };
  const take = () => tokens[p++];
  const expect = (v) => {
    if (!isOp(v)) throw new Error(`"${v}" expected in ${formula}`);
    take();
  };
  const LEVELS = [["=", "<>", "<", ">", "<=", ">="], ["&"], ["+", "-"], ["*", "/"], ["^"]];
  const binary = (level) => {
    const ops = LEVELS[level];
    if (!ops) return unary();
    let left = binary(level + 1);
    while (isOp(...ops)) left = { k: "bin", op: take().v, a: left, b: binary(level + 1) };
    return left;
  };
  const unary = () => {
    if (isOp("-")) {
      take();
      return { k: "neg", a: unary() };
    }
    if (isOp("+")) {
      take();
      return unary();
    }
    let node = primary();
    while (isOp("%")) {
      take();
      node = { k: "pct", a: node };
    }
    return node;
  };
  const primary = () => {
    const tok = take();
    if (!tok) throw new Error(`The formula ends too soon: ${formula}`);
    if (tok.t === "num") return { k: "num", v: tok.v };
    if (tok.t === "str") return { k: "str", v: tok.v };
    if (tok.t === "ref") return { k: "ref", sheet: tok.sheet, v: tok.v };
    if (tok.t === "fn") {
      expect("(");
      const args = [];
      if (!isOp(")")) {
        args.push(binary(0));
        while (isOp(",")) {
          take();
          args.push(binary(0));
        }
      }
      expect(")");
      return { k: "fn", name: tok.v, args };
    }
    if (tok.t === "op" && tok.v === "(") {
      const inner = binary(0);
      expect(")");
      return inner;
    }
    throw new Error(`Unexpected "${tok.v}" in ${formula}`);
  };
  const tree = binary(0);
  if (p < tokens.length) throw new Error(`Unexpected "${tokens[p]?.v}" in ${formula}`);
  return tree;
}
function refsOf(tree, sheet) {
  const out = [];
  const walk = (n) => {
    if (n.k === "ref") out.push(...expand(n.sheet ?? sheet, n.v));
    const children = n.k === "fn" ? n.args : n.k === "bin" ? [n.a, n.b] : n.k === "neg" || n.k === "pct" ? [n.a] : [];
    for (const c of children) walk(c);
  };
  walk(tree);
  return out;
}
function expand(sheet, ref) {
  const [a = "", b = a] = ref.split(":");
  const p = splitAddr(a);
  const q = splitAddr(b);
  const keys = [];
  for (let r = Math.min(p.row, q.row); r <= Math.max(p.row, q.row); r++) {
    for (let c = Math.min(p.col, q.col); c <= Math.max(p.col, q.col); c++) keys.push(`${sheet}!${addrOf(c, r)}`);
  }
  return keys;
}
var flat = (args) => args.flatMap((a) => Array.isArray(a) ? flat(a) : [a]);
var nums = (args) => flat(args).filter((v) => typeof v === "number");
var num = (v) => typeof v === "number" ? v : typeof v === "boolean" ? Number(v) : v == null || v === "" ? 0 : Number(v) || 0;
var roundTo = (v, d, how = Math.round) => {
  const k = 10 ** d;
  return how(num(v) * k) / k;
};
var loose = (v) => v;
var FUNCTIONS = {
  SUM: (...a) => nums(a).reduce((s, v) => s + v, 0),
  COUNT: (...a) => nums(a).length,
  COUNTA: (...a) => flat(a).filter((v) => v != null && v !== "").length,
  AVERAGE: (...a) => {
    const n = nums(a);
    return n.length ? n.reduce((s, v) => s + v, 0) / n.length : 0;
  },
  MIN: (...a) => Math.min(...nums(a)),
  MAX: (...a) => Math.max(...nums(a)),
  ABS: (v) => Math.abs(num(v)),
  ROUND: (v, d = 0) => roundTo(v, num(d)),
  ROUNDUP: (v, d = 0) => roundTo(v, num(d), (x) => Math.sign(x) * Math.ceil(Math.abs(x) - 1e-9)),
  ROUNDDOWN: (v, d = 0) => roundTo(v, num(d), Math.trunc),
  CEILING: (v, s = 1) => num(s) ? Math.ceil(num(v) / num(s) - 1e-9) * num(s) : 0,
  FLOOR: (v, s = 1) => num(s) ? Math.floor(num(v) / num(s) + 1e-9) * num(s) : 0,
  IF: (c, a = true, b = false) => c ? a : b,
  IFERROR: (v, alt) => v instanceof Error || typeof v === "number" && !Number.isFinite(v) ? alt : v
};
var messageOf = (error) => error instanceof Error ? error.message : String(error);
function sheetModel(json, { overrides = {} } = {}) {
  const cells = /* @__PURE__ */ new Map();
  for (const [sheet, s] of Object.entries(json.sheets)) {
    for (const [addr, c] of Object.entries(s.cells)) cells.set(`${sheet}!${addr}`, { ...c, sheet, addr });
  }
  const external = new Map(Object.entries(json.external ?? {}));
  const set = new Map(Object.entries(overrides));
  let cache = /* @__PURE__ */ new Map();
  const listeners = /* @__PURE__ */ new Set();
  const treeOf = (cell) => {
    if (cell.tree === void 0) {
      try {
        cell.tree = parseFormula(cell.f ?? "");
      } catch (error) {
        cell.tree = null;
        cell.error = messageOf(error);
      }
    }
    return cell.tree;
  };
  function value(sheet, addr) {
    const key = addr ? `${sheet}!${addr}` : sheet;
    if (set.has(key)) return set.get(key);
    if (cache.has(key)) return cache.get(key);
    const cell = cells.get(key);
    let v;
    if (!cell) v = external.has(key) ? external.get(key) : null;
    else if (!cell.f) v = cell.v;
    else {
      cache.set(key, cell.v);
      const tree = treeOf(cell);
      try {
        v = tree ? evaluate(tree, cell.sheet) : cell.v;
      } catch (error) {
        cell.error = messageOf(error);
        v = cell.v;
      }
    }
    cache.set(key, v);
    return v;
  }
  function evaluate(n, sheet) {
    switch (n.k) {
      case "num":
      case "str":
        return n.v;
      case "ref": {
        const keys = expand(n.sheet ?? sheet, n.v);
        return n.v.includes(":") ? keys.map((k) => value(k)) : value(keys[0]);
      }
      case "neg":
        return -num(evaluate(n.a, sheet));
      case "pct":
        return num(evaluate(n.a, sheet)) / 100;
      case "fn": {
        const fn = FUNCTIONS[n.name];
        if (!fn) throw new Error(`Function ${n.name} is not known`);
        return fn(...n.args.map((a) => evaluate(a, sheet)));
      }
      case "bin": {
        const a = evaluate(n.a, sheet);
        const b = evaluate(n.b, sheet);
        switch (n.op) {
          case "+":
            return num(a) + num(b);
          case "-":
            return num(a) - num(b);
          case "*":
            return num(a) * num(b);
          case "/":
            return num(a) / num(b);
          case "^":
            return num(a) ** num(b);
          case "&":
            return `${a ?? ""}${b ?? ""}`;
          case "=":
            return a === b;
          case "<>":
            return a !== b;
          case "<":
            return loose(a) < loose(b);
          case ">":
            return loose(a) > loose(b);
          case "<=":
            return loose(a) <= loose(b);
          case ">=":
            return loose(a) >= loose(b);
        }
        throw new Error(`Cannot compute ${n.k}`);
      }
    }
  }
  const changed = () => {
    cache = /* @__PURE__ */ new Map();
    for (const fn of listeners) fn();
  };
  return {
    json,
    value,
    cell: (sheet, addr) => cells.get(`${sheet}!${addr}`),
    cellsOf: (sheet) => [...cells.values()].filter((c) => c.sheet === sheet),
    set(key, v) {
      set.set(key, v);
      changed();
    },
    reset(key) {
      if (key == null) set.clear();
      else set.delete(key);
      changed();
    },
    overrides: () => Object.fromEntries(set),
    isSet: (key) => set.has(key),
    isInput: (sheet, addr) => {
      const c = cells.get(`${sheet}!${addr}`);
      return Boolean(c) && !c?.f && typeof c?.v === "number";
    },
    refs: (sheet, addr) => {
      const c = cells.get(`${sheet}!${addr}`);
      const tree = c?.f ? treeOf(c) : null;
      return tree ? refsOf(tree, sheet) : [];
    },
    check() {
      if (set.size) return null;
      const out = [];
      for (const c of cells.values()) {
        if (!c.f) continue;
        const v = value(c.sheet, c.addr);
        const same = typeof c.v === "number" ? Math.abs(num(v) - c.v) <= Math.max(1e-6, Math.abs(c.v) * 1e-9) : String(v ?? "") === String(c.v ?? "");
        if (!same || c.error) out.push({ key: `${c.sheet}!${c.addr}`, formula: c.f, workbook: c.v, page: v, error: c.error });
      }
      return out;
    },
    onChange: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    }
  };
}
function formatCell(v, nf) {
  if (typeof v !== "number") return v == null ? "" : String(v).replace(/�/g, "\u2248");
  if (!Number.isFinite(v)) return "#DIV/0!";
  const parts = (nf ?? "").split(";");
  const neg = v < 0 && parts.length > 1;
  const zero = v === 0 && parts.length > 2;
  let fmt = zero ? parts[2] : neg ? parts[1] : parts[0];
  fmt = fmt ?? "";
  if (zero && /^\s*\\?-\s*$/.test(fmt.replace(/[_*].|"/g, ""))) return "\u2013";
  const clean = fmt.replace(/\[[^\]]*\]/g, "").replace(/_./g, "").replace(/\*./g, "");
  const pct = clean.includes("%");
  const dec = /0\.(0+)/.exec(clean)?.[1]?.length ?? (nf ? 0 : null);
  const n = Math.abs(pct ? v * 100 : v);
  const body = dec == null ? Math.abs(v) >= 1e3 || Number.isInteger(v) ? Math.round(n).toLocaleString("en-US") : Number(n.toPrecision(6)).toLocaleString("en-US") : n.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: clean.includes(",") || !nf });
  const tagged = /\[\$([^-\]]*)/.exec(fmt)?.[1];
  const money = tagged || (/\$/.test(clean) ? "$" : /€/.test(clean) ? "\u20AC" : /£/.test(clean) ? "\xA3" : "");
  const text2 = `${money}${body}${pct ? "%" : ""}`;
  if (v < 0) return neg && clean.includes("(") ? `(${text2})` : `-${text2}`;
  return text2;
}

// apps/review/src/ui/business/inputs.ts
var DEFAULTS = Object.freeze({
  mode: "pace",
  order: "floor",
  count: 1,
  every: "month",
  from: null,
  zoom: "month",
  maxPerMonth: 0,
  reservation: 0,
  spaDays: 30,
  deposit: 0.2,
  stages: [
    { id: "superstructure", name: "Superstructure", share: 0.2, at: "finishes" },
    { id: "finishing", name: "Finishing", share: 0.2, at: "finishesEnd" },
    { id: "handover", name: "Handover", share: 0.2, at: "finishesEnd" },
    { id: "keys", name: "Keys", share: 0.2, at: "finishesEnd" }
  ],
  opening: 0,
  buffer: 0,
  cashAtStart: null,
  equityMode: "needed",
  equityUse: "fit",
  fitTo: null,
  equityCap: null,
  coverMonths: 0,
  repay: "month",
  limits: {},
  fundMode: "auto",
  tranches: {},
  reserve: {},
  showFlatDay: null,
  paid: {},
  planCurrency: "USD",
  otherCurrency: null,
  milestones: null,
  fitOut: null,
  handover: null,
  keys: null,
  paidBefore: []
});
var known = (source) => Object.fromEntries(
  Object.entries(source ?? {}).filter(([key, value]) => Object.hasOwn(DEFAULTS, key) && value !== void 0)
);
function inputsOf(assumptions, saved) {
  return { ...DEFAULTS, ...known(assumptions), ...known(saved) };
}
var businessData = (context) => reviewData(context).business;
function editBusiness(context, change) {
  editReview(context, { business: { ...businessData(context), ...change } });
}
function resetBusiness(context) {
  const { cells } = businessData(context);
  editReview(context, { business: cells ? { cells } : {} });
}

// apps/review/src/ui/business/model.ts
var BP = "Business Plan";
var UNITS2 = "Units";
var at = (addr) => splitAddr(addr) ?? { col: 0, row: 0, letters: "" };
var sheetOf = (key) => {
  const bang = key.indexOf("!");
  return [key.slice(0, bang), key.slice(bang + 1)];
};
function openBusiness(source) {
  const { json, context, money, calendar, rerender, view } = source;
  const saved = businessData(context);
  const s = inputsOf(source.assumptions, saved);
  const plan = sheetModel(json, { overrides: saved.cells ?? {} });
  const derivedKeys = /* @__PURE__ */ new Map();
  const derivedLabels = /* @__PURE__ */ new Map();
  const planSymbol = (symbolOf(s.planCurrency) ?? "$").trim();
  const modelSymbol = currency(money);
  const milestoneRe = s.milestones ? new RegExp(s.milestones) : null;
  const fitOutRe = s.fitOut ? new RegExp(s.fitOut) : null;
  const paidRe = s.paidBefore.map((p) => new RegExp(p, "i"));
  const cellAt = (key) => plan.cell(...sheetOf(key));
  const labelCell = (sheet, re) => plan.cellsOf(sheet).find((c) => typeof c.v === "string" && re.test(c.v));
  function keyRightOf(re, sheet = BP, col = null) {
    const label = labelCell(sheet, re);
    if (!label) return null;
    const { row, col: from } = at(label.addr);
    const cells = plan.cellsOf(sheet).map((c) => ({ c, a: at(c.addr) })).filter(({ c, a }) => a.row === row && a.col > from && (c.f || typeof c.v === "number") && (!col || a.letters === col)).sort((p, q) => p.a.col - q.a.col);
    return cells[0] ? `${sheet}!${cells[0].c.addr}` : null;
  }
  const val = (key) => key ? Number(plan.value(key)) || 0 : 0;
  const keys = () => ({
    rate: keyRightOf(/Ex\.?\s*Rate/i),
    constructionAll: keyRightOf(/^\s*CONSTRUCTION\s*$/i, BP, "D"),
    constructionRate: keyRightOf(/^\s*CONSTRUCTION\s*$/i, BP, "C"),
    projectContingency: keyRightOf(/^\s*Project contingency/i, BP, "D"),
    showFlat: keyRightOf(/Show residence|sales gallery/i, BP, "D"),
    marketing: keyRightOf(/Marketing and commission/i, BP, "D"),
    revenue: keyRightOf(/UNIT SALES REVENUE/i, BP, "D"),
    fromSales: keyRightOf(/^\s*From Sales/i, BP, "D"),
    funded: keyRightOf(/^\s*Funded as of/i, BP, "D"),
    profit: keyRightOf(/Profit before tax/i, BP, "D")
  });
  function units() {
    return plan.cellsOf(UNITS2).filter((c) => c.addr.startsWith("A") && /^No\.?\s*\d+/.test(String(c.v))).map((c) => {
      const row = at(c.addr).row;
      const v = (col) => plan.value(UNITS2, `${col}${row}`);
      const status2 = String(v("I") ?? "Available");
      const reserved = v("K");
      return {
        id: String(c.v),
        row,
        floor: Number(v("B")) || 0,
        type: String(v("C") ?? ""),
        area: Number(v("D")) || 0,
        price: Number(v("H")) || 0,
        status: status2,
        buyer: String(v("J") ?? ""),
        soldOn: !/avail/i.test(status2) && typeof reserved === "string" && /^\d{4}-\d{2}-\d{2}/.test(reserved) ? reserved.slice(0, 10) : null
      };
    });
  }
  const spendOf = (m) => {
    let spend = source.spendCache.get(m);
    if (!spend) {
      spend = programmeSpend(m, { calendar, contingencyAt: "end" });
      source.spendCache.set(m, spend);
    }
    return spend;
  };
  const milestoneTasks = (m) => (m?.tasks ?? []).filter((t) => (milestoneRe ? milestoneRe.test(t.id) : t.milestone) && t.finish);
  const shortId = (id) => (milestoneRe ? milestoneRe.exec(id)?.[1] : null) ?? id;
  function dateOptions(m) {
    const status2 = m.statusDate ?? m.today ?? "";
    const fitOut = (t) => fitOutRe != null && fitOutRe.test(t.id);
    const fit = m.tasks.filter((t) => fitOut(t) && t.start).map((t) => t.start).filter((d) => d >= status2).sort()[0] ?? null;
    const fitEnd = m.tasks.filter((t) => fitOut(t) && t.finish).map((t) => t.finish).sort().at(-1) ?? null;
    const out = [
      { id: "finishesEnd", name: "End of the interior finishes (last fit-out task)", day: fitEnd },
      { id: "finishes", name: "Start of the interior finishes (first fit-out task)", day: fit }
    ];
    for (const t of milestoneTasks(m)) out.push({ id: t.id, name: `${shortId(t.id)} ${t.name}`, day: t.finish });
    return out;
  }
  function holdersOf(start) {
    const head = labelCell(BP, /^\s*SHAREHOLDERS\s*$/i);
    if (!head) return [];
    const { row, letters } = at(head.addr);
    const eqCol = plan.cellsOf(BP).find((c) => at(c.addr).row === row && /Equity/i.test(String(c.v)))?.addr.replace(/\d+$/, "");
    const profitCol = plan.cellsOf(BP).find((c) => at(c.addr).row === row && /Profit/i.test(String(c.v)))?.addr.replace(/\d+$/, "");
    if (!eqCol) return [];
    const funded = keys().funded;
    const fundedText = /(\d{1,2})[./-](\d{1,2})[./-](\d{4})/.exec(String(labelCell(BP, /^\s*Funded as of/i)?.v ?? ""));
    const fundedDay = fundedText ? `${fundedText[3]}-${(fundedText[2] ?? "").padStart(2, "0")}-${(fundedText[1] ?? "").padStart(2, "0")}` : addDays(start, -1);
    const out = [];
    for (let r = row + 1; r < row + 20; r++) {
      const label = plan.cell(BP, `${letters}${r}`);
      if (!label || typeof label.v !== "string") continue;
      if (/CAPITAL INVESTED|^\s*Total/i.test(label.v)) break;
      const eqKey = `${BP}!${eqCol}${r}`;
      const refs = plan.refs(BP, `${eqCol}${r}`);
      const key = refs.length === 1 ? refs[0] : eqKey;
      const past = Boolean(funded) && key === funded;
      out.push({
        name: label.v.trim(),
        eqKey,
        profitKey: profitCol ? `${BP}!${profitCol}${r}` : null,
        key,
        past,
        pastAmount: past ? val(key) : 0,
        pastDay: past ? fundedDay : null,
        book: Number(cellAt(key)?.v) || 0,
        index: 0,
        cap: null,
        plan: 0,
        future: 0,
        day: start,
        amount: 0
      });
    }
    const others = out.filter((h) => !h.past);
    out.forEach((h, i) => {
      const typed = Object.hasOwn(s.limits, h.name) ? s.limits[h.name] : void 0;
      Object.assign(h, { index: i, cap: typed !== void 0 ? typed : h.past ? 0 : h === others.at(-1) ? null : h.book, plan: 0, future: 0, day: start });
      h.amount = h.cap ?? 0;
    });
    return out;
  }
  function profitSplit(holders) {
    const profit = val(keys().profit);
    const capT = holders.reduce((a, h) => a + h.pastAmount + h.future, 0) || 1;
    const rows = holders.map((h) => {
      const cap = h.pastAmount + h.future;
      return { name: h.name, cap, fraction: cap / capT, profit: profit * cap / capT };
    });
    return { profit, rows, of: (name) => rows.find((r) => r.name === name) };
  }
  const drawOrder = (holders) => [...holders.filter((h) => !h.past), ...holders.filter((h) => h.past)];
  function marketingFull() {
    const k = keys();
    if (!k.marketing || !plan.isSet(k.marketing)) return val(k.marketing);
    const savedRate = (Number(cellAt(k.marketing)?.v) || 0) / (Number(cellAt(k.revenue ?? "")?.v) || 1);
    return savedRate * val(k.revenue);
  }
  function keptCommission(kept) {
    const k = keys();
    if (!k.marketing) return;
    const full = marketingFull();
    if (kept < 0.5) {
      if (plan.isSet(k.marketing)) {
        derivedKeys.delete(k.marketing);
        plan.reset(k.marketing);
      }
      return;
    }
    const rate = full / (val(k.revenue) || 1);
    derivedKeys.set(k.marketing, `Marketing and commission at ${(rate * 100).toFixed(1)}% of the sales value, less ${usd(rate * kept)}: no commission on the residences kept for shareholders (${usd(kept)})`);
    const v = full - rate * kept;
    if (Math.abs(val(k.marketing) - v) > 0.5) plan.set(k.marketing, v);
  }
  function worksBudgetOf(k = keys()) {
    return val(k.constructionAll) / (1 + (k.constructionRate ? val(k.constructionRate) : 0));
  }
  function inputOf(m) {
    const k = keys();
    const rate = val(k.rate) || 1;
    const prog = spendOf(m);
    const spend = new Map([...prog.spend].map(([d, v]) => [d, v * rate]));
    const options = dateOptions(m);
    const dayOf2 = (id) => options.find((o) => o.id === id)?.day ?? null;
    const start = prog.status;
    const worksAhead = [...spend.values()].reduce((a, b) => a + b, 0);
    const contingency = Math.max(0, val(k.constructionAll) - worksBudgetOf(k));
    const projectContingency = val(k.projectContingency);
    const projectSpread = [];
    if (worksAhead > 0.5) for (const [day, v] of spend) {
      if (projectContingency > 0.5) projectSpread.push({ name: "Project contingency", amount: projectContingency * v / worksAhead, day });
      spend.set(day, v * (1 + contingency / worksAhead));
    }
    const stages = s.stages.map((st) => ({ ...st, day: monthsBefore(dayOf2(st.at), st.lead ?? 0) }));
    const lastSpend = [...spend.keys()].sort().at(-1) ?? start;
    const end = [lastSpend, ...stages.map((st) => st.day).filter((d) => Boolean(d))].sort().at(-1);
    const revenue = val(k.revenue);
    const allCosts = costLines(m);
    const others = allCosts.filter((x) => !x.derived);
    const paidToDate = allCosts.reduce((a, x) => a + x.paid, 0);
    const cashLeft = Math.max(0, val(k.funded) - paidToDate);
    k.marketingName = k.marketing ? String(plan.value(BP, `B${at(sheetOf(k.marketing)[1]).row}`) ?? "").trim() : null;
    const holders = holdersOf(start);
    return {
      k,
      rate,
      prog,
      options,
      start,
      end,
      contingency,
      projectContingency,
      worksAhead,
      spend,
      equityIn: val(k.funded),
      paidToDate,
      cashLeft,
      opening: s.cashAtStart ?? cashLeft,
      buffer: s.buffer,
      equityMode: s.equityMode,
      coverMonths: s.equityMode === "needed" ? s.coverMonths ?? 0 : 0,
      repay: s.repay ?? "none",
      equityCap: s.mode === "solve" && s.equityUse === "amount" ? s.equityCap : null,
      equity: holders,
      holders,
      owedStart: Object.fromEntries(holders.filter((h) => h.pastAmount > 0.5).map((h) => [h.name, h.pastAmount])),
      // The other costs of the plan: what is still to pay (Spending tab), today; the show residence on its day.
      // The commission: what is still to pay of it, shared over the sales at each SPA.
      costs: [...others.filter((x) => x.id !== k.marketingName).map((x) => ({ name: x.name, amount: Math.max(0, x.budget - x.paid), day: /Show residence|sales gallery/i.test(x.name) ? s.showFlatDay ?? start : start })).filter((x) => x.amount > 0.5), ...projectSpread],
      commission: revenue ? Math.max(0, marketingFull() - (others.find((x) => x.id === k.marketingName)?.paid ?? 0)) / revenue : 0,
      terms: { reservation: s.reservation, spaDays: s.spaDays, deposit: s.deposit, stages },
      units: units(),
      salesFrom: s.from ?? start,
      marks: stages.filter((st) => Boolean(st.day)).map((st) => ({ id: st.id, name: st.name, day: st.day })),
      zoomKey: (day) => s.zoom === "month" ? day.slice(0, 7) : day
    };
  }
  function syncRate() {
    const k = keys().rate;
    const c = shownCurrency(money);
    if (!k || c.code !== s.planCurrency || !(c.rate > 0)) return;
    derivedKeys.set(k, "The exchange rate of the top bar");
    if (Math.abs(val(k) - c.rate) > 1e-12) plan.set(k, c.rate);
  }
  function bpCurrency() {
    const c = shownCurrency(money);
    if (c.code === s.planCurrency) return { code: s.planCurrency, symbol: planSymbol, factor: 1 };
    return { code: c.code, symbol: c.symbol, factor: (c.converted ? c.rate : 1) / (val(keys().rate) || 1) };
  }
  syncRate();
  const cur = bpCurrency();
  const fx = { symbol: cur.symbol, factor: cur.factor, code: cur.code, unit: shownUnit(money) };
  const usd = (v) => unitText(v * fx.factor, fx.symbol, fx.unit);
  const short2 = (v) => rawShort(v * fx.factor, fx.symbol);
  function shareOut(target, pots) {
    let left = target;
    return pots.map((e) => {
      const a = Math.max(0, Math.min(e.cap ?? Infinity, left));
      left -= a;
      return a;
    });
  }
  function fundingNeed(input, result) {
    const byDay2 = /* @__PURE__ */ new Map();
    for (const e of result.events) {
      if (e.kind === "equity" || e.kind === "repay") continue;
      const d = byDay2.get(e.day) ?? { spend: 0, sales: 0 };
      if (e.kind === "works") d.works = (d.works ?? 0) - e.amount;
      if (e.kind === "works" || e.kind === "costs" || e.kind === "commission") d.spend -= e.amount;
      else d.sales += e.amount;
      byDay2.set(e.day, d);
    }
    let spend = 0;
    let sales = 0;
    let works = 0;
    let peak = { day: input.start, need: 0, spend: 0, sales: 0, works: 0 };
    const days2 = [...byDay2.keys()].sort().map((day) => {
      const b = byDay2.get(day);
      spend += b.spend;
      sales += b.sales;
      works += b.works ?? 0;
      const d = { day, need: spend - sales, spend, sales, works };
      if (d.need > peak.need) peak = d;
      return d;
    });
    let lastOpen = days2.length - 1;
    while (lastOpen >= 0 && !(days2[lastOpen].need > 0.5)) lastOpen--;
    const closed = lastOpen < 0 ? input.start : days2[lastOpen + 1]?.day ?? null;
    const buffer = input.buffer ?? 0;
    const opening = input.opening ?? 0;
    return { days: days2, peak, closed, buffer, opening, spend, sales, minimum: Math.max(0, peak.need + buffer - opening) };
  }
  function salesModel(m) {
    syncRate();
    const input = inputOf(m);
    const holders = input.holders;
    const ordered = drawOrder(holders);
    const write = (result2) => {
      const by = /* @__PURE__ */ new Map();
      for (const e of result2.events) if (e.kind === "equity") by.set(e.name, (by.get(e.name) ?? 0) + e.amount);
      for (const h of holders) {
        h.future = Math.round(by.get(h.name) ?? 0);
        h.plan = h.future;
        h.amount = h.future;
        const target = h.past ? h.eqKey : h.key;
        const v = h.past ? h.pastAmount + h.future : h.future;
        const why = s.fundMode === "manual" ? `${h.name}: the amounts by month of the Shareholders chart (Funding tab)` : `${h.name}: its part of the minimum required funding, drawn when the cash needs it${h.cap != null ? `, at most ${usd(h.cap)}` : ""}`;
        if (h.past && h.future < 0.5) {
          derivedKeys.delete(target);
          if (plan.isSet(target)) plan.reset(target);
          continue;
        }
        derivedKeys.set(target, h.past ? `${why}, plus ${usd(h.pastAmount)} paid before today` : why);
        if (Math.abs(val(target) - v) > 0.5) plan.set(target, v);
      }
    };
    const tranches = () => holders.flatMap((h) => Object.entries(s.tranches[h.name] ?? {}).filter(([mo, a]) => a > 0.5 && mo >= input.start.slice(0, 7)).map(([mo, a]) => ({ name: h.name, amount: a, day: mo === input.start.slice(0, 7) ? input.start : `${mo}-01` })));
    const fundWith = (target) => {
      if (s.fundMode === "manual") {
        input.equityMode = "dates";
        input.coverMonths = 0;
        input.equity = tranches();
        return;
      }
      const amounts = shareOut(target, ordered);
      input.equity = ordered.map((h, i) => ({ name: h.name, amount: amounts[i] ?? 0, day: input.start }));
    };
    const useNeed = (need) => {
      const cash = Math.min(need.opening, need.spend);
      const works = need.days.at(-1)?.works ?? 0;
      const rows2 = [
        [keyRightOf(/^\s*Construction\s*$/, BP, "D"), works - cash, `Construction still to pay${cash > 0.5 ? ", less cash at the start" : ""}`, `Works and contingency from today to the end of the project (${usd(works)})${cash > 0.5 ? `, less the equity not spent to date (${usd(cash)})` : ""}`],
        [keyRightOf(/^\s*Show Flat, Marketing/i, BP, "D"), need.spend - works, "Show residence, other costs and sales commission still to pay", "The other costs of the plan from today to the end of the project"]
      ];
      for (const [key, v, label, what] of rows2) {
        if (!key) continue;
        derivedKeys.set(key, what);
        derivedLabels.set(key.replace(/![A-Z]+/, "!B"), label);
        if (Math.abs(val(key) - v) > 0.5) plan.set(key, Math.round(v));
      }
      const labelAt = (re, label) => {
        const c = labelCell(BP, re);
        if (c) derivedLabels.set(`${BP}!${c.addr}`, label);
      };
      labelAt(/^\s*Minimum required funding/i, "Funding required, today to the end of the project:");
      if (rows2[1]?.[0]) labelAt(/^\s*Total\s*$/, "Total funding required");
      labelAt(/^\s*Remaining to fund/i, "Total costs less the equity funded");
      const fromSales = keyRightOf(/^\s*From Sales/i, BP, "D");
      if (fromSales && plan.isSet(fromSales)) plan.reset(fromSales);
      if (fromSales) derivedKeys.delete(fromSales);
    };
    const solveOptions = { order: s.order, maxPerMonth: s.maxPerMonth > 0 ? s.maxPerMonth : Infinity };
    const allUnits = input.units;
    const base = { equityMode: input.equityMode, coverMonths: input.coverMonths, equityCap: input.equityCap };
    const kindDay = input.marks.find((x) => x.id === "keys")?.day ?? input.end;
    const runOnce = (reserved) => {
      let result2;
      Object.assign(input, base, { equity: holders, units: allUnits.filter((u) => !reserved.has(u.id)) });
      if (s.mode === "pace") {
        const open = paceSales({ ...input, equityCap: null, equity: [], owedStart: {} }, { order: s.order, count: s.count, every: s.every, from: s.from });
        const need = fundingNeed(input, open);
        useNeed(need);
        input.target = Math.round(need.minimum);
        fundWith(input.target);
        result2 = paceSales(input, { order: s.order, count: s.count, every: s.every, from: s.from });
      } else {
        const all = input.spend ? [...input.spend.values()].reduce((a, b) => a + b, 0) + input.costs.reduce((a, c) => a + (c.amount ?? 0), 0) : 0;
        input.equity = ordered.map((h) => ({ name: h.name, amount: h.cap ?? all, day: input.start }));
        if (s.equityUse === "fit" && s.fitTo) input.equityCap = equityForFirstSale(input, s.fitTo, solveOptions);
        result2 = solveSales(input, solveOptions);
        useNeed(fundingNeed(input, result2));
        input.target = Math.round(result2.equityUsed);
      }
      write(result2);
      input.split = profitSplit(holders);
      for (const h of holders) if (h.profitKey && plan.isSet(h.profitKey) && !derivedKeys.has(h.profitKey)) plan.reset(h.profitKey);
      for (const h of holders) if (h.profitKey && derivedKeys.has(h.profitKey)) {
        derivedKeys.delete(h.profitKey);
        plan.reset(h.profitKey);
      }
      return result2;
    };
    const byId = new Map(allUnits.map((u) => [u.id, u]));
    const gdvAll = allUnits.reduce((a2, u) => a2 + u.price, 0);
    const allocate = (split) => {
      const kinds2 = {};
      const taken = /* @__PURE__ */ new Set();
      const capT = holders.reduce((a2, h) => a2 + h.pastAmount + h.future, 0) || 1;
      for (const h of holders) {
        const list2 = (s.reserve[h.name] ?? []).map((id) => byId.get(id)).filter((u) => u != null && !u.soldOn && !taken.has(u.id));
        if (!list2.length) continue;
        for (const u of list2) taken.add(u.id);
        const r = split?.of(h.name);
        const profit = Math.max(0, r?.profit ?? 0);
        const cap = r?.cap ?? h.pastAmount + h.future;
        const owed = cap + profit;
        const value = list2.reduce((a2, u) => a2 + u.price, 0);
        const shareValue = (r?.fraction ?? cap / capT) * gdvAll;
        const used = owed > 0.5 ? Math.min(1, value / owed) : 1;
        kinds2[h.name] = { units: list2, value, owed, shareValue, used, profitInKind: used * profit, capitalInKind: used * cap, cash: (1 - used) * owed };
      }
      return kinds2;
    };
    let kinds = allocate(null);
    let result = null;
    for (let pass = 0; pass < 8; pass++) {
      const reserved = new Set(Object.values(kinds).flatMap((k) => k.units.map((u) => u.id)));
      input.kindCapital = Object.fromEntries(Object.entries(kinds).map(([n, k]) => [n, k.capitalInKind]));
      input.kindValue = Object.values(kinds).reduce((a, k) => a + k.value, 0);
      input.kindDay = input.kindValue ? kindDay : null;
      keptCommission(input.kindValue);
      result = runOnce(reserved);
      const next = allocate(input.split);
      const sig = (x) => JSON.stringify(Object.entries(x).map(([n, k]) => [n, Math.round(k.capitalInKind / 50), Math.round(k.owed / 50)]));
      const stable = sig(next) === sig(kinds);
      kinds = next;
      if (stable) break;
    }
    const done = result;
    input.kinds = kinds;
    input.allUnits = allUnits;
    input.lastEvents = done.events;
    input.lastSales = done.sales;
    input.equity = holders;
    if (done.lastDay > input.end) input.end = done.lastDay;
    input.zoomKey = (day) => s.zoom === "month" ? day.slice(0, 7) : day;
    const rows = rowsOf2(timeline(input, done, s.zoom));
    return { input, result: done, rows };
  }
  function equityOf(input) {
    const pots = input.holders.filter((e) => e.future > 0.5);
    const amounts = pots.map((e) => e.future);
    const need = amounts.reduce((a, b) => a + b, 0);
    return { need, pots, amounts };
  }
  function salesView(m) {
    const { input, result, rows } = salesModel(m);
    const eq = equityOf(input);
    const planProfit = val(input.k.profit);
    const diff = planProfit - result.profit;
    const worksToDate = (m.cost?.total?.actual ?? 0) * input.rate;
    input.worksToDate = worksToDate;
    input.planConstruction = val(keys().constructionAll);
    const checkText = `Plan profit ${usd(planProfit)}, this cash plan ${usd(result.profit)}: ${usd(Math.abs(diff))} ${diff > 0 ? "less" : "more"}. Funded before the start ${usd(input.equityIn)}, costs paid to date ${usd(input.paidToDate)}, cash at the start ${usd(input.opening)}. ${diff > 0 ? "The cash at the start is less than the equity not spent: the plan does not include this cost." : "The plan has costs that this cash plan does not."}`;
    const invShare = 1;
    const handover = input.marks.find((x) => x.id === "handover")?.day ?? null;
    const keysDay = input.marks.find((x) => x.id === "keys")?.day ?? handover;
    return { input, result, rows, eq, invShare, diff, checkText, handover, keysDay };
  }
  function ladderOf(input, kept = null) {
    const k = keys();
    const all = input.allUnits ?? input.units;
    const keptSet = new Set(kept ?? Object.values(input.kinds ?? {}).flatMap((x) => x.units.map((u) => u.id)));
    const gdv = all.reduce((a, u) => a + u.price, 0);
    const rate = gdv ? marketingFull() / gdv : 0;
    const costs = val(keyRightOf(/TOTAL COSTS/i, BP, "D")) - val(k.marketing);
    const capital = input.holders.reduce((a, h) => a + h.pastAmount + h.future, 0);
    const fund = Math.max(0, costs - capital);
    const lastCost = [...input.spend.keys(), ...input.costs.map((c) => c.day)].sort().at(-1) ?? input.end;
    const keysDay = input.marks.find((x) => x.id === "keys")?.day ?? input.end;
    const saleDay = new Map((input.lastSales ?? []).map((x) => [x.unit.id, x.day]));
    const lastSale = [...saleDay.values()].sort().at(-1) ?? input.salesFrom ?? input.start;
    const queue = saleQueue(all, s.order);
    const order = [...queue.filter((u) => u.soldOn), ...queue.filter((u) => !u.soldOn && !keptSet.has(u.id)), ...queue.filter((u) => !u.soldOn && keptSet.has(u.id))];
    const rows = order.map((u) => {
      const isKept = keptSet.has(u.id) && !u.soldOn;
      let chunks;
      if (isKept) chunks = [{ day: keysDay, amount: u.price }];
      else {
        const day = u.soldOn ?? saleDay.get(u.id) ?? addDays(lastSale, 30);
        const pay = paymentsOf(u.price, day, input.terms);
        chunks = pay.payments.map((x) => ({ day: x.day, amount: x.amount })).sort((p, q) => p.day < q.day ? -1 : 1);
        let fee = u.price * rate;
        for (const c of chunks) {
          const take = Math.min(fee, c.amount);
          c.amount -= take;
          fee -= take;
        }
      }
      for (const c of chunks) c.early = !isKept && c.day <= lastCost;
      const net = chunks.reduce((a, c) => a + c.amount, 0);
      return { u, kept: isKept, chunks, net, early: chunks.filter((c) => c.early).reduce((a, c) => a + c.amount, 0), parts: [0, 0, 0] };
    });
    let need = fund;
    let toCosts = 0;
    rows.forEach((r, i) => {
      for (const c of r.chunks) {
        if (need <= 0.5 || !c.early) continue;
        const take = Math.min(need, c.amount);
        c.left = c.amount - take;
        r.parts[0] += take;
        need -= take;
        toCosts = i + 1;
      }
    });
    const rest = rows.flatMap((r, i) => r.chunks.map((c) => ({ r, i, day: c.day, amount: c.left ?? c.amount }))).filter((c) => c.amount > 5e-3).sort((p, q) => p.day < q.day ? -1 : p.day > q.day ? 1 : p.i - q.i);
    let capLeft = capital;
    let capitalDay = null;
    let capitalUnit = null;
    for (const c of rest) {
      const toCap = Math.min(capLeft, c.amount);
      c.r.parts[1] += toCap;
      c.r.parts[2] += c.amount - toCap;
      capLeft -= toCap;
      if (toCap > 0 && capLeft <= 0.5 && !capitalDay) {
        capitalDay = c.day;
        capitalUnit = c.r.u;
      }
    }
    const total = rows.reduce((a, r) => a + r.net, 0);
    return {
      rows,
      gdv,
      rate,
      costs,
      capital,
      fund,
      lastCost,
      keysDay,
      capitalDay,
      capitalUnit,
      profit: total - fund - capital,
      short: Math.max(0, need),
      toCosts: fund > 0.5 ? toCosts : 0,
      lateShare: rows.filter((r) => !r.kept).reduce((a, r) => a + r.net - r.early, 0)
    };
  }
  function timedMinimum(input, lad) {
    const equity = (input.lastEvents ?? []).filter((e) => e.kind === "equity").map((e) => ({ name: e.name, amount: e.amount, day: e.day }));
    const base = { ...input, equity, equityMode: "dates", coverMonths: 0, repay: "none", kindCapital: {}, kindValue: 0, kindDay: null, equityCap: null };
    const free = lad.rows.filter((r) => !r.u.soldOn).map((r) => r.u);
    const sold = lad.rows.filter((r) => r.u.soldOn).map((r) => r.u);
    for (let n = Math.max(0, lad.toCosts - sold.length); n <= free.length; n++) {
      const list2 = [...sold, ...free.slice(0, n)];
      const r = s.mode === "solve" ? solveSales({ ...base, units: list2 }, { order: s.order }) : paceSales({ ...base, units: list2 }, { order: s.order, count: s.count, every: s.every, from: s.from });
      if (!r.gap) return sold.length + n;
    }
    return null;
  }
  function shareholders() {
    const head = plan.cellsOf(BP).find((c) => /^\s*SHAREHOLDERS\s*$/i.test(String(c.v)));
    if (!head) return [];
    const { row, col } = at(head.addr);
    const colOf = (re) => plan.cellsOf(BP).find((c) => at(c.addr).row === row && re.test(String(c.v)))?.addr.replace(/\d+$/, "");
    const cols = { share: colOf(/^\s*Share\s*$/i), equity: colOf(/Equity/i), profit: colOf(/Profit/i), roi: colOf(/ROI/i) };
    const out = [];
    for (let r = row + 1; r < row + 20; r++) {
      const label = plan.cellsOf(BP).find((c) => at(c.addr).row === r && at(c.addr).col === col);
      if (!label) continue;
      const get = (L) => L ? Number(plan.value(BP, `${L}${r}`)) || 0 : 0;
      out.push({ name: String(label.v), share: get(cols.share), equity: get(cols.equity), profit: get(cols.profit), roi: get(cols.roi), total: /CAPITAL INVESTED/i.test(String(label.v)) });
      if (/CAPITAL INVESTED/i.test(String(label.v))) break;
    }
    return out;
  }
  function costLines(m) {
    const k = keys();
    const rowOf = (key) => key ? at(sheetOf(key)[1]).row : null;
    const top = rowOf(k.constructionAll);
    const totalLabel = labelCell(BP, /CONSULTING FEES/i);
    const bottom = totalLabel ? at(totalLabel.addr).row : null;
    const rate = val(k.rate) || 1;
    const out = [];
    if (k.constructionAll) {
      const budget = val(k.constructionAll);
      const t2 = m?.cost?.total;
      const worksBudget = worksBudgetOf(k) || budget;
      const prog = m?.tasks?.length ? spendOf(m) : null;
      const done = prog ? Math.max(0, Math.min(worksBudget, worksBudget - prog.works * rate)) : t2 ? Math.min(budget, t2.actual * rate * (budget / (t2.budget * rate || budget))) : 0;
      out.push({ id: "construction", row: -1, name: "Construction (works + contingency)", budget, paid: done, derived: true, how: "Work done to date in the cost plan (Construction planning). No contingency spent to date" });
    }
    if (k.projectContingency && val(k.projectContingency) > 0.5) out.push({ id: "projectContingency", row: 1e6, name: "Project contingency (unforeseen costs)", budget: val(k.projectContingency), paid: 0, derived: true, how: "Rate \xD7 (construction + consulting fees and marketing) in the plan. Spent pro rata to the works to come" });
    if (top && bottom) {
      for (const c of plan.cellsOf(BP)) {
        const a = at(c.addr);
        if (a.letters !== "B" || a.row <= top || a.row >= bottom || typeof c.v !== "string") continue;
        const key = `${BP}!D${a.row}`;
        const budget = val(key);
        if (!budget) continue;
        const name = c.v.trim();
        const typed = s.paid[name];
        const paid = typed != null ? Math.max(0, typed) : paidRe.some((re) => re.test(name)) ? budget : 0;
        out.push({ id: name, row: a.row, name, budget, paid, typed: typed != null, how: typed != null ? "Typed in this page" : paid ? "Default: paid before today" : "Default: nothing paid yet" });
      }
    }
    return out.sort((a, b) => a.row - b.row);
  }
  return {
    json,
    plan,
    cells: saved.cells ?? {},
    s,
    money,
    fx,
    calendar,
    view,
    derivedKeys,
    derivedLabels,
    planSymbol,
    modelSymbol,
    otherCurrency: s.otherCurrency ? new RegExp(s.otherCurrency) : null,
    rerender,
    edit: (change) => editBusiness(context, change),
    reset: () => resetBusiness(context),
    usd,
    short: short2,
    val,
    cellAt,
    labelCell,
    keyRightOf,
    keys,
    units,
    milestoneTasks,
    costLines,
    salesModel,
    salesView,
    equityOf,
    fundingNeed,
    ladderOf,
    timedMinimum,
    shareholders,
    drawOrder
  };
}
var rowsOf2 = (rows) => rows.map((r) => Object.assign(r, {
  div: 0,
  divMs: 0,
  close: 0,
  cumOut: 0,
  cumBuyers: 0,
  cumEquity: 0,
  cumRepay: 0,
  cumDiv: 0,
  cumDist: 0,
  cumPaid: 0,
  balance: 0,
  flow: 0,
  bank: 0,
  lowMain: 0,
  lowAlt: 0,
  upfront: 0,
  upfrontSold: 0,
  gap: 0,
  need: 0,
  needHi: 0,
  past: 0,
  cumAll: 0
}));

// apps/review/src/ui/business/funding.ts
var HOLDER_COLOURS = ["var(--sr-st5)", "var(--sr-st2)", "var(--sr-st4)", "var(--sr-st1)", "var(--sr-st3)"];
var irrOf = (flows) => {
  const f = flows.filter((x) => Math.abs(x.a) > 0.5).sort((a, b) => a.day < b.day ? -1 : 1);
  if (!f.some((x) => x.a > 0) || !f.some((x) => x.a < 0)) return null;
  const t0 = Date.parse(f[0].day);
  const npv = (r) => f.reduce((a, x) => a + x.a / (1 + r) ** ((Date.parse(x.day) - t0) / (365.25 * 864e5)), 0);
  let lo = -0.99;
  let hi = 50;
  if (npv(lo) * npv(hi) > 0) return null;
  for (let i = 0; i < 120; i++) {
    const mid = (lo + hi) / 2;
    if (npv(lo) * npv(mid) <= 0) hi = mid;
    else lo = mid;
  }
  return (lo + hi) / 2;
};
function fundingCard(b, { input: base, result }) {
  const { s, usd, short: short2 } = b;
  const input = { ...base, zoomKey: (day) => day.slice(0, 7) };
  const need = b.fundingNeed(input, result);
  const rows = rowsOf2(timeline(input, result, "month"));
  const hiBy = /* @__PURE__ */ new Map();
  for (const d of need.days) {
    const k2 = input.zoomKey(d.day > input.end ? input.end : d.day);
    hiBy.set(k2, Math.max(hiBy.get(k2) ?? -Infinity, d.need));
  }
  let total = 0;
  for (const r of rows) {
    r.gap = r.out - r.sales;
    total += r.gap;
    r.need = total;
    r.needHi = Math.max(hiBy.get(r.key) ?? -Infinity, total);
  }
  const inPlan = input.holders.reduce((a, e) => a + (e.plan || 0), 0);
  const short22 = need.minimum - inPlan;
  const split = input.holders.filter((e) => e.key && e.plan > 0.5).map((e) => `${e.name} ${usd(e.plan)}${e.cap != null && e.plan >= e.cap - 0.5 ? " (its limit)" : ""}`).join(" + ");
  const peakRow = rows[rowOfDay(rows, input, need.peak.day)];
  const rhythm = s.mode === "pace" ? `${s.count} sale${s.count > 1 ? "s" : ""} a ${s.every} from ${dayText(result.sales.find((x) => !x.fixed)?.day)}` : "the latest sale dates that keep the cash above the minimum";
  const chart = (def, tipOf) => {
    const { svg, geo } = miniChart(rows, input, { fmt: short2, ...def, wide: true, labels: true, ends: true }, short2);
    return hoverChart(svg, geo, rows, "Move the pointer on the chart to see the values of a month.", tipOf);
  };
  const GAP = "color-mix(in srgb, var(--sr-spend) 35%, transparent)";
  const OVER = "color-mix(in srgb, var(--sr-buyers) 35%, transparent)";
  const formula = (name, html, values) => el("div", { className: "cp-bp-formula" }, el("span", {}, name), el("code", { innerHTML: html }), el("small", {}, values));
  const table = el(
    "table",
    { className: "cp-cf-table cp-sr-table" },
    el("thead", {}, el("tr", {}, ...["Month", "Planned spending S", "Money from sales B", "Gap S \u2212 B", "Funding required F = \u03A3 gap (end of month)", "Highest day of the month"].map((h) => el("th", {}, h)))),
    el("tbody", {}, ...rows.map((r) => el(
      "tr",
      { className: r === peakRow ? "cp-sr-pick is-on" : "" },
      el("td", {}, r.label),
      el("td", {}, r.out > 0.5 ? usd(r.out) : ""),
      el("td", {}, r.sales > 0.5 ? usd(r.sales) : ""),
      el("td", { className: r.gap > 0 ? "" : "is-pos" }, usd(r.gap)),
      el("td", {}, el("b", {}, usd(r.need))),
      el("td", {}, usd(r.needHi))
    )))
  );
  return el(
    "section",
    { className: "cp-bp-card cp-bp-fund" },
    el("div", { className: "cp-sr-mini-head" }, el("h3", {}, "Minimum required funding"), el("small", {}, `From today (${dayText(input.start)}) to the last buyer payment (${dayText(result.lastDay)}). Sales: ${rhythm} (Sales pace tab).`)),
    el(
      "div",
      { className: "cp-sr-kpis" },
      tile("Minimum required funding", usd(need.minimum), `highest point of the funding required, on ${dayText(need.peak.day)}`),
      tile("Shareholder money from today", usd(inPlan), short22 > 0.5 ? `short by ${usd(short22)}: ${split}` : `the minimum: ${split}`, short22 > 0.5),
      tile("Gap closed", need.closed ? dayText(need.closed) : "not closed", need.closed ? "from this day, the buyers have paid all the spend" : "the buyers do not pay all the spend"),
      tile("All funding of the project", usd(input.equityIn + need.minimum), `${usd(input.equityIn)} funded before today + the minimum`)
    ),
    el(
      "div",
      { className: "cp-bp-formulas" },
      formula("Planned spending", "S(t) = works + contingencies + other costs + sales commission; both contingencies pro rata to the works to come", `month t; ${usd(need.spend)} from today to the end`),
      formula("Money from sales", "B(t) = reservations + deposits + stage payments of the buyers", `month t; ${usd(need.sales)} from today to the end`),
      formula("Gap", "g(t) = S(t) \u2212 B(t)", "above zero: funding goes in; below zero: sales give the funding back"),
      formula("Funding required", "F(t) = \u03A3<sub>i = today \u2026 t</sub> g(i) = \u03A3 S \u2212 \u03A3 B", "the area between the two curves from today to t"),
      formula("Minimum required funding", "F<sub>min</sub> = max<sub>t</sub> F(t) + minimum cash \u2212 opening cash", `${usd(need.peak.spend)} \u2212 ${usd(need.peak.sales)} = ${usd(need.peak.need)} on ${dayText(need.peak.day)}; + ${usd(need.buffer)} \u2212 ${usd(need.opening)} = ${usd(need.minimum)}`)
    ),
    el("h4", { className: "cp-sr-h" }, "Spending and sales each month: the area between the curves is the funding"),
    legendOf([["Planned spending S", C2.spend], ["Money from sales B", C2.buyers], ["Area S above B: funding goes in", GAP], ["Area B above S: funding comes back", OVER]]),
    ...chart({ height: 250, series: [
      { type: "band", top: (r) => r.out, bottom: (r) => Math.min(r.out, r.sales), color: C2.spend },
      { type: "band", top: (r) => r.sales, bottom: (r) => Math.min(r.out, r.sales), color: C2.buyers },
      { v: (r) => r.sales, color: C2.buyers, width: 2.2, name: "sales" },
      { v: (r) => r.out, color: C2.spend, width: 2.2, name: "spending" }
    ] }, (r) => `spending ${short2(r.out)} \u2212 sales ${short2(r.sales)} = gap ${short2(r.gap)}`),
    el("h4", { className: "cp-sr-h" }, "Funding required over time: the sum of the gaps"),
    legendOf([["Funding required F(t) = \u03A3 gap", C2.equity], ...inPlan ? [["Shareholder money from today", "var(--rv-dim)", true]] : []]),
    ...chart({ height: 250, series: [
      { v: (r) => r.need, color: C2.equity, area: true, width: 2.4, name: "funding required" },
      ...inPlan ? [{ v: () => inPlan, color: "var(--rv-dim)", dash: "5 3", name: "in the plan" }] : []
    ], after: (g) => {
      const X = g.cx(rowOfDay(g.rows, input, need.peak.day));
      const Y = g.y(need.peak.need);
      const left = X > g.W / 2;
      return `<circle cx="${X}" cy="${Y}" r="5" fill="${C2.equity}" stroke="var(--rv-solid)" stroke-width="2"/><text x="${X + (left ? -9 : 9)}" y="${Y - 7}" text-anchor="${left ? "end" : "start"}" font-size="11.5" font-weight="700" fill="var(--rv-ink)">Minimum required funding ${usd(need.minimum)} \xB7 ${dayText(need.peak.day)}</text>`;
    } }, (r) => `funding required at the end of the month ${short2(r.need)} \xB7 highest day ${short2(r.needHi)} \xB7 gap of the month ${short2(r.gap)}`),
    el("details", { className: "cp-sr-details" }, el("summary", {}, "Month table: S, B, gap and \u03A3"), table),
    el("p", { className: "cp-bp-note" }, `The sum is made by day; the charts and the table show it by month, so the highest day of a month can be above the value at the end of that month. Shareholder money is not in S or B: it is the result. The ${usd(input.equityIn)} funded before today paid the land, the fees and the works to date (${usd(input.paidToDate)}); the rest (${usd(input.opening)}) is the opening cash. Spending: the programme cost to complete at 1 ${b.modelSymbol} = ${b.planSymbol}${input.rate}, the show residence and ${(input.commission * 100).toFixed(1)}% commission at each SPA. Sales: the payment plan (Payment plan tab) and the sales rhythm (Sales pace tab).`)
  );
}
function ladderCard(b, v) {
  const { s, usd } = b;
  const { input } = v;
  const lad = b.ladderOf(input);
  const n = lad.rows.length;
  const timed = b.timedMinimum(input, lad);
  const COLORS = ["var(--sr-sp1)", "var(--sr-paid)", "var(--sr-net)"];
  const NAMES = ["pays the costs", "pays the capital back", "profit"];
  const cells = lad.rows.map((r) => {
    const stops = [];
    let at2 = 0;
    r.parts.forEach((p, i2) => {
      if (p < 0.5) return;
      const w = 100 * p / (r.net || 1);
      stops.push(`${COLORS[i2]} ${at2.toFixed(1)}% ${(at2 + w).toFixed(1)}%`);
      at2 += w;
    });
    const what = r.parts.map((p, i2) => p > 0.5 ? `${usd(p)} ${NAMES[i2]}` : null).filter(Boolean).join(" \xB7 ");
    const when = r.kept ? `kept: its price at the keys (${dayText(lad.keysDay)})` : `${usd(r.early)} comes in by the last works (${dayText(lad.lastCost)}), ${usd(r.net - r.early)} after`;
    const i = lad.rows.indexOf(r);
    const forDates = i >= lad.toCosts && i < (timed ?? 0);
    return el(
      "div",
      { className: `cp-lad-cell${r.kept ? " is-kept" : ""}${r.u.soldOn ? " is-sold" : ""}${forDates ? " is-dates" : ""}`, title: `${forDates ? "Must be sold for the dates. " : ""}${r.u.id} ${r.u.type}, floor ${r.u.floor}: ${usd(r.u.price)}${r.kept ? " (kept, no commission)" : r.u.soldOn ? " (sold)" : ""}. Brings ${usd(r.net)}; ${when}. ${what}` },
      el("i", { style: { background: `linear-gradient(to top, ${stops.join(", ")})` } }),
      el("b", {}, r.u.id.replace(/^No\.?\s*/, "")),
      el("small", {}, usd(r.u.price))
    );
  });
  const mustSell = Math.max(lad.toCosts, timed ?? n);
  const handBack = n - mustSell;
  const backValue = lad.rows.slice(mustSell).reduce((a, r) => a + r.u.price, 0);
  const ORDER_TEXT = { floor: "lowest floor first", top: "top floor first", cheap: "lowest price first", dear: "highest price first", list: "unit number" };
  return el(
    "section",
    { className: "cp-bp-card cp-lad" },
    el(
      "div",
      { className: "cp-sr-mini-head" },
      el("h3", {}, "Residences to sell and residences to give back"),
      el("small", {}, `Together the shareholders own the ${n} residences. In the sale order, the money of each residence pays the costs first, then the capital back, then the profit.`)
    ),
    el(
      "div",
      { className: "cp-sr-kpis" },
      tile("Residences to sell: the money", lad.short > 0.5 ? "not enough" : `${lad.toCosts} of ${n}`, `their installments up to the last works pay the ${usd(lad.fund)} of costs that the shareholder capital (${usd(lad.capital)}) does not pay`, lad.short > 0.5),
      tile("Residences to sell: the dates", timed == null ? "not possible" : `${timed} of ${n}`, timed == null ? "with the shareholder money of this plan, the cash goes below the minimum" : "with the shareholder money of this plan, on its dates, the cash stays above the minimum", timed == null),
      tile("Can go back to the shareholders", `${handBack} residences`, `at most, ${usd(backValue)} at list price, in place of capital + profit`),
      tile("Profit", usd(lad.profit), lad.capitalDay ? `all the capital is back on ${dayText(lad.capitalDay)} (money of ${lad.capitalUnit?.id}); the money after it is profit` : "the capital does not all come back")
    ),
    el("div", { className: "cp-lad-row" }, ...cells),
    legendOf([["Pays the costs: must be sold", COLORS[0]], ["Pays the capital back: sell or give back", COLORS[1]], ["Profit: sell or give back", COLORS[2]]]),
    timed != null && timed > lad.toCosts ? el("p", { className: "cp-bp-note" }, `Marked "dates": residences ${lad.rows.slice(lad.toCosts, timed).map((r) => r.u.id.replace(/^No\.?\s*/, "")).join(", ")} must also be sold, because their buyer payments pay the works while the building is built. Their money then pays the capital back.`) : null,
    lad.short > 0.5 ? el("p", { className: "cp-bp-note is-bad" }, `The residences kept for shareholders take ${usd(lad.short)} of the money that must pay the costs. Keep fewer residences, or put in more capital.`) : null,
    el("p", { className: "cp-bp-note" }, `Costs without the commission ${usd(lad.costs)} (the business plan). A residence sold brings its installments on the dates of this plan, less ${(lad.rate * 100).toFixed(1)}% commission at the SPA; a kept one brings its price at the keys (no commission). Only money that comes in by the last works (${dayText(lad.lastCost)}) can pay the costs: ${usd(lad.lateShare)} of the buyer money comes after (mostly the handover and keys installments), so it can only pay the capital back and the profit. Each bar: its money, from the bottom: costs, capital back, profit. Sale order: ${ORDER_TEXT[s.order] ?? s.order} (Sales pace tab). "The money" adds up the installments in time; "the dates" also needs the cash to stay above the minimum each day. Hover a residence for its amounts.`)
  );
}
var nextMonth2 = (k) => k.endsWith("-12") ? `${Number(k.slice(0, 4)) + 1}-01` : `${k.slice(0, 5)}${String(Number(k.slice(5, 7)) + 1).padStart(2, "0")}`;
function shareholdersCard(b, v) {
  const { s } = b;
  const { input, result, rows } = v;
  const holders = input.holders;
  const shortC = b.short;
  const money2 = (x) => b.usd(x);
  const startMonth = input.start.slice(0, 7);
  const mo = (day) => day.slice(0, 7);
  const first = [startMonth, ...holders.filter((h) => h.pastDay).map((h) => mo(h.pastDay))].sort()[0];
  const lastMonth = mo([result.lastDay ?? input.end, input.end].sort().at(-1));
  const months = [];
  for (let k = first; k <= lastMonth; k = nextMonth2(k)) months.push(k);
  const at2 = new Map(months.map((k, i) => [k, i]));
  const capital = (h) => h.pastAmount + h.future;
  const total = holders.reduce((a, h) => a + capital(h), 0) || 1;
  const paidOut = months.map(() => 0);
  const outDay = /* @__PURE__ */ new Map();
  for (const r of rows) {
    const i = at2.get(mo(r.key));
    const p = (r.div ?? 0) + (r.divMs ?? 0) + (r.close ?? 0);
    if (i == null || p < 0.5) continue;
    paidOut[i] = paidOut[i] + p;
    outDay.set(i, r.key.length === 7 ? `${r.key}-28` : addDays(r.key, 6));
  }
  const cashProfit = holders.map((h) => Math.max(0, (input.split?.of(h.name)?.profit ?? 0) - (input.kinds?.[h.name]?.profitInKind ?? 0)));
  const cashProfitAll = cashProfit.reduce((a, c) => a + c, 0);
  const lanes = holders.map((h, hi) => {
    const z = () => months.map(() => 0);
    const kindArr = z();
    const kind = input.kinds?.[h.name];
    const past = z();
    const fut = z();
    const back = z();
    const profit = z();
    const flows = [];
    const addAt = (list2, i, x) => {
      list2[i] = list2[i] + x;
    };
    if (h.pastAmount > 0.5) {
      addAt(past, at2.get(mo(h.pastDay)), h.pastAmount);
      flows.push({ day: h.pastDay, a: -h.pastAmount });
    }
    let backDone = null;
    let backSum = 0;
    const inKindCap = kind?.capitalInKind ?? 0;
    for (const e of result.events) {
      if (e.name !== h.name) continue;
      const i = at2.get(mo(e.day < input.start ? input.start : e.day));
      if (i == null) continue;
      if (e.kind === "equity") {
        addAt(fut, i, e.amount);
        flows.push({ day: e.day, a: -e.amount });
      } else if (e.kind === "repay") {
        addAt(back, i, -e.amount);
        backSum -= e.amount;
        flows.push({ day: e.day, a: -e.amount });
        if (!backDone && backSum + inKindCap >= capital(h) - Math.max(0.5, inKindCap ? 200 : 0)) backDone = e.day;
      }
    }
    if (inKindCap > 0.5 && input.kindDay && (!backDone || backDone < input.kindDay) && backSum + inKindCap >= capital(h) - Math.max(0.5, inKindCap ? 200 : 0)) backDone = input.kindDay;
    const share = capital(h) / total;
    const sp = input.split?.of(h.name);
    const fraction = sp?.fraction ?? share;
    const cashFraction = cashProfitAll > 0.5 ? cashProfit[hi] / cashProfitAll : fraction;
    if (kind && kind.value > 0.5 && input.kindDay) {
      addAt(kindArr, at2.get(mo(input.kindDay)) ?? months.length - 1, kind.value);
      flows.push({ day: input.kindDay, a: kind.value });
    }
    paidOut.forEach((p, i) => {
      profit[i] = p * cashFraction;
      if (p > 0.5) flows.push({ day: outDay.get(i), a: p * cashFraction });
    });
    let still = 0;
    const stillIn = months.map((_k, i) => still += past[i] + fut[i] - back[i]);
    const got = back.reduce((a, c) => a + c, 0) + profit.reduce((a, c) => a + c, 0) + (kind?.value ?? 0);
    return { h, past, fut, back, profit, kindArr, kind, stillIn, share, fraction, sp, backDone, got, irr: irrOf(flows), colour: HOLDER_COLOURS[h.index % HOLDER_COLOURS.length] };
  });
  const hiV = Math.max(5e4, ...lanes.flatMap((l) => [...l.stillIn, ...months.map((_k, i) => l.past[i] + l.fut[i])])) * 1.18;
  const loV = -Math.max(1, ...lanes.flatMap((l) => months.map((_k, i) => l.back[i] + l.profit[i] + l.kindArr[i]))) * 1.1;
  const W2 = 1140;
  const H2 = 230;
  const pad = { l: 60, r: 170, t: 14, b: 22 };
  const iw = W2 - pad.l - pad.r;
  const ih = H2 - pad.t - pad.b;
  const slot = iw / months.length;
  const bw = Math.max(3, slot * 0.66);
  const y = (val2) => pad.t + ih * (hiV - val2) / (hiV - loV);
  const cx = (i) => pad.l + (i + 0.5) * slot;
  const ticks = ticksOf(loV, hiV, 4);
  const startIndex = at2.get(startMonth) ?? 0;
  const snap = (a) => Math.round(a / (a >= 5e4 ? 5e3 : 1e3)) * (a >= 5e4 ? 5e3 : 1e3);
  const label = (k) => periodLabel(k, "month");
  const NS = "http://www.w3.org/2000/svg";
  const commit = (name, month, amount2) => {
    let tranches = s.tranches;
    const change = {};
    if (s.fundMode !== "manual") {
      tranches = Object.fromEntries(lanes.map((l) => [l.h.name, Object.fromEntries(months.map((k, i) => [k, Math.round(l.fut[i])]).filter(([k, a]) => a > 0.5 && k >= startMonth))]));
      change.fundMode = "manual";
    }
    const next = { ...tranches[name] ?? {} };
    if (amount2 > 0.5) next[month] = amount2;
    else delete next[month];
    b.edit({ ...change, tranches: { ...tranches, [name]: next } });
  };
  const idle = "Drag a bar of this month or later up or down to change the money of that month. Every tab follows.";
  const tip = el("p", { className: "cp-sr-tip" }, idle);
  const laneSvg = (l, last) => {
    const p = [];
    for (let t2 = ticks.lo; t2 <= ticks.hi + ticks.step / 2; t2 += ticks.step) {
      if (t2 < loV - 1 || t2 > hiV + 1) continue;
      p.push(`<line x1="${pad.l}" x2="${W2 - pad.r}" y1="${y(t2)}" y2="${y(t2)}" stroke="var(--rv-line)"${Math.abs(t2) < ticks.step / 2 ? ' stroke-width="1.6"' : ""}/>`);
      p.push(`<text x="${pad.l - 6}" y="${y(t2) + 3.5}" text-anchor="end" font-size="9.5" fill="var(--rv-dim)">${shortC(t2)}</text>`);
    }
    if (startIndex > 0) p.push(`<rect x="${pad.l}" y="${pad.t}" width="${startIndex * slot}" height="${ih}" fill="rgba(var(--rv-tint),0.04)"/>`);
    for (const mk of input.marks) {
      const i = at2.get(mo(mk.day));
      if (i != null) p.push(`<line x1="${cx(i)}" x2="${cx(i)}" y1="${pad.t}" y2="${H2 - pad.b}" stroke="var(--rv-dim)" stroke-dasharray="2 3" opacity="0.5"/>`);
    }
    months.forEach((_k, i) => {
      const x = cx(i) - bw / 2;
      const pa = l.past[i];
      const fu = l.fut[i];
      if (pa > 0.5) p.push(`<rect x="${x}" width="${bw}" y="${y(pa)}" height="${y(0) - y(pa)}" rx="2" fill="color-mix(in srgb, ${l.colour} 35%, var(--rv-solid))" stroke="var(--rv-solid)" stroke-width="1.2"/>`);
      if (fu > 0.5) p.push(`<rect class="cp-sh-bar" x="${x}" width="${bw}" y="${y(pa + fu)}" height="${y(pa) - y(pa + fu)}" rx="2" fill="${l.colour}" stroke="var(--rv-solid)" stroke-width="1.2"/>`);
      if (pa + fu > 0.5 && slot >= 26) p.push(`<text x="${cx(i)}" y="${y(pa + fu) - 4}" text-anchor="middle" font-size="9.5" font-weight="650" fill="var(--rv-ink)">${shortC(pa + fu)}</text>`);
      const bk = l.back[i];
      const pr = l.profit[i];
      if (bk > 0.5) p.push(`<rect x="${x}" width="${bw}" y="${y(0)}" height="${y(-bk) - y(0)}" rx="2" fill="var(--sr-paid)" stroke="var(--rv-solid)" stroke-width="1.2"/>`);
      if (pr > 0.5) p.push(`<rect x="${x}" width="${bw}" y="${y(-bk)}" height="${y(-bk - pr) - y(-bk)}" rx="2" fill="var(--sr-net)" stroke="var(--rv-solid)" stroke-width="1.2"/>`);
      const kv = l.kindArr[i];
      if (kv > 0.5) {
        p.push(`<rect x="${x}" width="${bw}" y="${y(-bk - pr)}" height="${y(-bk - pr - kv) - y(-bk - pr)}" rx="2" fill="var(--sr-units)" stroke="var(--rv-solid)" stroke-width="1.2"/>`);
        p.push(`<text x="${cx(i)}" y="${y(-bk - pr - kv) + 12}" text-anchor="middle" font-size="9.5" font-weight="650" fill="var(--rv-ink)">${l.kind?.units.length} res.</text>`);
      }
    });
    const pts = l.stillIn.map((val2, i) => `${cx(i) - slot / 2},${y(i ? l.stillIn[i - 1] : 0)} ${cx(i) - slot / 2},${y(val2)} ${cx(i) + slot / 2},${y(val2)}`).join(" ");
    p.push(`<polyline points="${pts}" fill="none" stroke="var(--rv-ink)" stroke-width="1.8" opacity="0.85"/>`);
    const every = Math.max(1, Math.ceil(months.length / (iw / 46)));
    if (last) months.forEach((k, i) => {
      if (i % every === 0) p.push(`<text x="${cx(i)}" y="${H2 - 6}" text-anchor="middle" font-size="9.5" fill="var(--rv-dim)">${label(k)}</text>`);
    });
    const X = W2 - pad.r + 14;
    p.push(`<text x="${X}" y="${pad.t + 16}" font-size="13" font-weight="700" fill="var(--rv-ink)">${l.h.name}</text>`);
    p.push(`<text x="${X}" y="${pad.t + 34}" font-size="11" fill="var(--rv-dim)">in <tspan font-weight="700" fill="var(--rv-ink)">${shortC(capital(l.h))}</tspan> \xB7 ${(l.share * 100).toFixed(1)}%</text>`);
    p.push(`<text x="${X}" y="${pad.t + 50}" font-size="11" fill="var(--rv-dim)">back <tspan font-weight="700" fill="var(--rv-ink)">${shortC(l.got)}</tspan></text>`);
    if (l.h.cap != null && s.fundMode !== "manual") p.push(`<text x="${X}" y="${pad.t + 66}" font-size="10.5" fill="var(--rv-dim)">${l.h.cap > 0.5 ? `limit ${shortC(l.h.cap)}` : "no more money"}</text>`);
    p.push(`<rect class="cp-sh-live" x="0" y="0" width="0" height="0" rx="2" fill="${l.colour}" stroke="var(--rv-ink)" stroke-width="1.5" visibility="hidden"/><text class="cp-sh-live-t" font-size="11" font-weight="700" fill="var(--rv-ink)" text-anchor="middle" visibility="hidden"></text>`);
    p.push(`<line class="cp-sr-hl" x1="0" x2="0" y1="${pad.t}" y2="${H2 - pad.b}" stroke="var(--rv-ink)" stroke-width="1" opacity="0.4" visibility="hidden"/>`);
    const holder = el("div", { className: "cp-sr-svg cp-sh-lane" });
    holder.innerHTML = `<svg viewBox="0 0 ${W2} ${last ? H2 : H2 - pad.b + 6}" width="100%" xmlns="${NS}" font-family="inherit">${p.join("")}</svg>`;
    const svg = holder.firstElementChild;
    const live = svg.querySelector(".cp-sh-live");
    const liveT = svg.querySelector(".cp-sh-live-t");
    const hl = svg.querySelector(".cp-sr-hl");
    const toSvg = (e) => {
      const r = svg.getBoundingClientRect();
      return { x: (e.clientX - r.left) * W2 / r.width, y: (e.clientY - r.top) * W2 / r.width };
    };
    const colOf = (x) => Math.max(0, Math.min(months.length - 1, Math.floor((x - pad.l) / slot)));
    const amountAt = (yy, i) => Math.max(0, snap(loV + (hiV - loV) * (pad.t + ih - yy) / ih - l.past[i]));
    let drag = null;
    const show2 = (i, a) => {
      const base = l.past[i];
      const top = y(base + a);
      live.setAttribute("x", String(cx(i) - bw / 2));
      live.setAttribute("width", String(bw));
      live.setAttribute("y", String(Math.min(top, y(base))));
      live.setAttribute("height", String(Math.max(1, Math.abs(y(base) - top))));
      live.setAttribute("visibility", "visible");
      liveT.setAttribute("x", String(cx(i)));
      liveT.setAttribute("y", String(Math.max(11, top - 6)));
      liveT.textContent = `${label(months[i])} ${shortC(a)}`;
      liveT.setAttribute("visibility", "visible");
    };
    svg.addEventListener("pointerdown", (e) => {
      const q = toSvg(e);
      const i = colOf(q.x);
      if (q.x < pad.l || q.x > W2 - pad.r || months[i] < startMonth) return;
      drag = { i };
      svg.setPointerCapture(e.pointerId);
      show2(i, amountAt(q.y, i));
      e.preventDefault();
    });
    svg.addEventListener("pointermove", (e) => {
      const q = toSvg(e);
      if (drag) return show2(drag.i, amountAt(q.y, drag.i));
      const i = colOf(q.x);
      const inside = q.x >= pad.l && q.x <= W2 - pad.r;
      hl.setAttribute("x1", String(cx(i)));
      hl.setAttribute("x2", String(cx(i)));
      hl.setAttribute("visibility", inside ? "visible" : "hidden");
      svg.style.cursor = inside && months[i] >= startMonth ? "ns-resize" : "default";
      tip.textContent = inside ? `${l.h.name}, ${label(months[i])}: in ${shortC(l.past[i] + l.fut[i])}${l.past[i] > 0.5 ? " (before today)" : ""} \xB7 capital back ${shortC(l.back[i])} \xB7 profit ${shortC(l.profit[i])}${l.kindArr[i] > 0.5 ? ` \xB7 residences ${l.kind?.units.map((u) => u.id).join(", ")} (${shortC(l.kindArr[i])})` : ""} \xB7 capital still in ${shortC(l.stillIn[i])}` : idle;
    });
    const end = (e, ok) => {
      if (!drag) return;
      const { i } = drag;
      drag = null;
      live.setAttribute("visibility", "hidden");
      liveT.setAttribute("visibility", "hidden");
      if (!ok) return;
      const a = amountAt(toSvg(e).y, i);
      if (Math.abs(a - l.fut[i]) > 0.5) commit(l.h.name, months[i], a);
    };
    svg.addEventListener("pointerup", (e) => end(e, true));
    svg.addEventListener("pointercancel", (e) => end(e, false));
    svg.addEventListener("pointerleave", () => {
      if (!drag) {
        hl.setAttribute("visibility", "hidden");
        tip.textContent = idle;
      }
    });
    return holder;
  };
  const plain = b.shareholders();
  const pct = (x) => x == null ? "\u2014" : `${(x * 100).toFixed(1)}%`;
  const fromToday = holders.reduce((a, h) => a + h.future, 0);
  const status2 = result.gap ? el("span", { className: "cp-bp-badge is-bad" }, `Cash short by ${money2(result.gap.amount)} on ${dayText(result.gap.day)}`) : el("span", { className: "cp-bp-badge is-ok" }, `\u2713 The money pays the works all the time \xB7 ${money2(fromToday)} from today (minimum ${money2(input.target ?? 0)})`);
  const modeSeg = el(
    "div",
    { className: "cp-review-seg" },
    ...[["auto", "Fit to the funding need"], ["manual", "As dragged"]].map(([id, text2]) => el("button", { type: "button", className: (s.fundMode ?? "auto") === id ? "is-on" : "", title: id === "auto" ? "Each shareholder pays when the cash would go below the minimum, in the draw order, up to its limit (\u2699 Settings)" : "The amounts by month that you drag", onclick: () => {
      if (id === "manual" && s.fundMode !== "manual") commit(lanes[0]?.h.name ?? "", "0000-00", 0);
      else b.edit({ fundMode: id });
    } }, text2))
  );
  const table = el(
    "table",
    { className: "cp-cf-table cp-sr-table cp-sh-table" },
    el("thead", {}, el("tr", {}, ...["Shareholder", "Before today", "From today", "Capital", "Share", "Profit", "ROI", "Capital back by", "Paid out in total", "Return per year"].map((x, i) => el("th", { className: i ? "is-num" : "" }, x)))),
    el("tbody", {}, ...lanes.map((l) => {
      const row = plain.find((r) => r.name.trim() === l.h.name);
      return el(
        "tr",
        {},
        el("td", {}, el("span", { className: "cp-pp-dot", style: { background: l.colour } }), el("b", {}, l.h.name)),
        el("td", { className: "is-num" }, l.h.pastAmount > 0.5 ? money2(l.h.pastAmount) : "\u2014"),
        el("td", { className: "is-num" }, l.h.future > 0.5 ? money2(l.h.future) : "\u2014"),
        el("td", { className: "is-num" }, el("b", {}, money2(capital(l.h)))),
        el("td", { className: "is-num" }, pct(l.share)),
        el("td", { className: "is-num" }, money2(row?.profit ?? 0)),
        el("td", { className: "is-num" }, pct(row?.roi)),
        el("td", { className: "is-num" }, l.backDone ? dayText(l.backDone) : s.repay === "none" ? "\u2014" : "at the end"),
        el("td", { className: "is-num" }, money2(l.got)),
        el("td", { className: "is-num", title: "The yearly rate that makes the money in and the money back (capital and profit, on their dates) equal. Money that stays in longer earns less per year." }, el("b", {}, pct(l.irr)))
      );
    }))
  );
  function reservePicker(l, limit, lanesAll, all2) {
    const name = l.h.name;
    const keptBy = /* @__PURE__ */ new Map();
    for (const o of lanesAll) if (o.h.name !== name) for (const u of o.kind?.units ?? []) keptBy.set(u.id, o.h.name);
    const chosen = new Set((s.reserve[name] ?? []).filter((id) => all2.some((u) => u.id === id)));
    const free = (u) => !u.soldOn && !keptBy.has(u.id);
    const dlg = el("dialog", { className: "cp-sh-dlg" });
    const body = el("tbody");
    const summary = el("p", { className: "cp-sh-sum" });
    const apply = el("button", { type: "button", className: "cp-review-icon is-on" }, "Apply");
    const draw = () => {
      let run = 0;
      body.replaceChildren(...all2.map((u) => {
        const on = chosen.has(u.id);
        if (on) run += u.price;
        const status3 = u.soldOn ? `Sold ${dayText(u.soldOn)}` : keptBy.has(u.id) ? `Kept for ${keptBy.get(u.id)}` : "";
        const box = el("input", { type: "checkbox", checked: on, disabled: !free(u), "aria-label": `Keep ${u.id} for ${name}`, onchange: (e) => {
          if (e.target.checked) chosen.add(u.id);
          else chosen.delete(u.id);
          draw();
        } });
        return el(
          "tr",
          { className: `${on ? "is-on" : ""}${free(u) ? "" : " is-off"}`, onclick: (e) => {
            if (e.target !== box && free(u)) box.click();
          } },
          el("td", {}, box),
          el("td", {}, el("b", {}, u.id)),
          el("td", {}, u.type),
          el("td", { className: "is-num" }, String(u.floor)),
          el("td", { className: "is-num" }, u.area ? `${Math.round(u.area)} m\xB2` : ""),
          el("td", { className: "is-num" }, money2(u.price)),
          el("td", { className: "is-num" }, on ? el("b", {}, money2(run)) : ""),
          el("td", { className: "cp-sh-st" }, status3)
        );
      }));
      const over = run - limit;
      const used = limit > 0.5 ? Math.min(1, run / limit) : 0;
      summary.className = `cp-sh-sum${over > 0.5 ? " is-bad" : ""}`;
      summary.replaceChildren(
        el("b", {}, `${chosen.size} residence${chosen.size === 1 ? "" : "s"} \xB7 ${money2(run)}`),
        ` of ${money2(limit)} capital + profit \xB7 `,
        over > 0.5 ? el("b", {}, `${money2(over)} above what ${name} gets back`) : el("b", {}, `${pct(used)} of the payback in residences`),
        over > 0.5 ? "" : ` \xB7 rest in cash ${money2(limit - run)}`
      );
      const fund = b.ladderOf(input, [...keptBy.keys(), ...chosen]);
      if (fund.short > 0.5) summary.append(el("br"), el("b", { className: "is-bad" }, `The residences left for sale do not pay the costs: ${money2(fund.short)} short. Keep fewer residences.`));
      summary.classList.toggle("is-bad", over > 0.5 || fund.short > 0.5);
      apply.disabled = over > 0.5 || fund.short > 0.5;
    };
    const close = () => {
      dlg.close();
      dlg.remove();
    };
    apply.addEventListener("click", () => {
      const reserve = { ...s.reserve, [name]: [...chosen] };
      if (!chosen.size) delete reserve[name];
      close();
      b.edit({ reserve });
    });
    dlg.append(
      el(
        "div",
        { className: "cp-sh-dlg-head" },
        el("h3", {}, `Residences kept for ${name}`),
        el("small", {}, `${name} gets back ${money2(limit)}: capital ${money2(capital(l.h))} + profit ${money2(limit - capital(l.h))}, in cash or in residences. Each residence counts as sold at its list price, so it settles that much of the payback; the rest is paid in cash. The residences left for sale must still pay the costs. Handed over at the keys (${dayText(input.marks.find((x) => x.id === "keys")?.day ?? input.end)}).`)
      ),
      el("div", { className: "cp-sh-dlg-list" }, el(
        "table",
        { className: "cp-cf-table cp-sr-table" },
        el("thead", {}, el("tr", {}, ...["", "Residence", "Type", "Floor", "Area", "Price", "Running total", ""].map((h2, i) => el("th", { className: i >= 3 && i <= 6 ? "is-num" : "" }, h2)))),
        body
      )),
      summary,
      el(
        "div",
        { className: "cp-sh-dlg-foot" },
        el("button", { type: "button", className: "cp-review-icon", title: "Tick residences from the end of the sale order, while the total stays within the payback and the residences left for sale pay the costs", onclick: () => {
          chosen.clear();
          let sum = 0;
          for (const u of saleQueue(all2.filter(free), s.order).reverse()) if (sum + u.price <= limit + 0.5 && b.ladderOf(input, [...keptBy.keys(), ...chosen, u.id]).short <= 0.5) {
            chosen.add(u.id);
            sum += u.price;
          }
          draw();
        } }, "Fill up to the payback"),
        el("button", { type: "button", className: "cp-review-icon", onclick: () => {
          chosen.clear();
          draw();
        } }, "Clear"),
        el("span", { className: "cp-review-spacer" }),
        el("button", { type: "button", className: "cp-review-icon", onclick: close }, "Cancel"),
        apply
      )
    );
    dlg.addEventListener("cancel", (e) => {
      e.preventDefault();
      close();
    });
    draw();
    (document.querySelector(".cp-review") ?? document.body).append(dlg);
    dlg.showModal();
  }
  const all = input.allUnits ?? input.units;
  const gdv = all.reduce((a, u) => a + u.price, 0);
  const avgPrice = gdv / (all.length || 1);
  const resText = (x) => `${(x / avgPrice).toFixed(1)}`;
  const owedOf = (l) => capital(l.h) + Math.max(0, l.sp?.profit ?? 0);
  const owedAll = lanes.reduce((a, l) => a + owedOf(l), 0);
  const valueTable = el(
    "table",
    { className: "cp-cf-table cp-sr-table cp-sh-table" },
    el("thead", {}, el("tr", {}, ...[
      ["Shareholder"],
      ["Share of capital"],
      ["Share of project value", `Share of capital \xD7 the sales value of all ${all.length} residences (${money2(gdv)})`],
      ["\u2248 residences", `At the average price ${money2(avgPrice)}`],
      ["Owed: capital + profit", "What the shareholder gets out of the project: its capital back and its share of the profit"],
      ["\u2248 residences", `At the average price ${money2(avgPrice)}`],
      ["Residences kept", "Residences kept from the sale for this shareholder, handed over at the keys in place of cash"],
      ["Value", "List price of the residences kept"],
      ["Payback in residences", "Value kept \xF7 (capital + profit)"],
      ["Paid in cash", "Capital back and profit in cash, from the cash flow: capital + profit less the residences kept"]
    ].map(([x, tip2], i) => el("th", { className: i ? "is-num" : "", title: tip2 ?? "" }, x)))),
    el("tbody", {}, ...lanes.map((l) => {
      const pv = l.share * gdv;
      const owed = owedOf(l);
      const k = l.kind;
      return el(
        "tr",
        {},
        el("td", {}, el("span", { className: "cp-pp-dot", style: { background: l.colour } }), el("b", {}, l.h.name)),
        el("td", { className: "is-num" }, pct(l.share)),
        el("td", { className: "is-num" }, money2(pv)),
        el("td", { className: "is-num" }, resText(pv)),
        el("td", { className: "is-num" }, el("b", {}, money2(owed))),
        el("td", { className: "is-num" }, el("b", {}, resText(owed))),
        el("td", { className: "is-num" }, el(
          "span",
          { className: "cp-sh-kept" },
          k ? k.units.map((u) => u.id.replace(/^No\.?\s*/, "")).join(", ") : "",
          el("button", { type: "button", className: "cp-review-icon", title: `Choose the residences kept for ${l.h.name}`, onclick: () => reservePicker(l, owedOf(l), lanes, all) }, k ? "Change" : "Reserve\u2026")
        )),
        el("td", { className: "is-num" }, k ? money2(k.value) : "\u2014"),
        el("td", { className: "is-num" }, k ? pct(k.used) : "\u2014"),
        el("td", { className: "is-num" }, money2(l.got - (k?.value ?? 0)))
      );
    })),
    el("tfoot", {}, el(
      "tr",
      {},
      el("td", {}, el("b", {}, "All shareholders")),
      el("td", { className: "is-num" }, "100%"),
      el("td", { className: "is-num" }, el("b", {}, money2(gdv))),
      el("td", { className: "is-num" }, el("b", {}, String(all.length))),
      el("td", { className: "is-num" }, el("b", {}, money2(owedAll))),
      el("td", { className: "is-num" }, el("b", {}, resText(owedAll))),
      el("td", { className: "is-num" }, input.kindValue ? `${Object.values(input.kinds ?? {}).reduce((a, k) => a + k.units.length, 0)} of ${all.length}` : ""),
      el("td", { className: "is-num" }, input.kindValue ? money2(input.kindValue) : ""),
      el("td", { className: "is-num" }, input.kindValue ? pct(input.kindValue / (owedAll || 1)) : ""),
      el("td", { className: "is-num" }, el("b", {}, money2(lanes.reduce((a, l) => a + l.got - (l.kind?.value ?? 0), 0))))
    ))
  );
  return el(
    "section",
    { className: "cp-bp-card cp-sh" },
    el("div", { className: "cp-sr-mini-head" }, el("h3", {}, "Shareholders"), modeSeg, status2),
    legendOf([["Money in (drag)", HOLDER_COLOURS[0]], ["Paid before today", `color-mix(in srgb, ${HOLDER_COLOURS[0]} 35%, var(--rv-solid))`], ["Capital back", "var(--sr-paid)"], ["Profit share", "var(--sr-net)"], ...input.kindValue ? [["Paid in residences", "var(--sr-units)"]] : [], ["Capital still in", "var(--rv-ink)"]]),
    ...lanes.map((l, i) => laneSvg(l, i === lanes.length - 1)),
    tip,
    table,
    el("h4", { className: "cp-sr-h" }, "Value and residences"),
    valueTable
  );
}
function startTable(b, input) {
  const { s, usd, short: short2 } = b;
  const open = { ...input, equityCap: null, equity: [{ name: "Equity", amount: 1e12, day: input.start }] };
  const handover = input.marks.find((mk) => mk.id === "handover")?.day ?? input.end;
  const first = new Date(Date.parse(`${input.start.slice(0, 7)}-01T00:00:00Z`));
  const rows = [];
  for (let i = 1; i <= 9; i++) {
    const d = new Date(first);
    d.setUTCMonth(d.getUTCMonth() + i);
    const from = d.toISOString().slice(0, 10);
    const r = paceSales(open, { order: s.order, count: s.count, every: s.every, from });
    const free = r.sales.filter((x) => !x.fixed);
    rows.push({ from, need: Math.ceil(r.equityUsed / 1e3) * 1e3, last: free.at(-1)?.day, before: r.sales.filter((x) => x.day < handover).length, breakEven: r.breakEven, profit: r.profit });
  }
  const pool = input.holders.reduce((a, e) => a + (e.cap ?? Infinity), 0);
  const current = (s.from ?? input.start).slice(0, 7);
  return el(
    "div",
    { className: "cp-sr-starts" },
    el("h4", { className: "cp-sr-h" }, `Start month: ${s.count} sale${s.count > 1 ? "s" : ""} a ${s.every} (click a row to use it)`),
    el(
      "table",
      { className: "cp-cf-table cp-sr-table" },
      el("thead", {}, el("tr", {}, ...["First sale", "Investor money needed", "Last sale", "Sold before handover", "Break-even", "Profit"].map((h) => el("th", {}, h)))),
      el("tbody", {}, ...rows.map((r) => el("tr", {
        className: `cp-sr-pick${r.from.slice(0, 7) === current ? " is-on" : ""}${r.need > pool + 0.5 ? " is-short" : ""}`,
        title: r.need > pool + 0.5 ? `More than the shareholders can give (${usd(pool)})` : "",
        onclick: () => b.edit({ from: r.from })
      }, el("td", {}, dayText(r.from)), el("td", {}, el("b", {}, usd(r.need))), el("td", {}, dayText(r.last)), el("td", {}, `${r.before} of ${input.units.length}`), el("td", {}, dayText(r.breakEven)), el("td", {}, short2(r.profit)))))
    )
  );
}
function renderFunding(b, m) {
  if (!m) return el("div", { className: "cp-sr2" });
  const v = b.salesView(m);
  const { input, result, rows } = v;
  const charts = chartGrid(b, rows, input, result, v.invShare, { only: ["Funding", "Payback"], tabKey: "funding" });
  return add(
    el("div", { className: "cp-sr2" }),
    drawer(b, v, "funding"),
    gapNote(b, result),
    fundingCard(b, v),
    shareholdersCard(b, v),
    ladderCard(b, v),
    charts,
    b.s.mode === "pace" ? el("details", { className: "cp-sr-details" }, el("summary", {}, "What if the first sale is in another month?"), startTable(b, input)) : null
  );
}

// apps/review/src/ui/business/overall.ts
function renderOverall(b, m, showTab) {
  const { s, val, short: short2 } = b;
  const box = el("div", { className: "cp-bp cp-ov" });
  const model = m?.tasks?.length ? b.salesModel(m) : null;
  const k = b.keys();
  const money = (v) => b.usd(v);
  const pct = (a, c) => `${Math.round(100 * a / (c || 1))}%`;
  const card = (title, tab, tabLabel, rows, note = null) => el(
    "section",
    { className: "cp-bp-card cp-ov-card" },
    el(
      "div",
      { className: "cp-ov-head" },
      el("h3", {}, title),
      showTab ? el("button", { type: "button", className: "cp-review-icon", title: `Open the ${tabLabel} tab`, onclick: () => showTab(tab) }, `${tabLabel} \u2192`) : null
    ),
    el("dl", { className: "cp-ov-list" }, ...rows.filter((r) => Boolean(r)).flatMap(([a, c, cls]) => [el("dt", {}, a), el("dd", { className: cls ?? "" }, c)])),
    note ? el("p", { className: "cp-bp-note" }, note) : null
  );
  const revenue = val(k.revenue);
  const profit = val(k.profit);
  const today = m?.statusDate ?? m?.today ?? null;
  const marks = b.milestoneTasks(m).sort((a, c) => a.finish < c.finish ? -1 : 1);
  const markOf = (id) => id ? marks.find((t) => t.id === id)?.finish ?? null : null;
  const handover = markOf(s.handover) ?? m?.finish ?? null;
  const keysDay = markOf(s.keys);
  const rate = model?.input.rate ?? (val(k.rate) || 1);
  const total = m?.cost?.total ?? null;
  const all = b.units();
  const tiles = [];
  const cards = [];
  if (handover) tiles.push(tile("Handover", dayText(handover), [today ? `${monthsBetween(today, handover)} months from today` : null, keysDay ? `keys to the buyers ${dayText(keysDay)}` : null].filter(Boolean).join(" \xB7 ")));
  if (total) tiles.push(tile("Work done", pct(total.actual, total.budget), `${money(total.actual * rate)} of ${money(total.budget * rate)}`));
  tiles.push(tile("Sales revenue", money(revenue), `${all.length} residences`));
  tiles.push(tile("Profit before tax", money(profit), `${pct(profit, revenue)} of the sales revenue`, profit < 0));
  const plain = [
    ["Unit sales revenue", money(revenue)],
    ["Construction (works + contingency in each package)", money(val(k.constructionAll))],
    ...k.projectContingency ? [["Project contingency", money(val(k.projectContingency))]] : [],
    ["Profit before tax", money(profit), "is-strong"]
  ];
  if (model) {
    const { input, result } = model;
    const eq = b.equityOf(input);
    const rhythm = s.mode === "pace" ? `${s.count} a ${s.every}` : "latest dates";
    const first = result.sales.find((x) => !x.fixed) ?? result.sales[0];
    const last = result.sales.at(-1);
    const before = handover ? result.sales.filter((x) => x.day <= handover).length : null;
    tiles.push(
      tile("Shareholder money from today", money(eq.need), eq.pots.map((e, i) => `${e.name} ${short2(eq.amounts[i] ?? 0)}`).join(" + "), Boolean(result.gap)),
      tile("First sale", dayText(first?.day), `${rhythm} \xB7 last sale ${dayText(last?.day)}`),
      tile("Break-even", result.breakEven ? dayText(result.breakEven) : "not reached", result.breakEven ? `${monthsBetween(input.start, result.breakEven)} months from today` : "the net stays below zero", !result.breakEven),
      tile("Last buyer payment", dayText(result.lastDay), `profit of the cash plan ${money(result.profit)}`)
    );
    cards.push(card("Money", "business", "Business plan", [
      ...plain,
      ["Funded before today", money(input.equityIn)],
      ["Shareholder money from today", money(eq.need)],
      ...eq.pots.map((e, i) => [`\xB7 ${e.name}`, money(eq.amounts[i] ?? 0), "is-dim"]),
      ["From sales (funding strategy)", money(val(k.fromSales))]
    ]));
    cards.push(card("Sales", "sales", "Sales", [
      ["Residences", `${all.length}`],
      ["Sales rhythm", s.mode === "pace" ? `${s.count} sale${s.count > 1 ? "s" : ""} a ${s.every}` : "The latest sale dates"],
      ["First sale", dayText(first?.day)],
      ["Last sale", dayText(last?.day)],
      before != null && ["Sold before handover", `${before} of ${all.length}`],
      ["Break-even", result.breakEven ? dayText(result.breakEven) : "not reached", result.breakEven ? "" : "is-bad"],
      ["Last buyer payment", dayText(result.lastDay)],
      result.gap && ["Cash short", `${money(result.gap.amount)} on ${dayText(result.gap.day)}`, "is-bad"]
    ]));
  } else cards.push(card("Money", "business", "Business plan", [...plain, ["From sales (funding strategy)", money(val(k.fromSales))]]));
  if (marks.length) cards.push(card("Key dates", "schedule", "Schedule", [
    today && ["Today", dayText(today), "is-strong"],
    ...marks.map((t) => [t.name, `${dayText(t.finish)}${t.completion >= 1 ? " \u2713" : ""}`, t.completion >= 1 ? "is-dim" : ""])
  ], "\u2713 = reached"));
  if (total) cards.push(card("Works", "cost", "Cost", [
    ["Budget of the works", money(total.budget * rate)],
    ["Work done", `${money(total.actual * rate)} (${pct(total.actual, total.budget)})`],
    ["Still to pay", money((total.budget - total.actual) * rate), "is-strong"]
  ]));
  box.append(el("div", { className: "cp-sr-kpis" }, ...tiles), el("div", { className: "cp-ov-cards" }, ...cards));
  return box;
}

// apps/review/src/ui/business/plan-tab.ts
function setCell(b, key, value) {
  const cells = { ...b.cells };
  if (value == null) delete cells[key];
  else cells[key] = value;
  b.edit({ cells });
}
function currencyTests(b) {
  const code = escapeRe(b.s.planCurrency);
  const other = b.s.otherCurrency;
  return {
    money: new RegExp(`^\\(?-?${escapeRe(b.planSymbol)}`),
    caption: new RegExp(`^(${escapeRe(b.planSymbol)}|Price in (${code}${other ? `|(?:${other}).*` : ""}))$`, "i"),
    priceIn: new RegExp(`^\\s*Price in ${code}\\s*$`, "i"),
    otherLabel: other ? new RegExp(`^\\s*Price in (?:${other})`, "i") : null
  };
}
function sheetCell(b, sheet, c, L, perArea, tests) {
  const { plan, derivedKeys: derived, derivedLabels, fx } = b;
  const key = `${sheet}!${c.addr}`;
  const v = plan.value(sheet, c.addr);
  const numeric = typeof v === "number";
  const plain = formatCell(v, c.nf);
  if (numeric && b.otherCurrency?.test(plain) || !numeric && tests.otherLabel?.test(String(c.v))) {
    return null;
  }
  const isMoney = numeric && tests.money.test(plain);
  const scaled = isMoney && !perArea && !(sheet === BP && L === "G") && (sheet !== UNITS2 || Math.abs(v) >= 1e4);
  const bpMoney = (x, unit = fx.unit) => unitText(x * fx.factor, fx.symbol, unit);
  const show2 = (x) => !isMoney ? formatCell(x, c.nf) : scaled && fx.unit !== "1" ? bpMoney(Number(x)) : fx.factor === 1 ? formatCell(x, c.nf) : bpMoney(Number(x), "1");
  const td = el("td", { className: `c-${L}${numeric ? " is-num" : ""}${c.b ? " is-bold" : ""}` });
  if (derived.has(key)) {
    td.textContent = show2(v);
    td.classList.add("is-derived");
    td.title = `${c.addr}: ${derived.get(key)}. The page computes this number.${Math.abs(Number(v) - Number(c.v)) > 0.5 ? `
Saved value: ${show2(c.v)}` : ""}`;
  } else if (numeric && plan.isInput(sheet, c.addr)) {
    const changed = plan.isSet(key);
    td.classList.add("is-input");
    if (changed) td.classList.add("is-changed");
    td.title = `${c.addr}: an input of the plan${isMoney ? `, in ${fx.code}` : ""}. Double-click to change it.${changed ? `
Saved value: ${show2(c.v)}` : ""}`;
    const draw = () => td.replaceChildren(show2(v), ...changed ? [el("button", { type: "button", className: "cp-bp-undo", title: `Back to the saved value ${show2(c.v)}`, onclick: () => setCell(b, key, null) }, "\u21BA")] : []);
    draw();
    td.addEventListener("dblclick", () => {
      if (td.querySelector("input")) return;
      const raw = /%/.test(c.nf ?? "") ? `${Number((v * 100).toPrecision(10))}%` : isMoney ? String(Math.round(v * fx.factor * 100) / 100) : String(v);
      const input = el("input", { className: "cp-bp-input", value: raw, "aria-label": `${c.addr}` });
      let done = false;
      const end = (commit) => {
        if (done) return;
        done = true;
        td.classList.remove("is-editing");
        if (!commit || input.value.trim() === raw) return draw();
        const typed = parseTyped(input.value);
        const n = typed != null && isMoney ? typed / fx.factor : typed;
        setCell(b, key, n == null || Math.abs(n - Number(c.v)) < 1e-9 ? null : n);
      };
      input.addEventListener("blur", () => end(true));
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") end(true);
        if (e.key === "Escape") end(false);
      });
      td.classList.add("is-editing");
      td.replaceChildren(input);
      input.focus();
      input.select();
    });
  } else {
    const moved = Boolean(c.f) && numeric && typeof c.v === "number" && Math.abs(v - c.v) > Math.max(0.5, Math.abs(c.v) * 1e-9);
    td.textContent = numeric ? show2(v) : derivedLabels.get(key) ?? (sheet === BP && tests.priceIn.test(plain) ? `Price in ${fx.code}` : plain);
    if (c.f) td.title = `${c.addr} ${c.f}${plan.refs(sheet, c.addr).some((r) => derived.has(r)) ? " (from numbers that the page computes)" : ""}${moved ? `
Saved value: ${show2(c.v)}` : ""}`;
    if (moved) {
      td.classList.add(v > c.v ? "is-up" : "is-down");
      td.append(el("small", {}, ` ${v > c.v ? "\u25B2" : "\u25BC"}`));
    }
  }
  return td;
}
function sheetTables(b, sheet) {
  const cells = b.plan.cellsOf(sheet);
  const tests = currencyTests(b);
  const at2 = new Map(cells.map((c) => [c.addr, c]));
  const pos = cells.map((c) => splitAddr(c.addr) ?? { col: 0, row: 0, letters: "" });
  const maxRow = Math.max(...pos.map((p) => p.row));
  const cols = [...new Set(pos.map((p) => p.letters))].sort((a, c) => a.length - c.length || (a < c ? -1 : 1));
  const textOf2 = (c) => typeof c?.v === "string" ? c.v.trim() : "";
  const breakdownRow = sheet === BP ? /\d+/.exec(cells.find((c) => /^BREAKDOWN$/i.test(textOf2(c)))?.addr ?? "")?.[0] : null;
  const lines = [];
  let gap = false;
  let funding = false;
  let lastGroup = null;
  for (let r = 1; r <= maxRow; r++) {
    const raw = cols.map((L) => at2.get(`${L}${r}`));
    const rowText = raw.map(textOf2).join(" ");
    if (sheet === BP && (/Ex\.?\s*Rate/i.test(rowText) || r === 1 && /^BUSINESS PLAN$/i.test(rowText.trim()))) continue;
    const perArea = /per sqm|per m²|per m2/i.test(rowText);
    const out = /* @__PURE__ */ new Map();
    raw.forEach((c, i) => {
      if (!c) return;
      const L = cols[i];
      if (sheet === BP && tests.caption.test(textOf2(c))) return;
      const td = sheetCell(b, sheet, c, L, perArea, tests);
      if (td) out.set(L, td);
    });
    const isAssumption = Boolean(breakdownRow) && r < Number(breakdownRow);
    if (isAssumption) {
      for (const td of out.values()) td.classList.remove("is-bold");
      if (!out.has("B") && out.has("D") && !out.get("D")?.classList.contains("is-num")) {
        out.set("B", out.get("D"));
        out.delete("D");
      }
      if (!out.has("D") && out.has("E")) {
        out.set("D", out.get("E"));
        out.delete("E");
      }
    }
    if (!out.size) {
      gap = lines.length > 0;
      continue;
    }
    if (sheet === BP && /^\s*Total Investment/i.test(rowText)) funding = true;
    const group = sheet !== BP ? "all" : isAssumption ? "assumptions" : funding ? "funding" : "plan";
    if (group !== lastGroup) gap = false;
    lastGroup = group;
    if (breakdownRow && r === Number(breakdownRow)) out.set("D", el("td", { className: "is-num is-caption" }, `Amount (${b.fx.code})`));
    const nums2 = [...out.values()].filter((td) => td.classList.contains("is-num")).length;
    const bold = raw.some((c) => c?.b);
    const letter = /^[A-E]$/.test(textOf2(at2.get(`A${r}`)));
    const head = !nums2 && (bold || /:$/.test(rowText.trim()) || /^[A-Z][A-Z\s()+-]+$/.test(rowText.trim()) || sheet === UNITS2 && /^No\.?$/.test(textOf2(at2.get(`A${r}`))));
    const note = out.size === 1 && rowText.length > 90;
    const dim = !nums2 && !head && !note && out.size === 1;
    if (out.has("G") && out.has("H")) {
      out.get("G")?.append(el("small", {}, ` ${(out.get("H")?.textContent ?? "").trim().replace(/^\/m2$/, "/m\xB2")}`));
      out.delete("H");
    }
    const isTotal = /^\s*(CAPITAL INVESTED|Remaining to fund)/i.test(rowText);
    lines.push({ group, cells: out, gapBefore: gap, total: letter, grand: letter && /Profit/i.test(rowText), sub: !letter && !isAssumption && nums2 > 0 && isTotal, head, note, dim, header: sheet === UNITS2 && /^No\.?$/.test(textOf2(at2.get(`A${r}`))) });
    gap = false;
  }
  const groups = [...new Set(lines.map((l) => l.group))];
  return Object.fromEntries(groups.map((g) => [g, tableOf(lines.filter((l) => l.group === g))]));
}
function tableOf(lines) {
  const cols = [...new Set(lines.flatMap((l) => [...l.cells.keys()]))].sort((a, b) => a.length - b.length || (a < b ? -1 : 1));
  const shown3 = cols.filter((L) => L !== "G" || lines.some((l) => l.cells.has("D")));
  const float = shown3.includes("G") && !lines.some((l) => l.cells.has("E"));
  const ruled = float ? shown3.filter((L) => L !== "G") : shown3;
  const table = el("table", { className: `cp-bp-sheet cp-bp-print${lines[0]?.group === "all" ? " is-units" : ""}${float ? " has-float" : ""}` });
  for (const l of lines) {
    const cls = [l.gapBefore ? "is-gap" : "", l.total ? "is-total" : "", l.grand ? "is-grand" : "", l.sub ? "is-sub" : "", l.head ? "is-head" : "", l.header ? "is-header" : "", l.note ? "is-note" : "", l.dim ? "is-dim" : ""].filter(Boolean).join(" ");
    if (l.gapBefore) table.append(el("tr", { className: "is-spacer" }, el("td", { colSpan: ruled.length }), ...float ? [el("td", { className: "c-G" })] : []));
    const tr = el("tr", { className: cls });
    if (l.note) {
      const td = [...l.cells.values()][0];
      td.colSpan = ruled.length;
      tr.append(td);
    } else {
      for (const L of shown3) {
        const td = l.cells.get(L) ?? el("td");
        td.className = `${td.className} c-${L}`.trim();
        tr.append(td);
      }
    }
    table.append(tr);
  }
  return table;
}
function renderPlan(b, m) {
  const box = el("div", { className: "cp-bp" });
  if (m?.tasks?.length) b.salesModel(m);
  const tb = sheetTables(b, BP);
  const { json } = b;
  box.append(
    tb.assumptions ? el("section", { className: "cp-bp-card is-narrow" }, el("h3", {}, "Assumptions"), tb.assumptions) : "",
    el("section", { className: "cp-bp-card" }, el("h3", {}, "Business plan"), tb.plan ?? null),
    tb.funding ? el("section", { className: "cp-bp-card" }, el("h3", {}, "Investment and funding"), tb.funding) : "",
    el("p", { className: "cp-bp-note" }, `From ${json.source} (saved ${(json.saved ?? "").replace("T", " ")}, exported ${(json.exported ?? "").replace("T", " ")}). Cells with \u270E are the inputs of the plan: double-click one to change it, Enter to apply, Escape to cancel, \u21BA to go back to the saved value. Cells with \u0192 are computed by the page. The changes stay in this page.`)
  );
  return box;
}
function planTools(b, m) {
  if (m?.tasks?.length) b.salesModel(m);
  const { plan, derivedKeys } = b;
  const check = plan.check();
  const changed = Object.keys(plan.overrides()).filter((key) => !derivedKeys.has(key)).length;
  return [
    changed ? el("span", { className: "cp-bp-badge is-changed" }, `${changed} value${changed > 1 ? "s" : ""} changed`) : check?.length ? el("span", { className: "cp-bp-badge is-bad", title: check.map((c) => `${c.key} ${c.formula}: saved ${c.workbook}, page ${c.page}${c.error ? ` (${c.error})` : ""}`).join("\n") }, `${check.length} formulas do not check`) : el("span", { className: "cp-bp-badge is-ok", title: "Every formula gives its saved value" }, "\u2713 Formulas checked"),
    el("span", { className: "cp-review-spacer" }),
    changed ? el("button", { type: "button", className: "cp-review-icon", onclick: () => b.edit({ cells: {} }) }, "Undo all changes") : null
  ];
}
function renderUnits(b, m) {
  if (m?.tasks?.length) b.salesModel(m);
  return add(
    el("div", { className: "cp-bp" }),
    el("section", { className: "cp-bp-card" }, el("h3", {}, "Residences"), sheetTables(b, UNITS2).all ?? null),
    el("p", { className: "cp-bp-note" }, "Cells with \u270E are inputs: double-click one to change it, Enter to apply, Escape to cancel, \u21BA to go back to the saved value. A change of price moves the business plan and the sales plan. The changes stay in this page.")
  );
}

// apps/review/src/ui/business/sales.ts
function renderPace(b, m) {
  if (!m) return el("div", { className: "cp-sr2" });
  const { usd, short: short2 } = b;
  const v = b.salesView(m);
  const { input, result, rows, handover, keysDay } = v;
  const total = input.units.length;
  const first = result.sales.find((x) => !x.fixed) ?? result.sales[0];
  const last = result.sales.at(-1);
  const beforeHandover = handover ? result.sales.filter((x) => x.day < handover).length : result.sales.length;
  const beforeKeys = keysDay ? result.sales.filter((x) => x.day < keysDay).length : result.sales.length;
  const stages = input.terms.stages;
  const list2 = el("table", { className: "cp-cf-table cp-sr-table" });
  list2.append(el("thead", {}, el("tr", {}, ...["Sale", "Residence", "Type", "Floor", "List price", "SPA", "Deposit", ...stages.map((x) => x.name)].map((h) => el("th", {}, h)))));
  const body = el("tbody");
  for (const sale of result.sales) {
    const pay = (id) => sale.payments.filter((p) => p.stage === id);
    const cellOf = (items) => el("td", {}, items.length ? el("span", {}, short2(items.reduce((a, p) => a + p.amount, 0)), el("small", {}, ` ${dayText(items.at(-1)?.day)}`)) : "\u2014");
    body.append(el(
      "tr",
      { className: sale.fixed ? "is-fixed" : "" },
      el("td", {}, el("b", {}, dayText(sale.day))),
      el("td", {}, sale.unit.id),
      el("td", {}, sale.unit.type),
      el("td", {}, String(sale.unit.floor)),
      el("td", {}, usd(sale.unit.price)),
      el("td", {}, dayText(sale.spa)),
      cellOf([...pay("reservation"), ...pay("deposit")]),
      ...stages.map((x) => cellOf(pay(x.id)))
    ));
  }
  for (const [name, k] of Object.entries(input.kinds ?? {})) {
    for (const u of k.units) body.append(el(
      "tr",
      { className: "is-fixed" },
      el("td", {}, el("b", {}, "Kept")),
      el("td", {}, u.id),
      el("td", {}, u.type),
      el("td", {}, String(u.floor)),
      el("td", {}, usd(u.price)),
      el("td", { colSpan: 2 + stages.length }, `For ${name}, at the keys (${dayText(input.kindDay)}), in place of cash`)
    ));
  }
  list2.append(body);
  return add(
    el("div", { className: "cp-sr2" }),
    drawer(b, v, "sales"),
    kpis(
      kpi("First sale", dayText(first?.day), rhythmText(b.s)),
      kpi("Last sale", dayText(last?.day), `${total} residences`),
      kpi("Sold before handover", `${beforeHandover} of ${total}`, `handover ${dayText(handover)}`),
      kpi("Sold before the keys", `${beforeKeys} of ${total}`, `keys ${dayText(keysDay)} \xB7 later buyers pay the full price at the SPA`)
    ),
    chartGrid(b, rows, input, result, v.invShare, { only: ["Sales pace"], tabKey: "pace" }),
    el("section", { className: "cp-bp-card" }, el("h3", {}, "Sales list: each residence, its sale date and its payments"), list2)
  );
}
function renderPayPlan(b, m) {
  if (!m) return el("div", { className: "cp-sr2" });
  const { usd, short: short2 } = b;
  const v = b.salesView(m);
  const { input, result, rows } = v;
  const terms = input.terms;
  const pct = (x) => `${Math.round(x * 1e3) / 10}%`;
  const whenOf = (st) => `${input.options.find((o) => o.id === st.at)?.name ?? st.at}${st.lead ? `, ${st.lead} month${st.lead > 1 ? "s" : ""} before` : ""}`;
  const paid = result.sales.reduce((a, x) => a + x.payments.reduce((c, p2) => c + p2.amount, 0), 0);
  const avg = input.units.reduce((a, u) => a + u.price, 0) / (input.units.length || 1);
  const stageRows = [
    ["Reservation", usd(terms.reservation), "On the sale day", "Part of the deposit"],
    ["Deposit", pct(terms.deposit), `At the SPA, ${terms.spaDays} days after the sale`, "Sale and purchase agreement signed"],
    ...terms.stages.map((st) => [st.name, pct(st.share), dayText(st.day), whenOf(st)])
  ];
  const table = el(
    "table",
    { className: "cp-cf-table cp-sr-table" },
    el("thead", {}, el("tr", {}, ...["Payment", "Share of the price", "Due", "From the schedule"].map((h) => el("th", {}, h)))),
    el("tbody", {}, ...stageRows.map((r, i) => el("tr", {}, el("td", {}, el("span", { className: "cp-pp-dot", style: { background: i < 2 ? STAGE_COLOURS.deposit : STAGE_COLOURS[terms.stages[i - 2]?.id ?? ""] ?? "#999" } }), el("b", {}, r[0])), ...r.slice(1).map((x) => el("td", {}, x)))))
  );
  return add(
    el("div", { className: "cp-sr2" }),
    kpis(
      kpi("Reservation", usd(terms.reservation), "paid on the sale day"),
      kpi("Deposit at the SPA", pct(terms.deposit), `about ${short2(terms.deposit * avg)} for the average residence`),
      kpi("Stage payments", String(terms.stages.length), terms.stages.map((st) => `${st.name} ${pct(st.share)}`).join(" \xB7 ")),
      kpi("Paid by the buyers", usd(paid), `to the last payment, ${dayText(result.lastDay)}`)
    ),
    el(
      "section",
      { className: "cp-bp-card" },
      el("h3", {}, "Payment plan: what a buyer pays, and when"),
      table,
      el("p", { className: "cp-bp-note" }, "A buyer who signs after a stage date pays that stage at the SPA. After the keys, the full price is due at the SPA.")
    ),
    el("details", { className: "cp-sr-details", open: Boolean(b.view.more), ontoggle: (e) => {
      b.view.more = e.target.open;
    } }, el("summary", {}, "Change the payment terms"), el("div", { className: "cp-sr-drawer is-inline" }, settings(b, input, "payment"))),
    chartGrid(b, rows, input, result, v.invShare, { only: ["Buyer payments", "Price at signing"], tabKey: "payplan" })
  );
}

// apps/review/src/ui/business/index.ts
function createBusinessTabs({ json, context, assumptions }) {
  if (!json?.sheets?.[BP]) return [];
  const workbook = json;
  const spendCache = /* @__PURE__ */ new WeakMap();
  const view = { chartTabs: {}, more: false, details: false };
  const open = (ctx) => openBusiness({ json: workbook, context, assumptions, money: ctx.money, calendar: ctx.calendar, rerender: ctx.rerender, spendCache, view });
  const tab = (fn) => (m, ctx) => fn(open(ctx), m, ctx);
  const tools = (fn) => (m, ctx) => fn(open(ctx), m);
  const DEV = "Project development";
  const SALES = "Sales";
  return [
    { id: "overall", section: DEV, label: "Dashboard", home: true, render: tab((b, m, ctx) => renderOverall(b, m, ctx.showTab)) },
    { id: "business", section: DEV, label: "Business plan", start: true, render: tab(renderPlan), tools: tools(planTools) },
    { id: "funding", section: DEV, label: "Funding", render: tab(renderFunding), tools: tools(toolsOf({ more: "How the shareholder money comes in, limits, payback, minimum cash" })) },
    { id: "cash", section: DEV, label: "Cash flow", render: tab(renderCash), tools: tools(toolsOf()) },
    { id: "spend", section: DEV, label: "Spending", render: tab(renderSpend), tools: tools(toolsOf()) },
    { id: "sales", section: SALES, label: "Sales pace", render: tab(renderPace), tools: tools(toolsOf({ rhythm: true, more: "Sale order, and the check of the latest sale dates" })) },
    { id: "payplan", section: SALES, label: "Payment plan", render: tab(renderPayPlan), tools: tools(toolsOf()) },
    { id: "units", section: SALES, label: "Residences", render: tab(renderUnits), tools: tools(planTools) }
  ];
}

// apps/review/src/main.ts
var status = document.getElementById("Status");
var say = (text2) => {
  status.textContent = text2;
};
async function projectOf(params) {
  const project = params.get("project");
  if (project) return fetchProject(project);
  const src = params.get("src");
  if (!src) return null;
  const ifc = new URL(src, document.baseURI).href;
  return { name: stem(decodeURIComponent(new URL(ifc).pathname.split("/").pop() ?? "model")), ifc };
}
var stem = (name) => name.replace(/\.ifc$/i, "");
var EMPTY = [
  "ISO-10303-21;",
  "HEADER;",
  "FILE_DESCRIPTION(('ViewDefinition [ReferenceView]'),'2;1');",
  "FILE_NAME('Empty.ifc','',(''),(''),'','','');",
  "FILE_SCHEMA(('IFC4'));",
  "ENDSEC;",
  "DATA;",
  "#1=IFCPROJECT('0YvctVUKr0kugbFTf53O9L',$,'Project',$,$,$,$,$,$);",
  "ENDSEC;",
  "END-ISO-10303-21;"
].join("\n");
var emptyIfc = () => new File([EMPTY], "Empty.ifc");
async function fetchIfc(address) {
  const response = await fetch(address, { cache: "no-cache" });
  if (!response.ok) throw new Error(`${address}: HTTP ${response.status}`);
  return new File([await response.blob()], decodeURIComponent(new URL(address).pathname.split("/").pop() ?? "model.ifc"));
}
async function restore(context, storage) {
  if (!storage.supported) return;
  const copy = await storage.read();
  if (!copy) return;
  try {
    const saved = await readContextData(copy);
    const entry = saved.plugins[review.id];
    if (entry) update(context, (draft) => {
      draft.plugins[review.id] = entry;
    });
  } catch (error) {
    console.warn("[review] the copy of the last visit is not read:", error);
  }
  clearUndo(context);
}
async function businessPlan(project) {
  if (!project.businessPlan) return null;
  try {
    const response = await fetch(project.businessPlan, { cache: "no-cache" });
    return response.ok ? await response.json() : null;
  } catch (error) {
    console.warn("[review] no business plan:", error);
    return null;
  }
}
async function dollarRate(file, root) {
  const items = file.byType("IfcCostItem");
  const top = items.find((item) => root !== null && item.get("Identification") === root) ?? items[0];
  if (!top) return {};
  for (const values of Object.values(await psetValues(top))) {
    const base = Object.entries(values).find(([key, value]) => /^Budget[A-Z]{3}$/.test(key) && !/USD$/.test(key) && typeof value === "number");
    const usd = values.BudgetUSD;
    if (base && typeof usd === "number" && base[1]) return { USD: usd / base[1] };
  }
  return {};
}
var shown2 = null;
async function show(project, source, params = new URLSearchParams(), empty = false) {
  document.title = empty ? "Project review" : `${project.title ?? "Project review"} - ${project.name}`;
  const engine = await createEngine(null);
  const context = createContext(engine);
  attachUndo(context);
  const [modelId] = (await loadModel(context, source)).modelIds;
  const file = modelId ? liveFile(context, modelId) : null;
  if (!modelId || !file) throw new Error(`${source.name} did not open`);
  const key = `review-${project.ifc.replace(/[^\w.-]+/g, "_")}`;
  const storage = opfsStorage(key);
  if (!empty) {
    await restore(context, storage);
    if (storage.supported) autosave(context, storage);
  }
  const programme = readIfcProgramme(file);
  const day = reviewDay(programme);
  let cached = null;
  const review2 = () => {
    const progress2 = reviewData(context).progress;
    if (cached?.progress !== progress2) cached = { progress: progress2, value: reviewOf(programme, day, progress2) };
    return cached.value;
  };
  const progress = empty ? null : await progressControl({ context, modelId, write: (edits) => programme.writeProgress(edits), name: source.name, key });
  const json = await businessPlan(project);
  const extraTabs = json ? createBusinessTabs({ json, context, assumptions: project.business }) : [];
  const rates = await dollarRate(file, review2().cost?.root ?? null);
  shown2?.root.remove();
  shown2?.stopCompact();
  status.hidden = true;
  const mounted = mountReview({ context, programme, review: review2, project, rates, extraTabs, progress, openFile });
  shown2 = { root: mounted.root, context, stopCompact: watchCompact(mounted.root) };
  mounted.open(params.get("select"));
  const tab = params.get("tab");
  if (tab) mounted.showTab(tab);
  window.bonsai = { engine, context, lib, programme, review: mounted, ready: true };
}
async function showFile(source) {
  if (!source || !/\.ifc$/i.test(source.name)) return;
  say(`Reading ${source.name}\u2026`);
  status.hidden = false;
  try {
    await show({ name: stem(source.name), ifc: source.name }, source);
  } catch (error) {
    console.error(error);
    say(`Could not open ${source.name}: ${error.message}`);
    if (shown2) status.onclick = () => {
      status.hidden = true;
    };
  }
}
async function openFile() {
  await showFile(await pickFile(".ifc"));
}
async function main() {
  const params = new URLSearchParams(location.search);
  const project = await projectOf(params);
  if (project) {
    say(`Downloading ${project.name}\u2026`);
    await show(project, await fetchIfc(project.ifc), params);
  } else await show({ name: "Project", ifc: "Empty.ifc" }, emptyIfc(), params, true);
  window.addEventListener("dragover", (event) => event.preventDefault());
  window.addEventListener("drop", (event) => {
    event.preventDefault();
    void showFile(event.dataTransfer?.files[0]);
  });
  window.addEventListener("keydown", (event) => {
    const command = event.ctrlKey || event.metaKey;
    if (!command || isTyping() || !shown2) return;
    const key = event.key.toLowerCase();
    if (key === "z" && !event.shiftKey) undo(shown2.context);
    else if (key === "y" || key === "z" && event.shiftKey) redo(shown2.context);
    else return;
    event.preventDefault();
  });
}
main().catch((error) => {
  console.error(error);
  say(`Could not open the review: ${error.message}`);
  window.bonsai = { ready: true, error: error.message };
});
