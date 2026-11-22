// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later

// `ifcopenshell.geom`, and the `ifcopenshell_wrapper` functions next to it, on top of
// `ifcopenshell/geom`. Results have the shape Python gives them: properties rather than methods, and
// a shape rather than an element for anything but a product. The caller loads the mapping and kernel
// plugins, as for `ifcopenshell/geom`. Hand-written, unlike the transpiled util/ and api/ next to it.

import { Settings as CoreSettings, createShape as coreCreateShape } from '../geom/index.js';
import type { SettingInput } from '../geom/index.js';
import { ifcopenshell } from '../init.js';
import type { EntityInstance } from '../entity_instance.js';
import { calculateUnitScale } from '../util/unit.js';

export const CURVES = 0;
export const SURFACES_AND_SOLIDS = 1;
export const CURVES_SURFACES_AND_SOLIDS = 2;

/** Setting names as Python accepts them: `COMPUTE_CURVATURE` is `compute-curvature`. */
const settingName = (name: string) => name.toLowerCase().replace(/_/g, '-');

export class Settings extends CoreSettings {
  override set(name: string, value: SettingInput): void {
    super.set(settingName(name), value);
  }

  override get(name: string): SettingInput {
    return super.get(settingName(name));
  }
}

type NativeGeometry = NonNullable<ReturnType<NonNullable<ReturnType<NonNullable<ReturnType<typeof coreCreateShape>>['asTriangulationElement']>>['geometry']>>;

/** `ifcopenshell_wrapper.triangulation`; `owner` keeps the element alive, as in Python. */
class Triangulation {
  constructor(private readonly native: NativeGeometry, readonly owner: unknown) {}
  get verts() { return this.native.verts(); }
  get faces() { return this.native.faces(); }
  get edges() { return this.native.edges(); }
  get normals() { return this.native.normals(); }
  get materials() { return this.native.materials(); }
  get verts_buffer() { return this.native.vertsBuffer(); }
  get faces_buffer() { return this.native.facesBuffer(); }
  get edges_buffer() { return this.native.edgesBuffer(); }
  get normals_buffer() { return this.native.normalsBuffer(); }
}

// Column-major 4x4 matrices, as `ifcopenshell_wrapper.transformation.matrix`.
type Vector = [number, number, number];

const cross = (a: Vector, b: Vector): Vector => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const normalized = (a: Vector): Vector => {
  const length = Math.sqrt(dot(a, a));
  return [a[0] / length, a[1] / length, a[2] / length];
};
const vector = (values: readonly number[] | null | undefined, fallback: Vector): Vector => (
  values ? [values[0] ?? 0, values[1] ?? 0, values[2] ?? 0] : fallback
);

function multiply(a: number[], b: number[]): number[] {
  const result = new Array<number>(16).fill(0);
  for (let column = 0; column < 4; column++) {
    for (let row = 0; row < 4; row++) {
      for (let k = 0; k < 4; k++) result[column * 4 + row]! += a[k * 4 + row]! * b[column * 4 + k]!;
    }
  }
  return result;
}

function axis2Placement(placement: any): number[] {
  const z = placement.isA('IfcAxis2Placement3D') ? normalized(vector(placement.Axis?.DirectionRatios, [0, 0, 1])) : [0, 0, 1] as Vector;
  const reference = vector(placement.RefDirection?.DirectionRatios, [1, 0, 0]);
  const along = dot(reference, z);
  const x = normalized([reference[0] - along * z[0], reference[1] - along * z[1], reference[2] - along * z[2]]);
  return [...x, 0, ...cross(z, x), 0, ...z, 0, ...vector(placement.Location.Coordinates, [0, 0, 0]), 1];
}

