// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later

// api.grid.create_axis_curve, which transforms numpy arrays of points in Python, written by hand with
// arrays of numbers. The generated api/grid/create_axis_curve re-exports this module (see
// `hand_written_modules` in src/transpiler/ts.yaml).

import type { EntityInstance } from '../entity_instance.js';
import type { File } from '../file.js';
import { removeDeep2 } from '../util/element.js';
import { calculateUnitScale } from '../util/unit.js';
import { getPlacement, invert } from './placement.js';
import { ifcSafeVectorType, npApplyMatrix, type VectorLike } from './shape_builder.js';

/**
 * Sets the axis curve of a grid axis to a polyline from p1 to p2, given in world coordinates (in SI meters
 * unless isSi is false) and stored in the coordinates of the grid. Removes the previous curve.
 */
export function createAxisCurve(file: File, options: { p1: VectorLike; p2: VectorLike; gridAxis: EntityInstance; isSi?: boolean }): void {
  const { gridAxis, isSi = true } = options;
  const existingCurve = gridAxis.get('AxisCurve') as EntityInstance | null;
  let points = [Array.from(options.p1), Array.from(options.p2)];
  if (isSi) {
    const unitScale = calculateUnitScale(file);
    points = points.map(p => p.map(x => x / unitScale));
  }

  const grid = [...file.getInverse(gridAxis)].find(i => i.isA('IfcGrid'));
  if (grid === undefined) throw new Error('StopIteration');
  const gridMatrixI = invert(getPlacement({ placement: grid.get('ObjectPlacement') as EntityInstance | null }));
  const [p1, p2] = ifcSafeVectorType(npApplyMatrix(points, gridMatrixI)) as number[][];
  gridAxis.set('AxisCurve', file.create('IfcPolyline', [[file.create('IfcCartesianPoint', [p1!.slice(0, 2)]), file.create('IfcCartesianPoint', [p2!.slice(0, 2)])]]));

  if (existingCurve) removeDeep2(file, existingCurve);
}
