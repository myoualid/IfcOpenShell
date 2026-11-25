// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later

// api.profile.add_arbitrary_profile, which divides numpy arrays of points in Python, written by hand with
// arrays of numbers. The generated api/profile/add_arbitrary_profile re-exports this module (see
// `hand_written_modules` in src/transpiler/ts.yaml).

import type { EntityInstance } from '../entity_instance.js';
import type { File } from '../file.js';
import { calculateUnitScale } from '../util/unit.js';
import { ifcSafeVectorType, type VectorLike } from './shape_builder.js';

/**
 * Adds a new arbitrary polyline-based profile, from points in SI meters. To represent a closed curve, the
 * first and last point must be the same. Returns the new IfcArbitraryClosedProfileDef.
 */
export function addArbitraryProfile(file: File, profile: ArrayLike<VectorLike>, options: { name?: string | null } = {}): EntityInstance {
  const usecase = new Usecase();
  usecase.file = file;
  return usecase.execute(Array.from(profile, p => Array.from(p)), options.name ?? null);
}

export class Usecase {
  file!: File;
  unit_scale!: number;

  execute(profile: number[][], name: string | null): EntityInstance {
    this.unit_scale = calculateUnitScale(this.file);
    const points = this.convertSiToUnit(profile);
    let curve: EntityInstance;
    if (this.file.schema() === 'IFC2X3') {
      curve = this.file.create('IfcPolyline', [points.map(p => this.file.create('IfcCartesianPoint', [ifcSafeVectorType(p)]))]);
    } else {
      const dimensions = points[0]!.length;
      let ifcPoints: EntityInstance;
      if (dimensions === 2) ifcPoints = this.file.create('IfcCartesianPointList2D', [ifcSafeVectorType(points)]);
      else if (dimensions === 3) ifcPoints = this.file.create('IfcCartesianPointList3D', [ifcSafeVectorType(points)]);
      else throw new Error(`Invalid dimensions: ${dimensions}.`);
      curve = this.file.create('IfcIndexedPolyCurve', [ifcPoints]);
    }
    return this.file.create('IfcArbitraryClosedProfileDef', ['AREA', name, curve]);
  }

  convertSiToUnit(co: number[][]): number[][] {
    return co.map(p => p.map(x => x / this.unit_scale));
  }
}