/** The kernel's mapping of a placement is not readable from JS, so the common placements are composed here. */
function placementMatrix(placement: any): number[] {
  if (placement.isA('IfcAxis2Placement3D') || placement.isA('IfcAxis2Placement2D')) return axis2Placement(placement);
  if (placement.isA('IfcLocalPlacement')) {
    const relative = placementMatrix(placement.RelativePlacement);
    return placement.PlacementRelTo ? multiply(placementMatrix(placement.PlacementRelTo), relative) : relative;
  }
  throw new Error(`create_shape: ${placement.isA()} needs the geometry kernel's placement mapping, which the JS bindings do not expose`);
}

function transformation(settings: Settings, placement: any): { matrix: number[] } {
  const matrix = placementMatrix(placement);
  if (settings.get('convert-back-units') === false) {
    const scale = calculateUnitScale(placement.file());
    for (const index of [12, 13, 14]) matrix[index]! *= scale;
  }
  return { matrix };
}

/** `ifcopenshell.geom.create_shape` for triangulated output. */
export function createShape(settings: Settings, instance: EntityInstance, representation?: EntityInstance, geometryLibrary = 'opencascade'): any {
  if (instance.isA('IfcPlacement') || instance.isA('IfcObjectPlacement')) return transformation(settings, instance);
  const element = coreCreateShape(settings, instance, representation, geometryLibrary);
  const triangulation = element?.asTriangulationElement();
  if (!triangulation) throw new Error('create_shape: Failed to process shape');
  const geometry = new Triangulation(triangulation.geometry(), element);
  return instance.isA('IfcProduct') ? { geometry } : geometry;
}

/** `ifcopenshell_wrapper.map_shape`. Only function items can be read from JS. */
class FunctionItem {
  constructor(readonly item: any) {}
  start(): number { return ifcopenshell.geom.taxonomyFunctionItemStart(this.item); }
  end(): number { return ifcopenshell.geom.taxonomyFunctionItemEnd(this.item); }
}

export function mapShape(settings: Settings, instance: EntityInstance): FunctionItem {
  return new FunctionItem(ifcopenshell.geom.mapShape(settings, instance));
}

/** `ifcopenshell_wrapper.function_item_evaluator`: `evaluate` gives the rows of a 4x4 matrix. */
class FunctionItemEvaluator {
  constructor(private readonly native: any) {}
  evaluate(u: number): number[][] {
    const values = this.native.evaluateAt(u);
    return [values.slice(0, 4), values.slice(4, 8), values.slice(8, 12), values.slice(12, 16)];
  }
}

export function functionItemEvaluator(settings: Settings, item: FunctionItem): FunctionItemEvaluator {
  return new FunctionItemEvaluator(ifcopenshell.geom.createFunctionItemEvaluator(settings, item.item));
}

// `ifcopenshell.geom.map_shape(ifcopenshell.geom.settings(), placement).components`, the 4x4
// matrix of an object placement, an IfcPlacement or a cartesian transformation operator, with
// lengths in SI units as the geometry kernel returns them. Composed in JS, so unlike the rest of this
// module it needs neither the geometry kernel nor its schema mapping.

type Matrix = number[][];
type Vec = number[];

const identity = (): Matrix => [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];

function matmul(a: Matrix, b: Matrix): Matrix {
  return a.map(row => b[0]!.map((_, j) => row.reduce((total, value, k) => total + value * b[k]![j]!, 0)));
}

const pad3 = (values: Iterable<number> | null | undefined, fill = 0): Vec => {
  const items = values ? Array.from(values, Number) : [];
  return [items[0] ?? fill, items[1] ?? fill, items[2] ?? (items.length ? 0 : fill)];
};
const norm = (v: Vec) => Math.hypot(...v);
const scale = (v: Vec, s: number) => v.map(x => x * s);
const sub = (a: Vec, b: Vec) => a.map((x, i) => x - b[i]!);
const dot3 = (a: Vec, b: Vec) => a.reduce((t, x, i) => t + x * b[i]!, 0);
const cross3 = (a: Vec, b: Vec): Vec => [a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!];
const normalise = (v: Vec) => {
  const length = norm(v);
  if (!(length > 0)) throw new Error('ValueError: placement direction has zero length');
  return scale(v, 1 / length);
};
const ratios = (direction: any): Vec => pad3(direction.DirectionRatios);

