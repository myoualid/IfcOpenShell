// This file was generated with the assistance of an AI coding tool.
//
// Geometry tree (JavaScript): detecting clearance clashes.

import { readFile } from 'node:fs/promises';
import * as ifcopenshell from 'ifcopenshell';
import * as geom from 'ifcopenshell/geom';

const input = process.argv[2];
if (!input) {
  console.error('usage: clash_clearance <model.ifc>');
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
const clashes = tree.clashClearanceMany(
  groupAElements, // e.g. from model.byType('IfcWall')
  groupBElements, // The second set can equal the first
  0.1, // Any surface closer than 100mm is a clash
  false, // Stop at the first violation for each element
);

const count = tree.clashCount(clashes);
for (let index = 0; index < count; index += 1) {
  const clash = tree.clashAt(clashes, index);
  const element1 = clash.a();
  const element2 = clash.b();
  console.log(element1.get(0), element2.get(0));
  console.log(element1.isA(), element2.isA());
  console.log(element1.get(2), element2.get(2));
  // The two XYZ points, one on each element.
  console.log(clash.p1(), clash.p2());
  // Distance between those points, in metres. It is never negative.
  console.log(clash.distance());
}
// end::example

if (count === 0) {
  console.error('walls are expected to be near the slabs');
  model.dispose();
  process.exit(1);
}
model.dispose();
