// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later

// api.profile.add_arbitrary_profile_with_voids, which divides numpy arrays of points in Python, written
// by hand with arrays of numbers. The generated api/profile/add_arbitrary_profile_with_voids re-exports
// this module (see `hand_written_modules` in src/transpiler/ts.yaml).

import type { EntityInstance } from '../entity_instance.js';
import type { File } from '../file.js';
import { calculateUnitScale } from '../util/unit.js';
import { ifcSafeVectorType, type VectorLike } from './shape_builder.js';

const toArray = (profile: ArrayLike<VectorLike>): number[][] => Array.from(profile, p => Array.from(p));

/**
 * Adds a new arbitrary polyline-based profile with voids, from points in SI meters. To represent a closed
 * curve, the first and last point must be the same. Returns the new IfcArbitraryProfileDefWithVoids.
 */
export function addArbitraryProfileWithVoids(
  file: File,
  outerProfile: ArrayLike<VectorLike>,
  innerProfiles: ArrayLike<VectorLike>[],
  options: { name?: string | null } = {},
): EntityInstance {
  const usecase = new Usecase();
  usecase.file = file;
  return usecase.execute(toArray(outerProfile), innerProfiles.map(toArray), options.name ?? null);
}

export class Usecase {
  file!: File;
  unit_scale!: number;

  execute(outerProfile: number[][], innerProfiles: number[][][], name: string | null): EntityInstance {
    this.unit_scale = calculateUnitScale(this.file);
    const outerPoints = this.convertSiToUnit(outerProfile);
    const innerPoints = innerProfiles.map(p => this.convertSiToUnit(p));
    const innerCurves: EntityInstance[] = [];
    let outerCurve: EntityInstance;
    const polyline = (points: number[][]) =>
      this.file.create('IfcPolyline', [points.map(p => this.file.create('IfcCartesianPoint', [ifcSafeVectorType(p)]))]);
    if (this.file.schema() === 'IFC2X3') {
      outerCurve = polyline(outerPoints);
      for (const innerPoint of innerPoints) innerCurves.push(polyline(innerPoint));
    } else {
      // As in Python, the outer points go into an IfcCartesianPointList3D whatever their dimensions.
      outerCurve = this.file.create('IfcIndexedPolyCurve', [this.file.create('IfcCartesianPointList3D', [ifcSafeVectorType(outerPoints)])]);
      for (const innerPoint of innerPoints) {
        const dimensions = innerPoint[0]!.length;
        let ifcPoints: EntityInstance;
        if (dimensions === 2) ifcPoints = this.file.create('IfcCartesianPointList2D', [ifcSafeVectorType(innerPoint)]);
        else if (dimensions === 3) ifcPoints = this.file.create('IfcCartesianPointList3D', [ifcSafeVectorType(innerPoint)]);
        else throw new Error(`Invalid dimensions: ${dimensions}.`);
        innerCurves.push(this.file.create('IfcIndexedPolyCurve', [ifcPoints]));
      }
    }
    return this.file.create('IfcArbitraryProfileDefWithVoids', ['AREA', name, outerCurve, innerCurves]);
  }

  convertSiToUnit(co: number[][]): number[][] {
    return co.map(p => p.map(x => x / this.unit_scale));
  }
}
