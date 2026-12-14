var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// apps/construction/src/construction/ifc.ts
function readQuantity(quantity) {
  if (!quantity?.isA("IfcPhysicalSimpleQuantity")) return null;
  return { ifcClass: quantity.isA(), value: Number(quantity.get(VALUE) ?? 0) };
}
function durationDays(value) {
  const match = /^P(?:([\d.]+)W)?(?:([\d.]+)D)?(?:T(?:([\d.]+)H)?(?:([\d.]+)M)?)?$/.exec(text(value));
  if (!match) return 0;
  const [, weeks = 0, days = 0, hours = 0, minutes = 0] = match.map((part) => Number(part ?? 0));
  return weeks * 5 + days + hours / 8 + minutes / 480;
}
var text, VALUE, quantityValue, dayDuration;
var init_ifc = __esm({
  "apps/construction/src/construction/ifc.ts"() {
    "use strict";
    text = (value) => value == null ? "" : String(value);
    VALUE = 3;
    quantityValue = (quantity, value) => ({ [quantity.attributeName(VALUE)]: value });
    dayDuration = (days) => `P${days}D`;
  }
});

// apps/construction/src/construction/calendar.ts
import { addWorkCalendar as apiAddWorkCalendar, addWorkTime, assignRecurrencePattern, editRecurrencePattern, editWorkCalendar } from "@aeco-dev/ifcopenshell/api/sequence";
import { assignControl } from "@aeco-dev/ifcopenshell/api/control";
import { deriveCalendar } from "@aeco-dev/ifcopenshell/util/sequence";
function isWorkday(calendar, day2) {
  const weekday = ((dayNumber(day2) + 3) % 7 + 7) % 7 + 1;
  return calendar.weekdays.includes(weekday) && !calendar.holidays.includes(day2.slice(0, 10));
}
function nextWorkday(calendar, day2) {
  if (!calendar.weekdays.length) throw new Error("The calendar has no work days");
  let found = day2.slice(0, 10);
  while (!isWorkday(calendar, found)) found = addDays(found, 1);
  return found;
}
function workdaysBetween(calendar, first, last) {
  let count = 0;
  for (let day2 = first.slice(0, 10); day2 <= last.slice(0, 10); day2 = addDays(day2, 1)) if (isWorkday(calendar, day2)) count++;
  return count;
}
function workdayIndex(calendar, start) {
  const days = [nextWorkday(calendar, start)];
  const at = (index) => {
    while (days.length <= index) days.push(nextWorkday(calendar, addDays(days[days.length - 1], 1)));
    return days[Math.max(0, index)];
  };
  const indexOf = (day2) => {
    const target = nextWorkday(calendar, day2);
    let index = 0;
    while (at(index) < target) index++;
    return index;
  };
  return { at, indexOf };
}
function addWorkCalendar(file, calendar, name = "Work calendar") {
  const workCalendar = apiAddWorkCalendar(file, { name });
  editWorkCalendar(file, workCalendar, { PredefinedType: "FIRSTSHIFT" });
  const pattern = assignRecurrencePattern(file, addWorkTime(file, workCalendar, { timeType: "WorkingTimes" }), { recurrenceType: "WEEKLY" });
  editRecurrencePattern(file, pattern, { WeekdayComponent: calendar.weekdays });
  for (const day2 of calendar.holidays) {
    const time = addWorkTime(file, workCalendar, { timeType: "ExceptionTimes" });
    for (const attribute of dateNames(time)) time.set(attribute, day2);
  }
  return workCalendar;
}
function readCalendar(workCalendar) {
  const weekdays = (workCalendar.WorkingTimes ?? []).map((time) => time.RecurrencePattern).filter((pattern) => pattern?.RecurrenceType === "WEEKLY").flatMap((pattern) => pattern.WeekdayComponent ?? []);
  const holidays = (workCalendar.ExceptionTimes ?? []).map((time) => text(time.get(dateNames(time)[0]))).filter(Boolean);
  return { weekdays: weekdays.length ? [...new Set(weekdays)].sort() : WEEKDAYS.weekdays, holidays };
}
function calendarOf(task) {
  const found = deriveCalendar(task);
  return found ? readCalendar(found) : WEEKDAYS;
}
var WEEKDAYS, MS, dayNumber, dayOf, addDays, dateNames, assignCalendar;
var init_calendar = __esm({
  "apps/construction/src/construction/calendar.ts"() {
    "use strict";
    init_ifc();
    WEEKDAYS = { weekdays: [1, 2, 3, 4, 5], holidays: [] };
    MS = 864e5;
    dayNumber = (day2) => Math.round(Date.parse(`${day2.slice(0, 10)}T00:00:00Z`) / MS);
    dayOf = (number) => new Date(number * MS).toISOString().slice(0, 10);
    addDays = (day2, count) => dayOf(dayNumber(day2) + count);
    dateNames = (time) => time.attributes().includes("Start") ? ["Start", "Finish"] : ["StartDate", "FinishDate"];
    assignCalendar = (file, workCalendar, tasks) => assignControl(file, workCalendar, tasks);
  }
});

