import { CLASH_COLOR_A, CLASH_COLOR_B, CLASH_STATUSES, addClashRule, attachUndo, clash, clashData, clashKey, clashPointInViewer, createContext, createEngine, editClash, editClashes, editClashRule, findClash, loadModel, mergeRun, removeClashRule, runClash, saveClashViewpoint, setClashStatus, showClash, smartGroups, toIfcClashJson, toIfcClashSets, undo, undoHistory } from "@aeco-dev/bonsaiweb";
const engine = await createEngine(document.getElementById("viewer"), { assets: "/bonsai/" });
const context = createContext(engine);
attachUndo(context);
await loadModel(context, "/model.ifc");
const id = addClashRule(context, { name: "Walls", mode: "collision", a: { models: [], classes: "IfcWall" }, b: null });
editClashRule(context, id, { allowTouching: false });
console.log(await runClash(context, id));
const clashes = clashData(context).runs[id].clashes;
const keys = clashes.map(clashKey);
console.log(smartGroups(clashes), CLASH_STATUSES);
if (keys[0]) {
  await showClash(context, id, keys[0]);
  console.log(CLASH_COLOR_A, CLASH_COLOR_B, clashPointInViewer(context, clashes[0].p1));
  setClashStatus(context, id, keys[0], "active");
  editClash(context, id, keys[0], { assignee: "Structure", comment: "Cut the wall back" });
  saveClashViewpoint(context, id, [keys[0]]);
  console.log(findClash(context, id, keys[0])?.status);
}
editClashes(context, id, keys, { status: "reviewed" });
console.log(undoHistory(context).undos);
undo(context);
console.log(mergeRun([], clashes, (/* @__PURE__ */ new Date()).toISOString()).map((item) => item.status));
console.log(toIfcClashSets(context).length, toIfcClashJson(context).length);
console.log(context.plugins[clash.id]);
removeClashRule(context, id);
import { check } from "../check.js";
check(clashData(context).rules.length === 0, "the clash set is gone");
check(mergeRun([], clashes, "2026-12-12T00:00:00Z").every((item) => item.status === "resolved"), "a clash that a run does not find is resolved");
