import {
  clearStyle,
  createContext,
  createEngine,
  hideAll,
  isolate,
  listObjects,
  loadModel,
  reveal,
  select,
  selectAll,
  selectByClass,
  setActive,
  setColor,
  setHidden,
  showAll
} from "@aeco-dev/bonsaiweb";
const context = createContext(await createEngine(document.getElementById("viewer"), { assets: "/bonsai/" }));
await loadModel(context, "/model.ifc");
const objects = await listObjects(context);
const walls = objects.filter((row) => row.type === "IfcWall").map((row) => row.guid);
select(context, walls);
select(context, walls[0], "remove");
await selectAll(context);
const doors = await selectByClass(context, "IfcDoor");
console.log(doors.matched, "doors");
await setActive(context, { guid: walls[0] });
await reveal(context, walls[1]);
await setColor(context, "#40a0d0", walls);
await setHidden(context, walls);
await isolate(context, walls);
await hideAll(context);
await showAll(context);
await clearStyle(context);
console.log((await listObjects(context, { hidden: true })).length, "elements are hidden");
import { check } from "../check.js";
check(walls.length === 2 && doors.matched === 2, "the model has two walls and two doors");
check(context.selection.length === 1 && context.selection[0] === walls[1], "reveal selects the wall");
check((await listObjects(context, { hidden: true })).length === 0, "showAll shows all elements");