// apps/construction/src/construction/planning.ts
import { createEntity } from "@aeco-dev/ifcopenshell/api/root";
import { addTask as apiAddTask, addTaskTime, assignProduct, editTask } from "@aeco-dev/ifcopenshell/api/sequence";
import { getNestedTasks, getParentTask, getRootTasks, getTaskOutputs, getTasksForProduct, getWorkScheduleTasks } from "@aeco-dev/ifcopenshell/util/sequence";
function addWorkSchedule(file, { name, start, predefinedType = "PLANNED" }) {
  const schedule3 = createEntity(file, { ifcClass: "IfcWorkSchedule", name, predefinedType });
  schedule3.CreationDate = (/* @__PURE__ */ new Date()).toISOString().slice(0, 19);
  schedule3.StartTime = dateTime(start, "08:00:00");
  return schedule3;
}
function addTask(file, { schedule: schedule3, parent, name, identification, duration = 0, milestone = false }) {
  if (!schedule3 && !parent) throw new Error("A task needs a schedule or a parent task");
  const task = apiAddTask(file, { workSchedule: parent ? null : schedule3, parentTask: parent ?? null, name, identification, predefinedType: "CONSTRUCTION" });
  editTask(file, task, { IsMilestone: milestone });
  setDuration(file, task, milestone ? 0 : duration);
  return task;
}
function setDuration(file, task, days) {
  const time = taskTime(file, task);
  time.DurationType = "WORKTIME";
  time.ScheduleDuration = dayDuration(days);
}
function linkTasks(file, predecessor, successor, { type = "FINISH_START", lag = 0 } = {}) {
  const rel = createEntity(file, { ifcClass: "IfcRelSequence" });
  rel.RelatingProcess = predecessor;
  rel.RelatedProcess = successor;
  rel.SequenceType = type;
  if (lag) rel.TimeLag = file.create("IfcLagTime", { LagValue: file.create("IfcDuration", [dayDuration(lag)]), DurationType: "WORKTIME" });
  return rel;
}
function assignOutputs(file, task, products) {
  for (const product of products) assignProduct(file, product, task);
}
function taskRow(task) {
  const time = task.TaskTime;
  const completion = time?.Completion;
  const parent = getParentTask(task);
  let depth = 0;
  for (let item = parent; item; item = getParentTask(item)) depth++;
  return {
    id: task.GlobalId,
    name: text(task.Name),
    identification: text(task.Identification),
    parent: parent?.GlobalId ?? null,
    depth,
    children: getNestedTasks(task).map((item) => item.GlobalId),
    milestone: Boolean(task.IsMilestone),
    duration: durationDays(time?.ScheduleDuration),
    start: day(time?.ScheduleStart),
    finish: day(time?.ScheduleFinish),
    float: time?.TotalFloat ? durationDays(time.TotalFloat) : null,
    critical: Boolean(time?.IsCritical),
    actualStart: day(time?.ActualStart),
    actualFinish: day(time?.ActualFinish),
    completion: typeof completion === "number" ? completion : null,
    predecessors: (task.IsSuccessorFrom ?? []).map((rel) => ({
      task: rel.RelatingProcess.GlobalId,
      type: rel.SequenceType ?? "FINISH_START",
      lag: durationDays(rel.TimeLag?.LagValue?.wrappedValue)
    })),
    outputs: [...getTaskOutputs(task)].map((product) => product.GlobalId)
  };
}
function schedule(tasks, calendar, start) {
  const days = workdayIndex(calendar, start);
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const spans = new Map(tasks.map((task) => [task.id, task.actualStart && task.actualFinish ? Math.max(0, days.indexOf(task.actualFinish) + 1 - days.indexOf(task.actualStart)) : Math.ceil(task.duration)]));
  const length = (id) => spans.get(id);
  const links = tasks.flatMap((task) => task.predecessors.filter((link) => byId.has(link.task)).map((link) => ({ ...link, from: link.task, to: task.id })));
  const waiting = new Map(tasks.map((task) => [task.id, 0]));
  for (const link of links) waiting.set(link.to, waiting.get(link.to) + 1);
  const order = tasks.filter((task) => waiting.get(task.id) === 0).map((task) => task.id);
  for (let index = 0; index < order.length; index++) {
    for (const link of links) {
      if (link.from !== order[index]) continue;
      waiting.set(link.to, waiting.get(link.to) - 1);
      if (waiting.get(link.to) === 0) order.push(link.to);
    }
  }
  if (order.length < tasks.length) throw new Error(`The links make a loop: ${tasks.filter((task) => waiting.get(task.id) > 0).map((task) => task.id).join(", ")}`);
  const early = /* @__PURE__ */ new Map();
  for (const id of order) {
    const task = byId.get(id);
    let first = 0;
    for (const link of links.filter((item) => item.to === id)) {
      const from = early.get(link.from);
      const fromEnd = from + length(link.from);
      first = Math.max(first, {
        FINISH_START: fromEnd + link.lag,
        START_START: from + link.lag,
        FINISH_FINISH: fromEnd + link.lag - length(id),
        START_FINISH: from + link.lag - length(id)
      }[link.type]);
    }
    if (task.actualStart) first = days.indexOf(task.actualStart);
    else if (task.actualFinish) first = days.indexOf(task.actualFinish) + 1 - length(id);
    early.set(id, Math.max(0, first));
  }
  const end = Math.max(0, ...order.map((id) => early.get(id) + length(id)));
  const late = /* @__PURE__ */ new Map();
  for (const id of [...order].reverse()) {
    let last = end;
    for (const link of links.filter((item) => item.from === id)) {
      const toEnd = late.get(link.to);
      const toStart = toEnd - length(link.to);
      last = Math.min(last, {
        FINISH_START: toStart - link.lag,
        START_START: toStart - link.lag + length(id),
        FINISH_FINISH: toEnd - link.lag,
        START_FINISH: toEnd - link.lag + length(id)
      }[link.type]);
    }
    late.set(id, last);
  }
  const finishDay = (first, id) => days.at(first + Math.max(0, length(id) - 1));
  return new Map(order.map((id) => {
    const first = early.get(id);
    const lateFirst = late.get(id) - length(id);
    const float = lateFirst - first;
    return [id, { start: days.at(first), finish: finishDay(first, id), lateStart: days.at(lateFirst), lateFinish: finishDay(lateFirst, id), float, critical: float <= 0 }];
  }));
}
function cascade(file, workSchedule) {
  const tasks = tasksOf(workSchedule);
  const calendar = tasks[0] ? calendarOf(tasks[0]) : WEEKDAYS;
  const timings = schedule(tasks.map(taskRow).filter((row) => !row.children.length), calendar, text(workSchedule.StartTime).slice(0, 10));
  const write = (task, timing, duration) => {
    const time = taskTime(file, task);
    time.ScheduleStart = time.EarlyStart = dateTime(timing.start, "08:00:00");
    time.ScheduleFinish = time.EarlyFinish = dateTime(timing.finish, "17:00:00");
    if (timing.lateStart) time.LateStart = dateTime(timing.lateStart, "08:00:00");
    if (timing.lateFinish) time.LateFinish = dateTime(timing.lateFinish, "17:00:00");
    time.TotalFloat = dayDuration(timing.float);
    time.IsCritical = timing.critical;
    if (duration !== void 0) time.ScheduleDuration = dayDuration(duration);
  };
  const timed = new Map(timings);
  for (const task of [...tasks].reverse()) {
    const kids = getNestedTasks(task).map((item) => timed.get(item.GlobalId)).filter((item) => item !== void 0);
    if (!kids.length) {
      const timing = timings.get(task.GlobalId);
      if (timing) write(task, timing);
      continue;
    }
    const start = kids.map((kid) => kid.start).sort()[0];
    const finish = kids.map((kid) => kid.finish).sort().at(-1);
    const summary = { start, finish, float: Math.min(...kids.map((kid) => kid.float)), critical: kids.some((kid) => kid.critical) };
    timed.set(task.GlobalId, summary);
    write(task, summary, workdaysBetween(calendar, start, finish));
  }
  return tasks.map(taskRow);
}
function recordProgress(file, task, { actualStart, actualFinish, completion, statusDate }) {
  const time = taskTime(file, task);
  if (actualStart) time.ActualStart = dateTime(actualStart, "08:00:00");
  if (actualFinish) time.ActualFinish = dateTime(actualFinish, "17:00:00");
  if (actualFinish) time.Completion = 1;
  else if (completion !== void 0) time.Completion = completion;
  if (statusDate) time.StatusTime = dateTime(statusDate, "17:00:00");
  time.DataOrigin = "MEASURED";
  editTask(file, task, { Status: time.ActualFinish ? "COMPLETED" : time.ActualStart ? "STARTED" : "NOT STARTED" });
}
var day, dateTime, taskTime, tasksOf, taskRows;
var init_planning = __esm({
  "apps/construction/src/construction/planning.ts"() {
    "use strict";
    init_calendar();
    init_ifc();
    day = (value) => text(value).slice(0, 10) || null;
    dateTime = (value, time) => `${value}T${time}`;
    taskTime = (file, task) => task.TaskTime ?? addTaskTime(file, task);
    tasksOf = (schedule3) => getWorkScheduleTasks(schedule3);
    taskRows = (schedule3) => tasksOf(schedule3).map(taskRow);
  }
});

