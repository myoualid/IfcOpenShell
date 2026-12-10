// This file was generated with the assistance of an AI coding tool.
//
// Geometry tree (JavaScript): detecting intersection clashes.

import { readFile } from 'node:fs/promises';
import * as ifcopenshell from 'ifcopenshell';
import * as geom from 'ifcopenshell/geom';

const input = process.argv[2];
if (!input) {
  console.error('usage: clash_intersection <model.ifc>');
  process.exit(1);
}

const runtime = await ifcopenshell.init();
await runtime.loadPlugin('schema', 'ifc4');
await runtime.loadPlugin('mapping', 'ifc4');
await runtime.loadPlugin('kernel', 'opencascade');
await runtime.loadPlugin('tree', 'opencascade.trianglebvh');
const model = ifcopenshell.open(await readFile(input), input);

const settings = new geom.Settings();
const tree = runtime.raw.geom.createTree('opencascade.trianglebvh');
if (!tree) {
  throw new Error('Geometry tree was not created');
}
tree.addFile(model, settings);
const groupAElements = model.byType('IfcWall');
const groupBElements = model.byType('IfcSlab');

// tag::example
const clashes = tree.clashIntersectionMany(
  groupAElements, // e.g. from model.byType('IfcWall')
  groupBElements, // The second set can equal the first
  0.002, // Protrusions smaller than 2mm are ignored
  true, // Keep searching for the worst protrusion
);

const clashTypes = [
  'protrusion',
  'pierce',
  'collision',
  'clearance',
];
const count = tree.clashCount(clashes);
for (let index = 0; index < count; index += 1) {
  const clash = tree.clashAt(clashes, index);
  const element1 = clash.a();
  const element2 = clash.b();
  console.log(element1.get(0), element2.get(0));
  console.log(element1.isA(), element2.isA());
  console.log(element1.get(2), element2.get(2));
  // protrusion, pierce, or collision
  console.log(clashTypes[clash.type()]);
  // P1 and P2 are XYZ points. Their meaning depends on the type.
  console.log(clash.p1(), clash.p2());
  // Protrusion or piercing distance, in metres. It equals |P1 - P2|.
  console.log(clash.distance());
}
// end::example

console.log(count, 'intersections');
model.dispose();
