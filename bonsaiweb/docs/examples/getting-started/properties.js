import { createContext, createEngine, findEntity, loadModel, openLiveFile, psetValues, subscribe } from "@aeco-dev/bonsaiweb";
const engine = await createEngine(document.getElementById("viewer"), { assets: "/bonsai/" });
const context = createContext(engine);
const { modelIds } = await loadModel(context, "/model.ifc");
await openLiveFile(context, modelIds[0]);
subscribe(context, (data) => data.active, async (active) => {
  const found = active ? findEntity(context, active.guid) : null;
  if (found) console.log(found.entity.get("Name"), await psetValues(found.entity));
});
import { liveFile, setActive } from "@aeco-dev/bonsaiweb";
import { check } from "../check.js";
const wall = liveFile(context, modelIds[0]).byType("IfcWall")[0];
await setActive(context, { guid: wall.get("GlobalId") });
check(findEntity(context, context.active.guid)?.entity.id() === wall.id(), "the active element is the wall");
