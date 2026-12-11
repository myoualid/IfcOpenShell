import {
  assemblyTree,
  attributesOf,
  blankIfc,
  className,
  closeLiveFile,
  createContext,
  createEngine,
  describeElement,
  displayName,
  findEntity,
  georefOf,
  isSpatial,
  liveFile,
  loadModel,
  openLiveFile,
  projectLengthToMeters,
  psetsOf,
  psetValues,
  spatialElements,
  spatialTree,
  storeyOf,
  summarizeElement,
  summarizeFile
} from "@aeco-dev/bonsaiweb";
const context = createContext(await createEngine(document.getElementById("viewer"), { assets: "/bonsai/" }));
const { modelIds } = await loadModel(context, "/model.ifc");
const modelId = modelIds[0];
await openLiveFile(context, modelId);
const file = liveFile(context, modelId);
const wall = file.byType("IfcWall")[0];
const guid = wall.get("GlobalId");
console.log(findEntity(context, guid));
console.log(await displayName(wall), await className(wall));
console.log(await summarizeElement(wall));
console.log(await describeElement(wall));
console.log(await attributesOf(wall));
console.log(await psetsOf(wall));
console.log(await psetValues(wall));
console.log(await spatialTree(file));
const storey = await storeyOf(wall);
const contents = await spatialElements(file, storey.id());
console.log(await isSpatial(storey), contents);
console.log(await assemblyTree(file));
console.log(await summarizeFile(file));
console.log(await georefOf(file));
console.log(await summarizeFile(await blankIfc("New project")));
const meters = await projectLengthToMeters(file);
closeLiveFile(context, modelId);
import { check } from "../check.js";
check(contents.some((node) => node.guid === guid), "the storey contains the wall");
check(meters > 0, "the file has a length unit");
check(!context.models[0].live, "closeLiveFile closes the file");
