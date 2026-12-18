// This file was generated with the assistance of an AI coding tool.
// Load the wasm CGAL kernels and triangulate an IFC4 file with each.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import * as ifcopenshell from 'ifcopenshell';
import { createInstance, describeOrSkip } from './_helper.js';

describeOrSkip('wasm CGAL kernels', () => {
  it.each(['cgal', 'cgal-simple'])('%s loads and triangulates', async (kernel) => {
    const runtime = await createInstance();
    await runtime.loadPlugin('schema', 'ifc4');
    await runtime.loadPlugin('mapping', 'ifc4');
    await runtime.loadPlugin('kernel', kernel);
    expect(runtime.loadedPlugins()).toContain(`kernel:${kernel}`);
    const file = ifcopenshell.open(readFileSync(process.env.PROBE_IFC!), 'probe.ifc');
    const raw = runtime.raw;
    const iterator = raw.geom.createIterator(kernel, raw.geom.createSettings(), file as never, 1);
    expect(iterator.initialize()).toBe(true);
    let elements = 0;
    let vertices = 0;
    do {
      const element = iterator.getAsTriangulationElement();
      const verts = (element as unknown as { geometry: { verts: ArrayLike<number> | (() => ArrayLike<number>) } }).geometry.verts;
      vertices += (typeof verts === 'function' ? verts() : verts).length / 3;
      elements++;
    } while (iterator.next());
    console.log(`${kernel}: ${elements} element(s), ${vertices} vertices`);
    expect(elements).toBeGreaterThan(0);
    expect(vertices).toBeGreaterThan(0);
  });
});
