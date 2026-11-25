// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later

// api.geometry.add_mesh_representation, which scales a numpy array of vertices in Python, written by hand
// with arrays of numbers. The generated api/geometry/add_mesh_representation re-exports this module (see
// `hand_written_modules` in src/transpiler/ts.yaml).

import type { EntityInstance } from '../entity_instance.js';
import type { File } from '../file.js';
import { calculateUnitScale } from '../util/unit.js';
import { ShapeBuilder } from '../util/shape_builder.js';
import type { VectorLike } from './shape_builder.js';

/**
 * Adds a mesh representation: one item for each list of vertices (in SI meters) and its faces (indices
 * into those vertices). An IfcFacetedBrep for each item in IFC2X3 or with forceFacetedBrep, else an
 * IfcPolygonalFaceSet. The coordinate offset, in project units, is added after the unit conversion.
 */
export function addMeshRepresentation(
  file: File,
  context: EntityInstance,
  vertices: ArrayLike<VectorLike>[],
  options: {
    edges?: [number, number][][] | null;
    faces?: number[][][] | null;
    coordinateOffset?: VectorLike | null;
    unitScale?: number | null;
    forceFacetedBrep?: boolean;
  } = {},
): EntityInstance {
  const faces = options.faces ?? null;
  // TODO: Support edges without faces.
  if (!(faces !== null)) throw new Error("Currently 'faces' argument is not optional.");
  if (!(faces.length !== 0)) throw new Error('AssertionError');
  if (!(vertices.length !== 0)) throw new Error('AssertionError');
  if (!(faces.length === vertices.length)) throw new Error('AssertionError');

  const usecase = new Usecase();
  usecase.file = file;

  const unitScale = options.unitScale ?? calculateUnitScale(file);
  const factor = 1 / unitScale;
  const offset = options.coordinateOffset ?? null;
  const npVertices = vertices.map(item =>
    Array.from(item, vertex => Array.from(vertex, (x, i) => x * factor + (offset === null ? 0 : offset[i]!))),
  );
  return usecase.execute(context, npVertices, faces, options.forceFacetedBrep ?? false);
}

export class Usecase {
  file!: File;
  /** In project units. */
  vertices!: number[][][];
  faces!: number[][][];
  builder!: ShapeBuilder;
  context!: EntityInstance;
  force_faceted_brep!: boolean;

  execute(context: EntityInstance, vertices: number[][][], faces: number[][][], forceFacetedBrep: boolean): EntityInstance {
    this.builder = new ShapeBuilder(this.file);
    this.vertices = vertices;
    this.faces = faces;
    this.context = context;
    this.force_faceted_brep = forceFacetedBrep;
    return this.createMeshRepresentation();
  }

  createMeshRepresentation(): EntityInstance {
    if (this.force_faceted_brep || this.file.schema() === 'IFC2X3') return this.createFacetedBrep();
    return this.createPolygonalFaceSet();
  }

  createFacetedBrep(): EntityInstance {
    const items = this.vertices.map((v, i) => this.builder.facetedBrep(v, this.faces[i]!));
    return this.file.create('IfcShapeRepresentation', [this.context, this.context.get('ContextIdentifier'), 'Brep', items]);
  }

  createPolygonalFaceSet(): EntityInstance {
    const items = this.vertices.map((v, i) => this.builder.polygonalFaceSet(v, this.faces[i]!));
    return this.file.create('IfcShapeRepresentation', [this.context, this.context.get('ContextIdentifier'), 'Tessellation', items]);
  }
}
