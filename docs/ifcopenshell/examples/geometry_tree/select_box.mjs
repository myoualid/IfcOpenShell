// This file was generated with the assistance of an AI coding tool.
//
// Geometry tree (JavaScript): selecting by a bounding box.

import { readFile } from 'node:fs/promises';
import * as ifcopenshell from 'ifcopenshell';
import * as geom from 'ifcopenshell/geom';

const input = process.argv[2];
if (!input) {
  console.error('usage: select_box <model.ifc>');
  process.exit(1);
}

const runtime = await ifcopenshell.init();
await runtime.loadPlugin('schema', 'ifc4');
await runtime.loadPlugin('mapping', 'ifc4');
await runtime.loadPlugin('kernel', 'opencascade');
await runtime.loadPlugin('tree', 'opencascade.brep');
const model = ifcopenshell.open(await readFile(input), input);

// tag::example
// tag::build
// The tree plugin is loaded like the other plugins:
// await runtime.loadPlugin('tree', 'opencascade.brep');
const settings = new geom.Settings();
const tree = runtime.raw.geom.createTree('opencascade.brep');
if (!tree) {
  throw new Error('Geometry tree was not created');
}
tree.addFile(model, settings);
// end::build

// tag::select
// Elements whose bounding box contains (0, 0, 0). The last argument
// dilates that point, in metres.
const selected = tree.selectBoxPoint(0, 0, 0, 0);
for (const element of selected) {
  if (element) {
    console.log(element.id(), element.className(false));
  }
}
// end::select

// tag::element
const wall = model.byType('IfcWall')[0];
// The last argument dilates the box. A small negative value keeps it tight.
const byElement = tree.selectBoxElement(wall, false, -1e-5);
// end::element

// tag::completely_within
const inside = tree.selectBoxElement(wall, true, -1e-5);
// Dilate the wall's bounding box by 5 metres.
const dilated = tree.selectBoxElement(wall, true, 5);
// end::completely_within
// end::example

function ids(elements) {
  return elements.filter(Boolean).map((element) => element.id());
}
const found = ids(byElement).includes(wall.id())
  && ids(inside).includes(wall.id())
  && ids(dilated).includes(wall.id());
if (!found || typeof selected?.[Symbol.iterator] !== 'function') {
  console.error('bounding-box selection did not return the wall');
  model.dispose();
  process.exit(1);
}
model.dispose();
