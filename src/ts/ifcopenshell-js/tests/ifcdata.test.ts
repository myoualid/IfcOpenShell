// This file was generated with the assistance of an AI coding tool.

/** An .ifcdata opened with the `format/ifcdata` plugin, against the .ifc that it was made of. */

import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import * as ifcopenshell from 'ifcopenshell';
import { Iterator, Settings } from 'ifcopenshell/geom';
import { createInstance, wasmAvailable } from './_helper.js';

const ifcdata = readFileSync(new URL('./files/project0-openings.ifcdata', import.meta.url));
const ifc = readFileSync(new URL('../../../bonsai/docs/tutorials/files/project0-openings.ifc', import.meta.url));

// A build has the plugin only with WITH_IFCDATA.
const plugin = join('plugins', 'ifcopenshell_parse_format_ifcdata.wasm');
const available = wasmAvailable && existsSync(resolve(process.env.IFCOPENSHELL_WASM_DIR!, plugin));

(available ? describe : describe.skip)('.ifcdata', () => {
  let runtime: ifcopenshell.IfcOpenShell;
  beforeAll(async () => {
    runtime = await createInstance();
    await runtime.loadPlugin('schema', 'ifc4');
  });

  it('needs its plugin', async () => {
    expect(() => ifcopenshell.open(ifcdata, 'model.ifcdata')).toThrow();
    await runtime.loadPlugin('format', 'ifcdata');
    expect(runtime.loadedPlugins()).toContain('format:ifcdata');
  });

  it.each([false, true])('has what the .ifc has, with lazy: %s', lazy => {
    using a = ifcopenshell.open(ifc);
    using b = ifcopenshell.open(ifcdata, 'model.ifcdata', { lazy });
    expect(b.lazyLoading()).toBe(lazy);
    expect(b.schema()).toBe('IFC4');
    expect(b.ids).toEqual(a.ids);
    for (const id of a.ids) {
      expect(b.byId(id).toString()).toBe(a.byId(id).toString());
      expect([...b.getInverse(b.byId(id))].map(one => one.id())).toEqual([...a.getInverse(a.byId(id))].map(one => one.id()));
    }
    const [wall] = a.byType('IfcWall');
    expect(b.byGuid(wall!.GlobalId).id()).toBe(wall!.id());
    expect(b.toString()).toBe(a.toString());
  });

  it('has the geometry that the .ifc has', async () => {
    await runtime.loadPlugin('mapping', 'ifc4');
    await runtime.loadPlugin('kernel', 'manifold');
    const shapes = (file: ifcopenshell.File) => {
      using iterator = new Iterator(new Settings(), file, { geometryLibrary: 'manifold' });
      const all: [number, number[]][] = [];
      if (iterator.initialize()) {
        do {
          const shape = iterator.get()!;
          all.push([shape.id(), [...shape.asTriangulationElement()!.geometry().vertsBuffer(Float64Array)]]);
        } while (iterator.next());
      }
      return all.sort((a, b) => a[0] - b[0]);
    };
    using a = ifcopenshell.open(ifc);
    using b = ifcopenshell.open(ifcdata);
    const expected = shapes(a);
    expect(expected.length).toBeGreaterThan(0);
    expect(shapes(b)).toEqual(expected);
  });

  it('changes in memory, and is recognised by its bytes', () => {
    using file = ifcopenshell.open(ifcdata);
    const [wall] = file.byType('IfcWall');
    wall!.Name = 'Renamed é';
    file.remove(file.byType('IfcWindow')[0]!);
    using again = ifcopenshell.File.fromString(file.toString());
    expect(again.byId(wall!.id()).Name).toBe('Renamed é');
    expect(again.byType('IfcWindow').length).toBe(file.byType('IfcWindow').length);
  });

  it('is refused if it is not whole', () => {
    expect(() => ifcopenshell.open(ifcdata.subarray(0, 5000), 'model.ifcdata')).toThrow();
  });
});
