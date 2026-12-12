// apps/construction/src/construction/calendar.ts
import { addWorkCalendar as apiAddWorkCalendar, addWorkTime, assignRecurrencePattern, editRecurrencePattern, editWorkCalendar } from "@aeco-dev/ifcopenshell/api/sequence";
import { assignControl } from "@aeco-dev/ifcopenshell/api/control";
import { deriveCalendar } from "@aeco-dev/ifcopenshell/util/sequence";

// apps/construction/src/construction/ifc.ts
var text = (value) => value == null ? "" : String(value);
var VALUE = 3;
function readQuantity(quantity) {
  if (!quantity?.isA("IfcPhysicalSimpleQuantity")) return null;
  return { ifcClass: quantity.isA(), value: Number(quantity.get(VALUE) ?? 0) };
}
var quantityValue = (quantity, value) => ({ [quantity.attributeName(VALUE)]: value });
function durationDays(value) {
  const match = /^P(?:([\d.]+)W)?(?:([\d.]+)D)?(?:T(?:([\d.]+)H)?(?:([\d.]+)M)?)?$/.exec(text(value));
  if (!match) return 0;
  const [, weeks = 0, days = 0, hours = 0, minutes = 0] = match.map((part) => Number(part ?? 0));
  return weeks * 5 + days + hours / 8 + minutes / 480;
}
var dayDuration = (days) => `P${days}D`;

// apps/construction/src/construction/calendar.ts
var WEEKDAYS = { weekdays: [1, 2, 3, 4, 5], holidays: [] };
var MS = 864e5;
var dayNumber = (day2) => Math.round(Date.parse(`${day2.slice(0, 10)}T00:00:00Z`) / MS);
var dayOf = (number) => new Date(number * MS).toISOString().slice(0, 10);
var addDays = (day2, count) => dayOf(dayNumber(day2) + count);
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
var dateNames = (time) => time.attributes().includes("Start") ? ["Start", "Finish"] : ["StartDate", "FinishDate"];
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
var assignCalendar = (file, workCalendar, tasks) => assignControl(file, workCalendar, tasks);
function calendarOf(task) {
  const found = deriveCalendar(task);
  return found ? readCalendar(found) : WEEKDAYS;
}

// apps/construction/src/construction/costing.ts
import { assignControl as assignControl2 } from "@aeco-dev/ifcopenshell/api/control";
import { addCostItem as apiAddCostItem, addCostItemQuantity, addCostValue, assignCostItemQuantity, editCostItem, editCostItemQuantity, editCostValue, editCostValueFormula } from "@aeco-dev/ifcopenshell/api/cost";
import { createEntity as createEntity2 } from "@aeco-dev/ifcopenshell/api/root";
import { calculateAppliedValue, getCostItemAssignments, getCostItemsForProduct, getNestedCostItems, getRootCostItems, getScheduleCostItems, getTotalQuantity, serialiseCostValue } from "@aeco-dev/ifcopenshell/util/cost";