// apps/construction/src/construction/costing.ts
import { assignControl as assignControl2 } from "@aeco-dev/ifcopenshell/api/control";
import { addCostItem as apiAddCostItem, addCostItemQuantity, addCostValue, assignCostItemQuantity, editCostItem, editCostItemQuantity, editCostValue, editCostValueFormula } from "@aeco-dev/ifcopenshell/api/cost";
import { createEntity as createEntity2 } from "@aeco-dev/ifcopenshell/api/root";
import { calculateAppliedValue, getCostItemAssignments, getCostItemsForProduct, getNestedCostItems, getRootCostItems, getScheduleCostItems, getTotalQuantity, serialiseCostValue } from "@aeco-dev/ifcopenshell/util/cost";
function addCostSchedule(file, { name, predefinedType = "BUDGET", status }) {
  const schedule3 = createEntity2(file, { ifcClass: "IfcCostSchedule", name, predefinedType });
  schedule3.UpdateDate = (/* @__PURE__ */ new Date()).toISOString().slice(0, 19);
  if (status) schedule3.Status = status;
  return schedule3;
}
function addCostItem(file, { schedule: schedule3, parent, name, identification }) {
  if (!schedule3 && !parent) throw new Error("A cost item needs a schedule or a parent item");
  const item = apiAddCostItem(file, parent ? { costItem: parent } : { costSchedule: schedule3 });
  editCostItem(file, item, { Name: name, ...identification ? { Identification: identification } : {} });
  return item;
}
function addQuantity(file, item, { ifcClass, value }, name) {
  const quantity = addCostItemQuantity(file, item, { ifcClass });
  editCostItemQuantity(file, quantity, { ...name ? { Name: name } : {}, ...quantityValue(quantity, value) });
}
function addValues(file, item, values) {
  for (const { value, category } of values) editCostValue(file, addCostValue(file, item), { AppliedValue: value, Category: category ?? null });
}
function itemQuantity(item) {
  const first = readQuantity(item.CostQuantities?.[0]);
  return first ? { ifcClass: first.ifcClass, value: getTotalQuantity(item) ?? 0 } : null;
}
function itemTotal(item) {
  const values = item.CostValues ?? [];
  if (!values.length) return getNestedCostItems(item).reduce((sum, child) => sum + itemTotal(child), 0);
  return (getTotalQuantity(item) ?? 1) * values.reduce((sum, value) => sum + calculateAppliedValue(item, value), 0);
}
function costRow(item) {
  const values = (item.CostValues ?? []).map((value) => ({ value: calculateAppliedValue(item, value), ...value.Category ? { category: text(value.Category) } : {} }));
  const parent = (item.Nests ?? [])[0]?.RelatingObject;
  let depth = 0;
  for (let up = parent; up?.isA("IfcCostItem"); up = up.Nests?.[0]?.RelatingObject) depth++;
  return {
    id: item.GlobalId,
    name: text(item.Name),
    identification: text(item.Identification),
    parent: parent?.isA("IfcCostItem") ? parent.GlobalId : null,
    depth,
    quantity: itemQuantity(item),
    values,
    rate: values.reduce((sum, value) => sum + value.value, 0),
    total: itemTotal(item),
    products: getCostItemAssignments(item, { filterByType: "PRODUCT" }).map((object) => object.GlobalId),
    tasks: getCostItemAssignments(item, { filterByType: "PROCESS" }).map((object) => object.GlobalId)
  };
}
function cashFlow(schedule3, calendar = WEEKDAYS) {
  const months = /* @__PURE__ */ new Map();
  const add = (day2, value) => months.set(day2.slice(0, 7), (months.get(day2.slice(0, 7)) ?? 0) + value);
  for (const { total, tasks } of budgetLines(schedule3)) {
    const dated = tasks.filter((task) => task.start && task.finish);
    const perDay = total / dated.reduce((sum, task) => sum + Math.max(1, workdaysBetween(calendar, task.start, task.finish)), 0);
    for (const task of dated) {
      let worked = 0;
      for (let day2 = task.start; day2 <= task.finish; day2 = addDays(day2, 1)) if (isWorkday(calendar, day2) && ++worked) add(day2, perDay);
      if (!worked) add(task.start, perDay);
    }
  }
  let cumulative = 0;
  return [...months.keys()].sort().map((month) => {
    const planned = months.get(month);
    cumulative += planned;
    return { month, planned, cumulative };
  });
}
var assignCostItem, costItemsOf, costRows, budgetLines;
var init_costing = __esm({
  "apps/construction/src/construction/costing.ts"() {
    "use strict";
    init_calendar();
    init_ifc();
    init_planning();
    assignCostItem = (file, item, objects) => assignControl2(file, item, objects);
    costItemsOf = (schedule3) => getScheduleCostItems(schedule3);
    costRows = (schedule3) => costItemsOf(schedule3).map(costRow);
    budgetLines = (schedule3) => costItemsOf(schedule3).map((item) => ({ total: itemTotal(item), tasks: getCostItemAssignments(item, { filterByType: "PROCESS" }).map(taskRow) })).filter((line) => line.tasks.length);
  }
});

