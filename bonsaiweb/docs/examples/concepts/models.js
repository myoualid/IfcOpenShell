import {
  addGroup,
  clearContext,
  createContext,
  createEngine,
  describeContext,
  exportModel,
  listModels,
  loadModel,
  newModel,
  removeGroup,
  removeModel,
  renameModel,
  setGeoreference,
  setGroupHidden,
  setModelGroup,
  setModelHidden,
  setModelTransform,
  setUnits
} from "@aeco-dev/bonsaiweb";
const context = createContext(await createEngine(document.getElementById("viewer"), { assets: "/bonsai/" }));
const { modelIds } = await loadModel(context, "/model.ifc");
const modelId = modelIds[0];
const empty = await newModel(context);
renameModel(context, modelId, "Architecture");
await setModelTransform(context, modelId, { a: [0, 0, 0], b: [10, 0, 0] });
await setModelHidden(context, empty.modelId);
const group = addGroup(context, "Building A");
setModelGroup(context, modelId, group);
await setGroupHidden(context, group, true);
await setUnits(context, { name: "METRE", prefix: "MILLI" });
await setGeoreference(context, { xyz: [1e3, 2e3, 0], rzDeg: 30 });
console.log(listModels(context));
console.log(await describeContext(context));
const ifc = await exportModel(context, modelId, "ifc");
console.log(ifc.name, ifc.size);
removeGroup(context, group);
await removeModel(context, empty.modelId);
clearContext(context);
import { check } from "../check.js";
check(ifc.size > 0 && ifc.name.endsWith(".ifc"), "the export gives an .ifc file");
check(context.models.length === 0, "clearContext removes all models");