// apps/construction/src/construction/planning.ts
import { createEntity } from "@aeco-dev/ifcopenshell/api/root";
import { addTask as apiAddTask, addTaskTime, assignProduct, editTask } from "@aeco-dev/ifcopenshell/api/sequence";
import { getNestedTasks, getParentTask, getRootTasks, getTaskOutputs, getTasksForProduct, getWorkScheduleTasks } from "@aeco-dev/ifcopenshell/util/sequence";
var day = (value) => text(value).slice(0, 10) || null;
var dateTime = (value, time) => `${value}T${time}`;
var taskTime = (file, task) => task.TaskTime ?? addTaskTime(file, task);
function addWorkSchedule(file, { name, start, predefinedType = "PLANNED" }) {
  const schedule2 = createEntity(file, { ifcClass: "IfcWorkSchedule", name, predefinedType });
  schedule2.CreationDate = (/* @__PURE__ */ new Date()).toISOString().slice(0, 19);
  schedule2.StartTime = dateTime(start, "08:00:00");
  return schedule2;
}
function addTask(file, { schedule: schedule2, parent, name, identification, duration = 0, milestone = false }) {
  if (!schedule2 && !parent) throw new Error("A task needs a schedule or a parent task");
  const task = apiAddTask(file, { workSchedule: parent ? null : schedule2, parentTask: parent ?? null, name, identification, predefinedType: "CONSTRUCTION" });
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
var rootTasks = (schedule2) => getRootTasks(schedule2);
var tasksOf = (schedule2) => getWorkScheduleTasks(schedule2);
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
var taskRows = (schedule2) => tasksOf(schedule2).map(taskRow);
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
function taskState(row, on) {
  if (row.actualStart || row.actualFinish) {
    if (row.actualFinish && row.actualFinish <= on) return "DONE";
    return row.actualStart && row.actualStart <= on ? "IN_PROGRESS" : "NOT_STARTED";
  }
  if (row.finish && row.finish < on) return "DONE";
  return row.start && row.start <= on ? "IN_PROGRESS" : "NOT_STARTED";
}
function productStates(workSchedule, on) {
  const states = {};
  for (const row of taskRows(workSchedule)) for (const id of row.outputs) (states[id] ??= []).push(taskState(row, on));
  return Object.fromEntries(Object.entries(states).map(([id, list]) => [id, list.every((state) => state === "DONE") ? "DONE" : list.every((state) => state === "NOT_STARTED") ? "NOT_STARTED" : "IN_PROGRESS"]));
}
var productTasks = (product) => getTasksForProduct(product)[1].map(taskRow);
function plannedShare(row, on, calendar = WEEKDAYS) {
  if (!row.start || !row.finish || on < row.start) return 0;
  if (on >= row.finish) return 1;
  return workdaysBetween(calendar, row.start, on) / Math.max(1, workdaysBetween(calendar, row.start, row.finish));
}

// apps/construction/src/construction/costing.ts
function addCostSchedule(file, { name, predefinedType = "BUDGET", status }) {
  const schedule2 = createEntity2(file, { ifcClass: "IfcCostSchedule", name, predefinedType });
  schedule2.UpdateDate = (/* @__PURE__ */ new Date()).toISOString().slice(0, 19);
  if (status) schedule2.Status = status;
  return schedule2;
}
function addCostItem(file, { schedule: schedule2, parent, name, identification }) {
  if (!schedule2 && !parent) throw new Error("A cost item needs a schedule or a parent item");
  const item = apiAddCostItem(file, parent ? { costItem: parent } : { costSchedule: schedule2 });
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
function addFormula(file, item, formula) {
  editCostValueFormula(file, addCostValue(file, item), formula);
}
var assignCostItem = (file, item, objects) => assignControl2(file, item, objects);
function takeOff(file, item, products, name) {
  assignCostItemQuantity(file, item, products, { propName: name });
  return itemQuantity(item);
}
var rootItems = (schedule2) => getRootCostItems(schedule2);
var costItemsOf = (schedule2) => getScheduleCostItems(schedule2);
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
var costRows = (schedule2) => costItemsOf(schedule2).map(costRow);
var scheduleTotal = (schedule2) => rootItems(schedule2).reduce((sum, item) => sum + itemTotal(item), 0);
var productCosts = (product) => getCostItemsForProduct(product).map(costRow);
var formulaOf = (value) => serialiseCostValue(value);
var budgetLines = (schedule2) => costItemsOf(schedule2).map((item) => ({ total: itemTotal(item), tasks: getCostItemAssignments(item, { filterByType: "PROCESS" }).map(taskRow) })).filter((line) => line.tasks.length);
function cashFlow(schedule2, calendar = WEEKDAYS) {
  const months = /* @__PURE__ */ new Map();
  const add = (day2, value) => months.set(day2.slice(0, 7), (months.get(day2.slice(0, 7)) ?? 0) + value);
  for (const { total, tasks } of budgetLines(schedule2)) {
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
function earnedValue(schedule2, on, calendar = WEEKDAYS) {
  let planned = 0;
  let earned = 0;
  let budget = 0;
  for (const { total, tasks } of budgetLines(schedule2)) {
    budget += total;
    const share = total / tasks.length;
    for (const task of tasks) {
      planned += share * plannedShare(task, on, calendar);
      earned += share * (task.actualFinish && task.actualFinish <= on ? 1 : task.completion ?? 0);
    }
  }
  return { planned, earned, spi: planned ? earned / planned : 1, budget };
}

// apps/construction/src/construction/resources.ts
import { addCostValue as addCostValue2, editCostValue as editCostValue2 } from "@aeco-dev/ifcopenshell/api/cost";
import { addResource as apiAddResource, addResourceQuantity, addResourceTime, assignResource, editResource, editResourceQuantity } from "@aeco-dev/ifcopenshell/api/resource";
import { assignProcess } from "@aeco-dev/ifcopenshell/api/sequence";
import { addConversionBasedUnit } from "@aeco-dev/ifcopenshell/api/unit";
import { calculateAppliedValue as calculateAppliedValue2 } from "@aeco-dev/ifcopenshell/util/cost";
import { getNestedResources } from "@aeco-dev/ifcopenshell/util/resource";
import { getTaskResources } from "@aeco-dev/ifcopenshell/util/sequence";
var HOURS = { hour: 1, day: 8 };
function addResource(file, { ifcClass = "IfcLaborResource", name, identification, parent }) {
  const resource = apiAddResource(file, { ifcClass, name, parentResource: parent ?? null });
  if (identification) editResource(file, resource, { Identification: identification });
  return resource;
}
function setResourceQuantity(file, resource, { ifcClass, value }) {
  const quantity = addResourceQuantity(file, resource, { ifcClass });
  editResourceQuantity(file, quantity, quantityValue(quantity, value));
}
var timeUnit = (file, per) => file.byType("IfcConversionBasedUnit").find((unit) => unit.Name === per) ?? addConversionBasedUnit(file, { name: per });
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
function assignObjects(file, resource, objects) {
  for (const object of objects) assignResource(file, resource, object);
}
var taskResources = (task) => [...getTaskResources(task)];
var tasksOf2 = (resource) => (resource.HasAssignments ?? []).filter((rel) => rel.isA("IfcRelAssignsToProcess")).map((rel) => rel.RelatingProcess);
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
export {
  WEEKDAYS,
  addCostItem,
  addCostSchedule,
  addDays,
  addFormula,
  addQuantity,
  addResource,
  addTask,
  addValues,
  addWorkCalendar,
  addWorkSchedule,
  assignCalendar,
  assignCostItem,
  assignObjects,
  assignOutputs,
  assignToTask,
  calendarOf,
  cascade,
  cashFlow,
  costItemsOf,
  costRow,
  costRows,
  dayNumber,
  dayOf,
  earnedValue,
  formulaOf,
  isWorkday,
  itemQuantity,
  itemTotal,
  linkTasks,
  nextWorkday,
  plannedShare,
  productCosts,
  productStates,
  productTasks,
  ratesOf,
  readCalendar,
  recordProgress,
  resourceCost,
  resourceRows,
  rootItems,
  rootTasks,
  schedule,
  scheduleTotal,
  setDuration,
  setRates,
  setResourceQuantity,
  setWork,
  takeOff,
  taskResources,
  taskRow,
  taskRows,
  taskState,
  tasksOf,
  workHours,
  workdayIndex,
  workdaysBetween
};
