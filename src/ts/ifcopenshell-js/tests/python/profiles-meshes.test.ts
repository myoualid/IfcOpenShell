// This file was generated with the assistance of an AI coding tool.

// Arbitrary profiles, connection geometry, mesh representations and grid axis curves, written by hand
// with arrays in TS. Each test makes the call of the case of the same name in
// fixtures/profiles-meshes.json on the file of that case; the fixture holds what Python ifcopenshell gives.

import { readFileSync } from 'node:fs';
import { beforeAll, expect, it } from 'vitest';
import * as ifcopenshell from 'ifcopenshell';
import * as boundary from 'ifcopenshell/api/boundary';
import * as geometry from 'ifcopenshell/api/geometry';
import * as grid from 'ifcopenshell/api/grid';
import * as profile from 'ifcopenshell/api/profile';
import { createInstance, describeOrSkip } from '../_helper.js';
import { difference, graph } from './_graph.js';

type Entity = ifcopenshell.EntityInstance;

const fixture = JSON.parse(readFileSync(new URL('./fixtures/profiles-meshes.json', import.meta.url), 'utf-8')) as {
  cases: Record<string, { file: string; ids: number[]; expected: unknown }>;
};

const SQUARE_2D = [[0, 0], [0.4, 0], [0.4, 0.4], [0, 0.4], [0, 0]];
const HOLE_2D = [[0.1, 0.1], [0.3, 0.1], [0.3, 0.3], [0.1, 0.3], [0.1, 0.1]];
const SQUARE_3D = [[0, 0, 0], [0.4, 0, 0], [0.4, 0.4, 0.1], [0, 0.4, 0.1], [0, 0, 0]];
const CUBE = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
const CUBE_FACES = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
const TETRA = [[2, 0, 0], [3, 0, 0], [2, 1, 0], [2, 0, 1], [9, 9, 9], [9, 9, 9], [9, 9, 9], [9, 9, 9]];
const TETRA_FACES = [[0, 2, 1], [0, 1, 3], [1, 2, 3], [2, 0, 3]];
const CLOSED = [[0, 0, 0], [2, 0, 0], [2, 3, 0], [0, 3, 0], [0, 0, 0]];

const body = (f: ifcopenshell.File) => f.byType('IfcGeometricRepresentationSubContext').find(c => c.get('ContextIdentifier') === 'Body')!;

const connection = (outer: number[][], innerBoundaries: number[][][] | null, unitScale: number | null) => (f: ifcopenshell.File, ids: number[]) => {
  const rel = f.byId(ids[0]!);
  boundary.assignConnectionGeometry(f, rel, outer, [1, 2, 3], [0, 0, 1], [1, 0, 0], { innerBoundaries, unitScale });
  return graph(rel.get('ConnectionGeometry') as Entity);
};

const mesh = (forceFacetedBrep: boolean, coordinateOffset: number[] | null) => (f: ifcopenshell.File) =>
  graph(geometry.addMeshRepresentation(f, body(f), [CUBE, TETRA], { faces: [CUBE_FACES, TETRA_FACES], coordinateOffset, forceFacetedBrep }));

const axisCurve = (isSi: boolean) => (f: ifcopenshell.File, ids: number[]) => {
  const axis = f.byId(ids[0]!);
  grid.createAxisCurve(f, { p1: [1, 2, 0], p2: [4, 6, 0], gridAxis: axis, isSi });
  return { axis: graph(axis), points: f.byType('IfcCartesianPoint').length, polylines: f.byType('IfcPolyline').length };
};

const calls: Record<string, (f: ifcopenshell.File, ids: number[]) => unknown> = {
  'a 2D arbitrary profile': f => graph(profile.addArbitraryProfile(f, SQUARE_2D, { name: 'P' })),
  'a 3D arbitrary profile': f => graph(profile.addArbitraryProfile(f, SQUARE_3D)),
  'an IFC2X3 arbitrary profile': f => graph(profile.addArbitraryProfile(f, SQUARE_2D)),
  'an arbitrary profile with voids': f => graph(profile.addArbitraryProfileWithVoids(f, SQUARE_3D, [HOLE_2D, HOLE_2D], { name: 'H' })),
  'an IFC2X3 arbitrary profile with voids': f => graph(profile.addArbitraryProfileWithVoids(f, SQUARE_2D, [HOLE_2D])),
  'a closed connection geometry': connection(CLOSED, null, null),
  'a connection geometry with an inner boundary and a unit scale': connection(CLOSED.slice(0, -1), [[[0.5, 0.5, 0], [1, 0.5, 0], [1, 1, 0]]], 1.0),
  'a mesh as faceted breps': mesh(true, [10, 20, 30]),
  'a mesh as polygonal face sets': mesh(false, null),
  'an IFC2X3 mesh': mesh(false, null),
  'an axis curve in SI units': axisCurve(true),
  'an axis curve in project units': axisCurve(false),
};

describeOrSkip('profiles, connection geometry, meshes and axis curves as Python gives them', () => {
  beforeAll(async () => {
    const runtime = await createInstance();
    await runtime.loadPlugin('schema', 'ifc4');
    await runtime.loadPlugin('schema', 'ifc2x3');
  });

  it('has a call for each Python case', () => {
    expect(Object.keys(calls).sort()).toEqual(Object.keys(fixture.cases).sort());
  });

  it.each(Object.keys(fixture.cases))('%s', name => {
    const c = fixture.cases[name]!;
    using file = ifcopenshell.File.fromString(c.file);
    expect(difference(calls[name]!(file, c.ids), c.expected)).toBeNull();
  });
});