/** Matrix of an origin, a Z axis and an X axis, the X axis projected onto the plane normal to Z (IfcBuildAxes). */
function axes(origin: Vec, z: Vec, x: Vec): Matrix {
  const zAxis = normalise(z);
  let xAxis = sub(x, scale(zAxis, dot3(x, zAxis)));
  if (norm(xAxis) < 1e-12) {
    // Axis parallel to RefDirection: +Z instead, as the geometry kernel does.
    const fallback = norm(cross3(zAxis, [1, 0, 0])) ** 2 < 1e-7 ? [0, 0, 1] : [1, 0, 0];
    xAxis = sub(fallback, scale(zAxis, dot3(fallback, zAxis)));
  }
  xAxis = normalise(xAxis);
  const yAxis = cross3(zAxis, xAxis);
  return [
    [xAxis[0]!, yAxis[0]!, zAxis[0]!, origin[0]!],
    [xAxis[1]!, yAxis[1]!, zAxis[1]!, origin[1]!],
    [xAxis[2]!, yAxis[2]!, zAxis[2]!, origin[2]!],
    [0, 0, 0, 1],
  ];
}

function placement(inst: any): Matrix {
  if (inst.isA('IfcAxis2Placement3D')) {
    return axes(pad3(inst.Location.Coordinates), inst.Axis ? ratios(inst.Axis) : [0, 0, 1], inst.RefDirection ? ratios(inst.RefDirection) : [1, 0, 0]);
  }
  if (inst.isA('IfcAxis2Placement2D')) {
    return axes(pad3(inst.Location.Coordinates), [0, 0, 1], inst.RefDirection ? ratios(inst.RefDirection) : [1, 0, 0]);
  }
  if (inst.isA('IfcAxis1Placement')) {
    // The reference direction the geometry kernel derives (mapping/IfcAxis1Placement.cpp).
    const z = inst.Axis ? ratios(inst.Axis) : [0, 0, 1];
    return axes(pad3(inst.Location.Coordinates), z, cross3(Math.abs(z[0]!) > Math.abs(z[2]!) ? [0, 0, 1] : [1, 0, 0], z));
  }
  if (inst.isA('IfcLocalPlacement')) {
    const relative = placement(inst.RelativePlacement);
    return inst.PlacementRelTo ? matmul(placement(inst.PlacementRelTo), relative) : relative;
  }
  if (inst.isA('IfcLinearPlacement')) {
    // The alignment curve is evaluated by the geometry kernel; IFC4X3 files cache the result.
    if (!inst.CartesianPosition) throw new Error('IfcLinearPlacement without a CartesianPosition needs the geometry kernel');
    const relative = placement(inst.CartesianPosition);
    return inst.PlacementRelTo ? matmul(placement(inst.PlacementRelTo), relative) : relative;
  }
  if (inst.isA('IfcGridPlacement')) return gridPlacement(inst);
  if (inst.isA('IfcCartesianTransformationOperator')) return operator(inst);
  throw new Error(`Cannot compute the placement of ${inst.is_a ? inst.is_a() : inst.isA()}`);
}

/** Point and direction of a grid axis (its curve's first segment), in the grid's coordinates. */
function axisLine(axis: any): [Vec, Vec] {
  const curve = axis.AxisCurve;
  let start: Vec, end: Vec;
  if (curve.isA('IfcPolyline')) {
    const points = Array.from(curve.Points as Iterable<any>);
    start = pad3(points[0].Coordinates);
    end = pad3(points[1].Coordinates);
  } else if (curve.isA('IfcLine')) {
    start = pad3(curve.Pnt.Coordinates);
    end = [start[0]! + ratios(curve.Dir.Orientation)[0]!, start[1]! + ratios(curve.Dir.Orientation)[1]!, start[2]!];
  } else if (curve.isA('IfcIndexedPolyCurve')) {
    const points = Array.from(curve.Points.CoordList as Iterable<Iterable<number>>);
    start = pad3(points[0]);
    end = pad3(points[1]);
  } else {
    throw new Error(`Grid axes of type ${curve.is_a()} need the geometry kernel`);
  }
  const direction = normalise(sub(end, start));
  return [start, axis.SameSense === false ? scale(direction, -1) : direction];
}

