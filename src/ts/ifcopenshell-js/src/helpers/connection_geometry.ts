// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later

// api.boundary.assign_connection_geometry, which uses numpy arrays of points in Python, written by hand
// with arrays of numbers. The generated api/boundary/assign_connection_geometry re-exports this module
// (see `hand_written_modules` in src/transpiler/ts.yaml).

import type { EntityInstance } from '../entity_instance.js';
import type { File } from '../file.js';
import { calculateUnitScale } from '../util/unit.js';
import { ifcSafeVectorType, type VectorLike } from './shape_builder.js';

const toArray = (points: ArrayLike<VectorLike>): number[][] => Array.from(points, p => Array.from(p));
/** numpy allclose with its default tolerances. */
const allclose = (a: number[], b: number[]): boolean => a.every((x, i) => Math.abs(x - b[i]!) <= 1e-8 + 1e-5 * Math.abs(b[i]!));

/**
 * Assigns a curve bounded plane as the connection geometry of an IfcRelSpaceBoundary. The boundaries are
 * lists of points in SI meters (inner boundaries are a list of such lists), on the plane of the location,
 * axis and reference direction. The unit scale is that of the file unless given.
 */
export function assignConnectionGeometry(
  file: File,
  relSpaceBoundary: EntityInstance,
  outerBoundary: ArrayLike<VectorLike>,
  location: VectorLike,
  axis: VectorLike,
  refDirection: VectorLike,
  options: { innerBoundaries?: ArrayLike<VectorLike>[] | null; unitScale?: number | null } = {},
): void {
  const usecase = new Usecase();
  usecase.file = file;
  usecase.rel_space_boundary = relSpaceBoundary;
  usecase.outer_boundary = toArray(outerBoundary);
  usecase.inner_boundaries = (options.innerBoundaries || []).map(toArray);
  usecase.location = Array.from(location);
  usecase.axis = Array.from(axis);
  usecase.ref_direction = Array.from(refDirection);
  usecase.unit_scale = options.unitScale != null ? options.unitScale : calculateUnitScale(file);
  return usecase.execute();
}

export class Usecase {
  file!: File;
  rel_space_boundary!: EntityInstance;
  outer_boundary!: number[][];
  inner_boundaries!: number[][][];
  location!: number[];
  axis!: number[];
  ref_direction!: number[];
  unit_scale!: number;

  execute(): void {
    const outerBoundary = this.createPolyline(this.outer_boundary);
    const innerBoundaries = this.inner_boundaries.map(boundary => this.createPolyline(boundary));
    const plane = this.createPlane(this.location, this.axis, this.ref_direction);
    const curveBoundedPlane = this.file.create('IfcCurveBoundedPlane', [plane, outerBoundary, innerBoundaries]);
    const connectionGeometry = this.file.create('IfcConnectionSurfaceGeometry', [curveBoundedPlane]);
    this.rel_space_boundary.set('ConnectionGeometry', connectionGeometry);
  }

  createPoint(point: number[]): EntityInstance {
    return this.file.create('IfcCartesianPoint', [ifcSafeVectorType(point.map(x => x / this.unit_scale))]);
  }

  closePolyline(points: EntityInstance[]): EntityInstance[] {
    return [...points, points[0]!];
  }

  createPolyline(points: number[][]): EntityInstance {
    if (allclose(points[0]!, points[points.length - 1]!)) points = points.slice(0, points.length - 1);
    const ifcPoints = points.map(point => this.createPoint(point));
    return this.file.create('IfcPolyline', [this.closePolyline(ifcPoints)]);
  }

  createPlane(location: number[], axis: number[], refDirection: number[]): EntityInstance {
    return this.file.create('IfcPlane', [
      this.file.create('IfcAxis2Placement3D', [
        this.createPoint(location),
        this.file.create('IfcDirection', [ifcSafeVectorType(axis)]),
        this.file.create('IfcDirection', [ifcSafeVectorType(refDirection)]),
      ]),
    ]);
  }
}