// apps/construction/src/construction/resources.ts
import { addCostValue as addCostValue2, editCostValue as editCostValue2 } from "@aeco-dev/ifcopenshell/api/cost";
import { addResource as apiAddResource, addResourceQuantity, addResourceTime, assignResource, editResource, editResourceQuantity } from "@aeco-dev/ifcopenshell/api/resource";
import { assignProcess } from "@aeco-dev/ifcopenshell/api/sequence";
import { addConversionBasedUnit } from "@aeco-dev/ifcopenshell/api/unit";
import { calculateAppliedValue as calculateAppliedValue2 } from "@aeco-dev/ifcopenshell/util/cost";
import { getNestedResources } from "@aeco-dev/ifcopenshell/util/resource";
import { getTaskResources } from "@aeco-dev/ifcopenshell/util/sequence";
function addResource(file, { ifcClass = "IfcLaborResource", name, identification, parent }) {
  const resource = apiAddResource(file, { ifcClass, name, parentResource: parent ?? null });
  if (identification) editResource(file, resource, { Identification: identification });
  return resource;
}
function setResourceQuantity(file, resource, { ifcClass, value }) {
  const quantity = addResourceQuantity(file, resource, { ifcClass });
  editResourceQuantity(file, quantity, quantityValue(quantity, value));
}
function setRates(file, resource, rates) {
  resource.BaseCosts = null;
  for (const { value, per, category } of rates) {
    const cost = addCostValue2(file, resource);
    editCostValue2(file, cost, {
      AppliedValue: value,
      Category: category ?? null,
      UnitBasis: per === "unit" ? null : { ValueComponent: 1, UnitComponent: timeUnit(file, per) }
    });
  }
}
function ratesOf(resource) {
  return (resource.BaseCosts ?? []).map((value) => {
    const name = value.UnitBasis?.UnitComponent?.Name;
    const per = name in HOURS ? name : "unit";
    return { value: calculateAppliedValue2(resource, value), per, ...value.Category ? { category: text(value.Category) } : {} };
  });
}
function setWork(file, resource, hours) {
  const usage = resource.Usage ?? addResourceTime(file, resource);
  usage.ScheduleWork = `PT${hours}H`;
}
function assignToTask(file, task, resources) {
  for (const resource of resources) assignProcess(file, task, resource);
}
function workHours(resource) {
  const planned = resource.Usage?.ScheduleWork;
  if (planned) return durationDays(planned) * 8;
  return tasksOf2(resource).reduce((sum, task) => sum + durationDays(task.TaskTime?.ScheduleDuration) * 8, 0);
}
function resourceCost(resource) {
  const quantity = readQuantity(resource.BaseQuantity)?.value ?? 0;
  let cost = 0;
  for (const { value, per } of ratesOf(resource)) cost += per === "unit" ? value * quantity : value * workHours(resource) / HOURS[per];
  return cost + getNestedResources(resource).reduce((sum, child) => sum + resourceCost(child), 0);
}
function resourceRows(file) {
  const rows = [];
  const walk = (resource, parent, depth) => {
    rows.push({
      id: resource.GlobalId,
      ifcClass: resource.isA(),
      name: text(resource.Name),
      identification: text(resource.Identification),
      parent: parent?.GlobalId ?? null,
      depth,
      quantity: readQuantity(resource.BaseQuantity),
      rates: ratesOf(resource),
      hours: resource.Usage?.ScheduleWork ? durationDays(resource.Usage.ScheduleWork) * 8 : null,
      tasks: tasksOf2(resource).map((task) => task.GlobalId),
      objects: (resource.ResourceOf ?? []).flatMap((rel) => rel.RelatedObjects).map((object) => object.GlobalId),
      cost: resourceCost(resource)
    });
    getNestedResources(resource).forEach((child) => walk(child, resource, depth + 1));
  };
  file.byType("IfcConstructionResource").filter((resource) => !(resource.Nests ?? []).some((rel) => rel.RelatingObject.isA("IfcResource"))).sort((a, b) => a.id() - b.id()).forEach((root) => walk(root, null, 0));
  return rows;
}
var HOURS, timeUnit, tasksOf2;
var init_resources = __esm({
  "apps/construction/src/construction/resources.ts"() {
    "use strict";
    init_ifc();
    HOURS = { hour: 1, day: 8 };
    timeUnit = (file, per) => file.byType("IfcConversionBasedUnit").find((unit) => unit.Name === per) ?? addConversionBasedUnit(file, { name: per });
    tasksOf2 = (resource) => (resource.HasAssignments ?? []).filter((rel) => rel.isA("IfcRelAssignsToProcess")).map((rel) => rel.RelatingProcess);
  }
});