/** IfcVirtualGridIntersection: where the two axes, each offset sideways by its distance, cross. */
function intersection(virtual: any): Vec {
  const [a, b] = Array.from(virtual.IntersectingAxes as Iterable<any>).map(axisLine);
  const offsets = Array.from((virtual.OffsetDistances ?? []) as Iterable<number>, Number);
  const offsetLine = ([point, direction]: [Vec, Vec], distance = 0): [Vec, Vec] => [
    [point[0]! - direction[1]! * distance, point[1]! + direction[0]! * distance, 0],
    direction,
  ];
  const [p, d] = offsetLine(a!, offsets[0]);
  const [q, e] = offsetLine(b!, offsets[1]);
  const denominator = d[0]! * e[1]! - d[1]! * e[0]!;
  if (Math.abs(denominator) < 1e-12) throw new Error('Grid axes of an IfcVirtualGridIntersection are parallel');
  const t = ((q[0]! - p[0]!) * e[1]! - (q[1]! - p[1]!) * e[0]!) / denominator;
  return [p[0]! + d[0]! * t, p[1]! + d[1]! * t, offsets[2] ?? 0];
}

function gridPlacement(inst: any): Matrix {
  const location = inst.PlacementLocation;
  const firstAxis = Array.from(location.IntersectingAxes as Iterable<any>)[0];
  const grid = [...(firstAxis.PartOfU ?? []), ...(firstAxis.PartOfV ?? []), ...(firstAxis.PartOfW ?? [])][0];
  const origin = intersection(location);
  const reference = inst.PlacementRefDirection;
  let x: Vec;
  if (!reference) x = axisLine(firstAxis)[1];
  else if (reference.isA('IfcDirection')) x = ratios(reference);
  else x = sub(intersection(reference), origin);
  const local = axes(origin, [0, 0, 1], x);
  return grid?.ObjectPlacement ? matmul(placement(grid.ObjectPlacement), local) : local;
}

/** IfcCartesianTransformationOperator2D/3D, uniform or not, as ifcopenshell.util.placement composes it. */
function operator(inst: any): Matrix {
  const origin = pad3(inst.LocalOrigin.Coordinates);
  const given = [inst.Axis1, inst.Axis2, inst.isA('IfcCartesianTransformationOperator3D') ? inst.Axis3 : null];
  const basis = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((axis, i) => (given[i] ? ratios(given[i]) : axis));
  const matrix = axes(origin, basis[2]!, basis[0]!);
  if (dot3([matrix[0]![1]!, matrix[1]![1]!, matrix[2]![1]!], basis[1]!) < 0) for (let i = 0; i < 3; i++) matrix[i]![1]! *= -1;
  const s = inst.Scale ?? 1;
  const scales = [s, s, inst.isA('IfcCartesianTransformationOperator3D') ? s : 1];
  if (inst.isA('IfcCartesianTransformationOperator3DnonUniform')) {
    scales[1] = inst.Scale2 ?? s;
    scales[2] = inst.Scale3 ?? s;
  } else if (inst.isA('IfcCartesianTransformationOperator2DnonUniform')) {
    scales[1] = inst.Scale2 ?? s;
  }
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) matrix[i]![j]! *= scales[j]!;
  return matrix;
}

/** `ifcopenshell.geom.map_shape(settings, placement).components`: a row-major 4x4 matrix, translation in metres. */
export function placementComponents(inst: any): Matrix {
  if (inst === null || inst === undefined) return identity();
  const matrix = placement(inst);
  const factor = calculateUnitScale(inst.file());
  for (let i = 0; i < 3; i++) matrix[i]![3]! *= factor;
  return matrix;
}
