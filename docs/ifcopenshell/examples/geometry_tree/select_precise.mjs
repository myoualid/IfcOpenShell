// This file was generated with the assistance of an AI coding tool.
//
// Geometry tree (JavaScript): selecting by precise geometry.

import { readFile } from 'node:fs/promises';
import * as ifcopenshell from 'ifcopenshell';
import * as geom from 'ifcopenshell/geom';

const input = process.argv[2];
if (!input) {
  console.error('usage: select_precise <model.ifc>');
  process.exit(1);
}

const runtime = await ifcopenshell.init();
await runtime.loadPlugin('schema', 'ifc4');
await runtime.loadPlugin('mapping', 'ifc4');
await runtime.loadPlugin('kernel', 'opencascade');
await runtime.loadPlugin('tree', 'opencascade.brep');
const model = ifcopenshell.open(await readFile(input), input);

const settings = new geom.Settings();
const tree = runtime.raw.geom.createTree('opencascade.brep');
if (!tree) {
  throw new Error('Geometry tree was not created');
}
tree.addFile(model, settings);

// tag::example
// Elements whose geometry contains (0, 0, 0). The last argument is a
// radius, in metres, and 0 selects only what contains the point.
const elements = tree.selectPoint(0, 0, 0, 0);
// end::example

// tag::sphere
// Elements inside or crossing a sphere of radius 5 metres.
const inSphere = tree.selectPoint(0, 0, 0, 5);
// end::sphere

// tag::element
const wall = model.byType('IfcWall')[0];
// completely_within is false: contained, containing, and intersecting.
const byElement = tree.selectElement(wall, false, 0);
// end::element

// tag::completely_within
const inside = tree.selectElement(wall, true, 0);
// Dilate the wall's geometry by 5 metres.
const dilated = tree.selectElement(wall, true, 5);
// end::completely_within

function ids(found) {
  return found.filter(Boolean).map((element) => element.id());
}
const foundWall = ids(byElement).includes(wall.id())
  && ids(inside).includes(wall.id())
  && ids(dilated).includes(wall.id());
if (!inSphere.length || !foundWall || !Array.isArray(elements)) {
  console.error('precise selection did not return the expected elements');
  model.dispose();
  process.exit(1);
}
model.dispose();