// apps/construction/src/shell/panels/plan-rows.ts
import { liveFile as liveFile2 } from "@aeco-dev/bonsaiweb";
function currencyOf(file) {
  const code = String(file.byType("IfcMonetaryUnit")[0]?.Currency ?? "");
  return { GBP: "\xA3", EUR: "\u20AC", USD: "$", GHS: "GH\u20B5" }[code] ?? (code ? `${code} ` : "");
}
function taskCosts(file) {
  const costs2 = /* @__PURE__ */ new Map();
  for (const schedule3 of file.byType("IfcCostSchedule")) {
    for (const row of costRows(schedule3)) {
      if (!row.tasks.length || row.values.length === 0) continue;
      for (const task of row.tasks) costs2.set(task, (costs2.get(task) ?? 0) + row.total / row.tasks.length);
    }
  }
  return costs2;
}
function scheduleOf(file, workSchedule) {
  const rows = taskRows(workSchedule);
  const costs2 = taskCosts(file);
  const byId = /* @__PURE__ */ new Map();
  for (const row of rows) {
    const cost = costs2.get(row.id);
    byId.set(row.id, {
      key: row.id,
      name: row.name || row.identification || "Task",
      code: row.identification,
      start: row.actualStart ?? row.start,
      finish: row.actualFinish ?? row.finish,
      // the planned dates are the baseline once the task has actual dates
      baselineStart: row.actualStart || row.actualFinish ? row.start : null,
      baselineFinish: row.actualStart || row.actualFinish ? row.finish : null,
      duration: row.duration,
      float: row.float,
      critical: row.critical,
      completion: row.completion ?? (row.actualFinish ? 1 : 0),
      milestone: row.milestone,
      amount: cost ? money(cost) : void 0,
      children: []
    });
  }
  const roots = [];
  for (const row of rows) {
    const task = byId.get(row.id);
    const parent = row.parent ? byId.get(row.parent) : void 0;
    if (parent) parent.children.push(task);
    else roots.push(task);
  }
  const links = rows.flatMap((row) => row.predecessors.map((link) => ({ from: link.task, to: row.id, type: link.type })));
  return { tasks: roots, links, rows };
}
function costLinesOf(costSchedule) {
  const rows = costRows(costSchedule);
  const byId = /* @__PURE__ */ new Map();
  for (const row of rows) {
    byId.set(row.id, {
      key: row.id,
      code: row.identification || "\xB7",
      name: row.name,
      amounts: { quantity: row.quantity?.value ?? null, rate: row.rate || null, budget: row.total },
      tags: row.tasks.length ? ["task"] : [],
      children: []
    });
  }
  const lines = [];
  for (const row of rows) {
    const line = byId.get(row.id);
    const parent = row.parent ? byId.get(row.parent) : void 0;
    if (parent) parent.children.push(line);
    else lines.push(line);
  }
  return { lines, total: lines.reduce((sum, line) => sum + (line.amounts.budget ?? 0), 0) };
}
function cashFlowOf(file, costSchedule) {
  const rows = cashFlow(costSchedule).map((row) => ({
    key: row.month,
    label: `${MONTHS[Number(row.month.slice(5, 7)) - 1]} ${row.month.slice(2, 4)}`,
    works: row.planned,
    contingency: 0,
    total: row.planned,
    cumulative: row.cumulative
  }));
  return { currency: currencyOf(file), total: rows.at(-1)?.cumulative ?? 0, rows };
}
function weeksOf(first, last) {
  const start = Date.parse(`${first}T00:00:00Z`);
  const monday = start - (new Date(start).getUTCDay() + 6) % 7 * 864e5;
  const weeks = [];
  for (let ms = monday; ms <= Date.parse(`${last}T00:00:00Z`); ms += 7 * 864e5) weeks.push(new Date(ms).toISOString().slice(0, 10));
  return weeks;
}
function loadsOf(file, tasks, weeks) {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const calendar = tasks[0] ? calendarOf(file.byGuid(tasks[0].id)) : WEEKDAYS;
  const weekOf = (day2) => Math.floor((Date.parse(`${day2}T00:00:00Z`) - Date.parse(`${weeks[0]}T00:00:00Z`)) / (7 * 864e5));
  const sections = /* @__PURE__ */ new Map();
  for (const row of resourceRows(file)) {
    const own = row.tasks.map((id) => byId.get(id)).filter((task) => Boolean(task?.start && task.finish));
    if (!own.length) continue;
    const material = row.ifcClass === "IfcConstructionMaterialResource" || row.ifcClass === "IfcConstructionProductResource";
    const amount = material ? row.quantity?.value ?? 0 : row.hours ?? own.reduce((sum, task) => sum + task.duration * 8, 0);
    const days = own.flatMap((task) => {
      const list = [];
      for (let day2 = task.start; day2 <= task.finish; day2 = addDays(day2, 1)) if (isWorkday(calendar, day2)) list.push(day2);
      return list;
    });
    const load = weeks.map(() => 0);
    for (const day2 of days) {
      const week = weekOf(day2);
      if (week >= 0 && week < load.length) load[week] += amount / days.length;
    }
    const title = SECTION[row.ifcClass] ?? row.ifcClass;
    const section = sections.get(title) ?? sections.set(title, { title, rows: [] }).get(title);
    section.rows.push({
      key: row.id,
      name: row.name,
      meta: `${own.length} task${own.length > 1 ? "s" : ""} \xB7 ${Math.round(amount).toLocaleString("en-GB")} ${material ? row.quantity?.ifcClass.replace("IfcQuantity", "").toLowerCase() ?? "" : "h"} \xB7 ${money(row.cost)}`,
      load,
      unit: material ? "" : "h"
    });
  }
  return [...sections.values()];
}
function planFile(context2) {
  for (const model of context2.models) {
    const file = model.live ? liveFile2(context2, model.id) : null;
    if (file && (file.byType("IfcWorkSchedule").length || file.byType("IfcCostSchedule").length)) return { modelId: model.id, file };
  }
  return null;
}
var MONTHS, money, SECTION, liveRevision;
var init_plan_rows = __esm({
  "apps/construction/src/shell/panels/plan-rows.ts"() {
    "use strict";
    init_calendar();
    init_costing();
    init_planning();
    init_resources();
    MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    money = (value) => Math.round(value).toLocaleString("en-GB");
    SECTION = {
      IfcCrewResource: "Crews \xB7 hours a week",
      IfcLaborResource: "Labour \xB7 hours a week",
      IfcConstructionEquipmentResource: "Equipment \xB7 hours a week",
      IfcSubContractResource: "Subcontracts \xB7 hours a week",
      IfcConstructionMaterialResource: "Materials \xB7 quantity a week",
      IfcConstructionProductResource: "Products \xB7 quantity a week"
    };
    liveRevision = (context2) => context2.models.map((model) => `${model.id}:${model.live}:${model.revision}`).join("|");
  }
});

// apps/construction/src/shell/panels/schedule.ts
var schedule_exports = {};
__export(schedule_exports, {
  default: () => schedule_default
});
import { definePanel, select } from "@aeco-dev/bonsaiweb";
import { dropdown, schedule as schedule2 } from "@aeco-dev/bonsaiweb/gui";
var schedule_default;
var init_schedule = __esm({
  "apps/construction/src/shell/panels/schedule.ts"() {
    "use strict";
    init_plan_rows();
    schedule_default = definePanel({
      id: "construction-schedule",
      spec: { position: "bottom", label: "Schedule", icon: "view_timeline", title: "Schedule" },
      mount({ context: context2, run, watch }) {
        const outputs = /* @__PURE__ */ new Map();
        const sheet = schedule2([], {
          onSelect: (key) => {
            sheet.update(void 0, { selected: key });
            const products = outputs.get(key) ?? [];
            if (products.length) void run(select, products);
          }
        });
        const pick = dropdown({}, void 0, () => draw());
        pick.ariaLabel = "work schedule";
        const head = document.createElement("div");
        head.className = "Row";
        head.append(pick);
        const root = document.createElement("div");
        root.className = "Column";
        root.style.height = "100%";
        root.append(head, sheet);
        const draw = () => {
          const plan = planFile(context2);
          const schedules = plan?.file.byType("IfcWorkSchedule") ?? [];
          const chosen = pick.value;
          pick.replaceChildren(...schedules.map((item) => new Option(String(item.Name ?? "Work schedule"), item.GlobalId)));
          if (schedules.some((item) => item.GlobalId === chosen)) pick.value = chosen;
          head.hidden = schedules.length < 2;
          const workSchedule = schedules.find((item) => item.GlobalId === pick.value) ?? schedules[0];
          if (!plan || !workSchedule) {
            outputs.clear();
            sheet.update([], { title: void 0 });
            return;
          }
          const { tasks, links, rows } = scheduleOf(plan.file, workSchedule);
          outputs.clear();
          for (const row of rows) outputs.set(row.id, row.outputs);
          const status = rows.map((row) => row.actualFinish ?? row.actualStart).filter(Boolean).sort().at(-1) ?? null;
          sheet.update(tasks, { title: String(workSchedule.Name ?? "Work schedule"), links, today: status });
        };
        watch(liveRevision, draw, { immediate: true });
        watch((c) => c.selection, (selection) => {
          const picked = new Set(selection);
          const linked = new Set([...outputs].filter(([, products]) => products.some((id) => picked.has(id))).map(([key]) => key));
          sheet.update(void 0, { linked, selected: linked.size ? [...linked][0] : null });
        });
        return { root };
      }
    });
  }
});

