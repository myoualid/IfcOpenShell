// This file was generated with the assistance of an AI coding tool.
//
// Code examples (JavaScript): the placement matrix of an element.

import { readFile } from 'node:fs/promises';
import * as ifcopenshell from 'ifcopenshell';

const input = process.argv[2];
if (!input) {
  console.error('usage: placement <model.ifc>');
  process.exit(1);
}

const runtime = await ifcopenshell.init();
await runtime.loadPlugin('schema', 'ifc4');
const model = ifcopenshell.open(await readFile(input), input);

// tag::example
const wall = model.byType('IfcWall')[0];

function normalize(vector) {
  const length = Math.hypot(vector[0], vector[1], vector[2]);
  return [
    vector[0] / length,
    vector[1] / length,
    vector[2] / length,
  ];
}

function cross(left, right) {
  return [
    left[1] * right[2] - left[2] * right[1],
    left[2] * right[0] - left[0] * right[2],
    left[0] * right[1] - left[1] * right[0],
  ];
}

function component(value, index) {
  return value?.[index] ?? 0;
}

function ratios(direction, fallback) {
  const value = direction?.DirectionRatios;
  if (!value) {
    return fallback;
  }
  return [
    component(value, 0),
    component(value, 1),
    component(value, 2),
  ];
}

// Column-major 4x4. The columns are X, Y, Z, and the origin.
function axisMatrix(axisPlacement) {
  const point = axisPlacement.Location.Coordinates;
  const origin = [
    component(point, 0),
    component(point, 1),
    component(point, 2),
  ];
  const z = normalize(ratios(axisPlacement.Axis, [0, 0, 1]));
  let x = normalize(ratios(axisPlacement.RefDirection, [1, 0, 0]));
  const y = normalize(cross(z, x));
  x = cross(y, z);
  return [
    x[0], x[1], x[2], 0,
    y[0], y[1], y[2], 0,
    z[0], z[1], z[2], 0,
    origin[0], origin[1], origin[2], 1,
  ];
}

function multiply(left, right) {
  const result = new Array(16).fill(0);
  for (let col = 0; col < 4; col += 1) {
    for (let row = 0; row < 4; row += 1) {
      let value = 0;
      for (let index = 0; index < 4; index += 1) {
        const leftValue = left[index * 4 + row];
        const rightValue = right[col * 4 + index];
        value += leftValue * rightValue;
      }
      result[col * 4 + row] = value;
    }
  }
  return result;
}

// Compose IfcLocalPlacement from the site down to the element.
let matrix = [
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, 0,
  0, 0, 0, 1,
];
const chain = [];
let placement = wall.ObjectPlacement;
while (placement) {
  chain.push(axisMatrix(placement.RelativePlacement));
  placement = placement.PlacementRelTo;
}
for (const local of chain.reverse()) {
  matrix = multiply(matrix, local);
}
// The translation is the last column.
console.log(matrix[12], matrix[13], matrix[14]);
// end::example

const translation = [matrix[12], matrix[13], matrix[14]];
const atOrigin = translation.every((value) => Math.abs(value) < 1e-6);
if (matrix.length !== 16 || !atOrigin) {
  console.error('expected a 4x4 matrix at the origin');
  model.dispose();
  process.exit(1);
}
model.dispose();
