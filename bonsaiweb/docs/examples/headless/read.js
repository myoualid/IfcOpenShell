import { readFile } from "node:fs/promises";
import { openIfc, psetValues, spatialTree, summarizeFile } from "@aeco-dev/bonsaiweb";
const path = process.argv[2] ?? "model.ifc";
const ifc = await openIfc(new Uint8Array(await readFile(path)), path);
console.log(await summarizeFile(ifc));
console.log(await spatialTree(ifc));
for (const wall of ifc.byType("IfcWall")) console.log(wall.get("GlobalId"), await psetValues(wall));
import { check } from "../check.js";
check((await summarizeFile(ifc)).types.IfcWall === 2, "the file has two walls");