// apps/construction/src/shell/panels/costs.ts
var costs_exports = {};
__export(costs_exports, {
  default: () => costs_default
});
import { definePanel as definePanel2 } from "@aeco-dev/bonsaiweb";
import { cashFlowChart, costs, dropdown as dropdown2 } from "@aeco-dev/bonsaiweb/gui";
var costs_default;
var init_costs = __esm({
  "apps/construction/src/shell/panels/costs.ts"() {
    "use strict";
    init_plan_rows();
    costs_default = definePanel2({
      id: "construction-costs",
      spec: { position: "bottom", label: "Costs", icon: "payments", title: "Costs", autoShow: false },
      mount({ context: context2, watch }) {
        const sheet = costs([], {
          columns: [{ id: "quantity", title: "Quantity" }, { id: "rate", title: "Rate" }, { id: "budget", title: "Budget" }],
          money,
          onSelect: (key) => sheet.update(void 0, { selected: key })
        });
        const chart = cashFlowChart(null, { height: 240, part: "both" });
        const pick = dropdown2({}, void 0, () => draw());
        pick.ariaLabel = "cost schedule";
        const head = document.createElement("div");
        head.className = "Row";
        head.append(pick);
        const body = document.createElement("div");
        body.style.cssText = "display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 8px; flex: 1; min-height: 0;";
        body.append(sheet, chart);
        const root = document.createElement("div");
        root.className = "Column";
        root.style.height = "100%";
        root.append(head, body);
        const draw = () => {
          const plan = planFile(context2);
          const schedules = plan?.file.byType("IfcCostSchedule") ?? [];
          const chosen = pick.value;
          pick.replaceChildren(...schedules.map((item) => new Option(String(item.Name ?? "Cost schedule"), item.GlobalId)));
          if (schedules.some((item) => item.GlobalId === chosen)) pick.value = chosen;
          head.hidden = schedules.length < 2;
          const costSchedule = schedules.find((item) => item.GlobalId === pick.value) ?? schedules[0];
          if (!plan || !costSchedule) {
            sheet.update([], { total: void 0 });
            chart.update(null);
            return;
          }
          const { lines, total } = costLinesOf(costSchedule);
          sheet.update(lines, { total: { name: "Total", amounts: { budget: total } } });
          chart.update(cashFlowOf(plan.file, costSchedule));
        };
        watch(liveRevision, draw, { immediate: true });
        return { root };
      }
    });
  }
});

// apps/construction/src/shell/panels/resources.ts
var resources_exports = {};
__export(resources_exports, {
  default: () => resources_default
});
import { definePanel as definePanel3 } from "@aeco-dev/bonsaiweb";
import { loads } from "@aeco-dev/bonsaiweb/gui";
var resources_default;
var init_resources2 = __esm({
  "apps/construction/src/shell/panels/resources.ts"() {
    "use strict";
    init_planning();
    init_plan_rows();
    resources_default = definePanel3({
      id: "construction-resources",
      spec: { position: "bottom", label: "Resources", icon: "engineering", title: "Resources", autoShow: false },
      mount({ context: context2, watch }) {
        const sheet = loads([], { weeks: [], onSelect: (key) => sheet.update(void 0, { selected: key }) });
        const draw = () => {
          const plan = planFile(context2);
          const tasks = plan ? plan.file.byType("IfcWorkSchedule").flatMap(taskRows) : [];
          const dated = tasks.filter((task) => task.start && task.finish);
          if (!plan || !dated.length) {
            sheet.update([], { weeks: [] });
            return;
          }
          const weeks = weeksOf(dated.map((task) => task.start).sort()[0], dated.map((task) => task.finish).sort().at(-1));
          sheet.update(loadsOf(plan.file, tasks, weeks), { weeks });
        };
        watch(liveRevision, draw, { immediate: true });
        return { root: sheet };
      }
    });
  }
});

// apps/construction/src/main.ts
import { defaultRibbon as defaultRibbon2, runOperation, subscribe } from "@aeco-dev/bonsaiweb";

// apps/shared/src/boot.ts
import * as lib from "@aeco-dev/bonsaiweb";
import { attachUndo, autosave, createContext, createEngine, createShell, defaultRibbon, fileSystemStorage, loadModel, markSaved, measureReadout, on, opfsStorage, opfsViewCache, panelVisible, recoveryCopies, requestPanel, showContext, togglePanel } from "@aeco-dev/bonsaiweb";

