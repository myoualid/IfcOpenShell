import { attachUndo, authorStep, createContext, createEngine, loadAuthoring, newModel, runOperation, undo } from "@aeco-dev/bonsaiweb";
const engine = await createEngine(document.getElementById("viewer"), { assets: "/bonsai/" });
const context = createContext(engine);
attachUndo(context);
const { modelId } = await runOperation(context, newModel);
const wallType = await authorStep(context, modelId, "Add a wall type", (author2, ifc2) => author2.addType(ifc2, { ifcClass: "IfcWallType", name: "Cavity wall", layers: [
  { name: "Outer leaf", material: "Brick", thickness: 0.1 },
  { name: "Insulation", material: "Insulation", thickness: 0.1 },
  { name: "Inner leaf", material: "Block", thickness: 0.1 }
] }));
const doorType = await authorStep(context, modelId, "Add a door type", (author2, ifc2) => author2.addType(ifc2, { ifcClass: "IfcDoorType", name: "Door 900", opening: { width: 0.9, height: 2.1 } }));
const first = await authorStep(context, modelId, "Add a wall", (author2, ifc2) => author2.addWall(ifc2, { type: wallType, start: [0, 0], end: [5, 0], height: 3 }));
const second = await authorStep(context, modelId, "Add a wall", (author2, ifc2) => author2.addWall(ifc2, { type: wallType, start: [5, 0], end: [5, 4], height: 3 }));
await authorStep(context, modelId, "Join the walls", (author2, ifc2) => author2.joinWalls(ifc2, first.guid, second.guid));
await authorStep(context, modelId, "Add a door", (author2, ifc2) => author2.addFilling(ifc2, { type: doorType, wall: first.guid, offset: 1 }));
await authorStep(context, modelId, "Thicker insulation", (author2, ifc2) => author2.editLayer(ifc2, wallType, 1, { thickness: 0.15 }));
await undo(context);
const author = await loadAuthoring();
const ifc = engine.models.get(modelId).file;
console.log(author.readTypes(ifc).map((type) => `${type.name}: ${type.count}`), author.readElement(ifc, first.guid));