// apps/shared/src/remote.ts
var DROPBOX_PAGE = /* @__PURE__ */ new Set(["www.dropbox.com", "dropbox.com", "dl.dropboxusercontent.com"]);
function contentUrl(input, base) {
  const url = new URL(input, base);
  const host = url.hostname.toLowerCase();
  if (!DROPBOX_PAGE.has(host)) return url.href;
  if (url.pathname.includes("/scl/fo/")) {
    throw new Error("A Dropbox folder link is not a file. Share the zip file.");
  }
  url.hostname = "dl.dropboxusercontent.com";
  url.protocol = "https:";
  url.searchParams.set("dl", "1");
  return url.href;
}
function sharedSrc(search = "") {
  const value = new URLSearchParams(search).get("src");
  return value?.trim() ?? "";
}
function fileNameFromUrl(href) {
  try {
    const name = decodeURIComponent(new URL(href).pathname.split("/").pop() || "");
    return name || "model";
  } catch {
    return "model";
  }
}
function isHtmlBody(bytes) {
  const head = new TextDecoder().decode(bytes.subarray(0, 64)).trimStart().toLowerCase();
  return head.startsWith("<!doctype") || head.startsWith("<html") || head.startsWith("<head");
}
function isZipBody(bytes) {
  return bytes.length >= 2 && bytes[0] === 80 && bytes[1] === 75;
}
async function fetchSharedFile(raw, base) {
  const href = contentUrl(raw, base);
  const response = await fetch(href, { credentials: "omit", redirect: "follow" });
  if (!response.ok) throw new Error(`Could not download the link: ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  const name = fileNameFromUrl(href);
  if (isHtmlBody(bytes)) throw new Error("The link returned a web page, not the file.");
  if (name.toLowerCase().endsWith(".zip") && !isZipBody(bytes)) {
    throw new Error("The link did not return a zip.");
  }
  return new File([bytes], name);
}

// apps/shared/src/sessions.ts
import { button, dialog, el, iconButton } from "@aeco-dev/bonsaiweb/gui";
var sizeText = (bytes) => bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1e3))} kB` : `${(bytes / 1e6).toFixed(1)} MB`;
function chooseSession(copies) {
  return new Promise((resolve) => {
    let chosen = null;
    const list = el("div", { class: "SessionList", attrs: { "aria-label": "unsaved sessions" } });
    const box = dialog(
      { title: "Unsaved work", icon: "history", width: "30rem" },
      el("p", {}, "Earlier visits did not save this work. Open a session, or start a new one."),
      list,
      el("div", { class: "SessionList-actions" }, button("New session", () => box.close(), "add"))
    );
    const row = (copy) => {
      const models = copy.models.length ? copy.models.join(", ") : "no model";
      const item = el(
        "div",
        { class: "SessionList-item" },
        el(
          "div",
          { class: "SessionList-text" },
          el("strong", {}, copy.savedAt.toLocaleString()),
          el("span", {}, `${models} \xB7 ${sizeText(copy.size)}`)
        ),
        button("Open", () => {
          chosen = copy;
          box.close();
        }, "folder_open"),
        iconButton("delete", "Delete this unsaved work", async () => {
          await copy.storage.clear();
          item.remove();
          if (!list.children.length) box.close();
        })
      );
      return item;
    };
    list.append(...copies.map(row));
    box.addEventListener("close", () => {
      box.remove();
      resolve(chosen);
    });
    document.body.append(box);
    box.showModal();
  });
}

// apps/shared/src/boot.ts
var SAMPLE_IFC_URL = new URL("../../files/ifc/office_frame.ifc", import.meta.url).href;
var sampleGroup = {
  id: "RG_Sample",
  type: "RibbonGroup",
  name: "Sample",
  workMode: "Federation",
  children: [{ id: "RB_LoadSample", type: "Button", name: "Load sample", icon: "draft", operation: loadModel, args: [SAMPLE_IFC_URL] }]
};
async function bootApp(container, { title, ribbon = defaultRibbon, plugins = [], keepLive = false, startSample }) {
  const shell = await createShell(container, { title, ribbon, keepLive, logo: new URL("../../files/images/BonsaiWeb.svg", import.meta.url).href });
  const engine = await createEngine(shell.canvas, { viewCache: opfsViewCache() });
  const context2 = createContext(engine);
  attachUndo(context2);
  await showContext(shell, context2, { plugins, storage: fileSystemStorage() });
  window.bonsai = {
    shell,
    engine,
    context: context2,
    // the package, for the console: bonsai.lib.fitAll( bonsai.context )
    lib,
    measureReadout: () => measureReadout(context2),
    togglePanel: (id, show) => togglePanel(shell, id, show),
    panelVisible: (id) => panelVisible(shell, id),
    requestPanel: (id, data) => requestPanel(shell, id, data),
    ready: true
  };
  await recover(context2, startSample);
  return { shell, engine, context: context2 };
}
async function recover(context2, startSample) {
  let backup = opfsStorage(`autosave-${Date.now()}`);
  const src = sharedSrc(location.search);
  if (src) {
    try {
      await loadModel(context2, await fetchSharedFile(src, document.baseURI));
    } catch (error) {
      console.error(`[bonsai] shared link: ${error.message}`);
    }
  } else if (backup.supported) {
    const copies = await recoveryCopies();
    const chosen = copies.length ? await chooseSession(copies) : null;
    const saved = chosen && await chosen.storage.read();
    if (chosen && saved) {
      await loadModel(context2, saved);
      backup = chosen.storage;
    }
  }
  const start = !context2.models.length && startSample ? context2.engine?.viewer?.sampleFile(startSample) : null;
  if (start) {
    await loadModel(context2, start);
    markSaved(context2);
  }
  if (!backup.supported) return;
  const session = backup;
  autosave(context2, session);
  on(context2, "contextSaved", () => void session.clear());
}

// apps/construction/src/plugin.ts
import { definePlugin } from "@aeco-dev/bonsaiweb";

// apps/construction/src/sample.ts
import { bonsaiError, defineOperation, liveFile } from "@aeco-dev/bonsaiweb";

// apps/construction/src/construction/index.ts
init_calendar();
init_costing();
init_planning();
init_resources();

// apps/construction/src/sample.ts
var addSamplePlan = defineOperation({
  id: "addSamplePlan",
  label: "Sample plan",
  undoable: true,
  available: (context2) => context2.models.some((model) => model.live) ? true : "Load a model first",
  run: (context2) => {
    const model = context2.models.find((item) => item.live);
    const file = model ? liveFile(context2, model.id) : null;
    if (!file) throw bonsaiError("NOT_FOUND", "Load a model first");
    samplePlan(file);
  }
});
var FRAME = ["IfcColumn", "IfcBeam", "IfcMember", "IfcWall"];
var SLABS = ["IfcSlab", "IfcFooting"];
var isOf = (item, classes) => classes.some((name) => item.isA(name));
function storeysOf(file, products) {
  const storeyOf = /* @__PURE__ */ new Map();
  for (const rel of file.byType("IfcRelContainedInSpatialStructure")) {
    if (rel.RelatingStructure?.isA("IfcBuildingStorey")) for (const item of rel.RelatedElements ?? []) storeyOf.set(item.id(), rel.RelatingStructure);
  }
  const groups = /* @__PURE__ */ new Map();
  for (const item of products) {
    const storey = storeyOf.get(item.id()) ?? null;
    groups.set(storey, [...groups.get(storey) ?? [], item]);
  }
  return [...groups].sort(([a], [b]) => (a ? Number(a.Elevation ?? 0) : Infinity) - (b ? Number(b.Elevation ?? 0) : Infinity)).map(([storey, items]) => ({ name: storey?.Name ?? "Building", products: items }));
}
function samplePlan(file) {
  const products = file.byType("IfcElement").filter((item) => !item.isA("IfcOpeningElement"));
  const frameAll = products.filter((item) => isOf(item, FRAME));
  const slabsAll = products.filter((item) => isOf(item, SLABS));
  const rest = products.filter((item) => !frameAll.includes(item) && !slabsAll.includes(item));
  const erectors = addResource(file, { ifcClass: "IfcCrewResource", name: "Steel erectors" });
  const fixers = addResource(file, { name: "Erectors", parent: erectors });
  setRates(file, fixers, [{ value: 42, per: "hour", category: "Labour" }]);
  const crane = addResource(file, { ifcClass: "IfcConstructionEquipmentResource", name: "Mobile crane", parent: erectors });
  setRates(file, crane, [{ value: 950, per: "day", category: "Plant" }]);
  const gang = addResource(file, { ifcClass: "IfcCrewResource", name: "Concrete gang" });
  const operatives = addResource(file, { name: "Operatives", parent: gang });
  setRates(file, operatives, [{ value: 38, per: "hour", category: "Labour" }]);
  const concrete = addResource(file, { ifcClass: "IfcConstructionMaterialResource", name: "C30/37 concrete", parent: gang });
  setResourceQuantity(file, concrete, { ifcClass: "IfcQuantityVolume", value: 50 * Math.max(1, slabsAll.length) });
  setRates(file, concrete, [{ value: 115, per: "unit", category: "Material" }]);
  const pump = addResource(file, { ifcClass: "IfcConstructionEquipmentResource", name: "Concrete pump", parent: gang });
  setRates(file, pump, [{ value: 130, per: "day", category: "Plant" }]);
  const fitters = addResource(file, { name: "Fitters" });
  setRates(file, fitters, [{ value: 32, per: "hour", category: "Labour" }]);
  const plan = addWorkSchedule(file, { name: "Construction", start: "2027-03-01" });
  const budget = addCostSchedule(file, { name: "Budget", status: "DRAFT" });
  const calendar = addWorkCalendar(file, { weekdays: [1, 2, 3, 4, 5], holidays: ["2027-04-05"] });
  const roots = [];
  const firsts = [];
  let previous = null;
  for (const [i, storey] of storeysOf(file, [...frameAll, ...slabsAll]).entries()) {
    const code = String(i + 1);
    const frame = storey.products.filter((item) => isOf(item, FRAME));
    const slabs = storey.products.filter((item) => isOf(item, SLABS));
    const level = addTask(file, { schedule: plan, name: storey.name, identification: code });
    const cost = addCostItem(file, { schedule: budget, name: storey.name, identification: code });
    roots.push(level);
    if (frame.length) {
      const erect = addTask(file, { parent: level, name: "Erect the frame", duration: Math.max(2, Math.ceil(frame.length / 12)) });
      assignOutputs(file, erect, frame);
      assignToTask(file, erect, [fixers, crane]);
      if (previous) linkTasks(file, previous, erect, { lag: 2 });
      previous = erect;
      firsts.push(erect);
      const steel = addCostItem(file, { parent: cost, name: "Structural steel", identification: `${code}.1` });
      addQuantity(file, steel, { ifcClass: "IfcQuantityCount", value: frame.length });
      addValues(file, steel, [{ value: 1100, category: "Material" }, { value: 350, category: "Labour" }]);
      assignCostItem(file, steel, [erect]);
    }
    if (slabs.length) {
      const pour = addTask(file, { parent: level, name: "Pour the slab", duration: 2 * slabs.length });
      const cure = addTask(file, { parent: level, name: "Cure the slab", duration: 5 });
      assignOutputs(file, pour, slabs);
      assignToTask(file, pour, [operatives, concrete, pump]);
      if (previous) linkTasks(file, previous, pour);
      linkTasks(file, pour, cure);
      previous = cure;
      firsts.push(pour);
      const slab = addCostItem(file, { parent: cost, name: "Slab concrete", identification: `${code}.2` });
      addQuantity(file, slab, { ifcClass: "IfcQuantityVolume", value: 50 * slabs.length });
      addValues(file, slab, [{ value: 115, category: "Material" }, { value: 45, category: "Labour" }]);
      assignCostItem(file, slab, [pour]);
    }
  }
  setWork(file, fixers, 4 * 8 * Math.max(2, Math.ceil(frameAll.length / 12)));
  setWork(file, operatives, 5 * 8 * 2 * Math.max(1, slabsAll.length));
  const fit = addTask(file, { schedule: plan, name: "Fit out", identification: String(roots.length + 1), duration: 20 });
  const handover = addTask(file, { schedule: plan, name: "Handover", identification: String(roots.length + 2), milestone: true });
  if (previous) linkTasks(file, previous, fit);
  linkTasks(file, fit, handover);
  assignOutputs(file, fit, rest);
  assignToTask(file, fit, [fitters]);
  assignCalendar(file, calendar, [...roots, fit, handover]);
  const fitCost = addCostItem(file, { schedule: budget, name: "Fit out", identification: String(roots.length + 1) });
  addQuantity(file, fitCost, { ifcClass: "IfcQuantityCount", value: Math.max(1, rest.length) });
  addValues(file, fitCost, [{ value: 450, category: "Products" }]);
  assignCostItem(file, fitCost, [fit]);
  const status = "2027-03-17";
  if (firsts[0]) recordProgress(file, firsts[0], { actualStart: "2027-03-01", actualFinish: "2027-03-05", statusDate: status });
  if (firsts[1]) recordProgress(file, firsts[1], { actualStart: "2027-03-08", completion: 0.6, statusDate: status });
  cascade(file, plan);
}

// apps/construction/src/plugin.ts
var construction = definePlugin({
  id: "construction",
  name: "Construction",
  panels: [
    () => Promise.resolve().then(() => (init_schedule(), schedule_exports)),
    () => Promise.resolve().then(() => (init_costs(), costs_exports)),
    () => Promise.resolve().then(() => (init_resources2(), resources_exports))
  ],
  ribbon: {
    tab: "Construction",
    tabName: "Construction",
    groups: [
      { name: "Plan", buttons: [{ operation: addSamplePlan, icon: "event_note", label: "Sample plan" }] },
      { name: "Panels", buttons: [
        { panel: "construction-schedule", icon: "view_timeline", label: "Schedule" },
        { panel: "construction-costs", icon: "payments", label: "Costs" },
        { panel: "construction-resources", icon: "engineering", label: "Resources" }
      ] }
    ]
  }
});

// apps/construction/src/main.ts
var { context } = await bootApp(document.body, {
  title: "Bonsai Web Construction",
  keepLive: true,
  plugins: [construction],
  ribbon: { ...defaultRibbon2, buttons: [...defaultRibbon2.buttons, sampleGroup] }
});
var isLive = () => context.models.some((model) => model.live);
if (new URLSearchParams(location.search).has("plan")) {
  if (isLive()) void runOperation(context, addSamplePlan);
  else {
    const stop = subscribe(context, isLive, (live) => {
      if (!live) return;
      stop();
      void runOperation(context, addSamplePlan);
    });
  }
}
