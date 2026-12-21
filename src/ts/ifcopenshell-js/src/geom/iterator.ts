import { IfcOpenshellGeomIterator } from '@ifcopenshell/wasm/api';
import type { File } from '../file.js';
import { IfcOpenShellError, nativeModule } from '../init.js';
import type { Settings } from './settings.js';

/** Entity ids or IFC type names, matching the native include/exclude filters. */
export type IteratorFilter = number[] | string[];

/** Optional native iterator configuration. */
export interface IteratorOptions {
  numThreads?: number;
  include?: IteratorFilter;
  exclude?: IteratorFilter;
  geometryLibrary?: string;
}

/**
 * Refuse geometry on a lazily opened file. A lazy open is for reading and
 * editing large files; geometry needs a full parse.
 */
export function refuseLazyFile(file: File): void {
  if (file.lazyLoading()) {
    throw new IfcOpenShellError('Geometry needs a full parse: open the file without { lazy: true }');
  }
}

/** Synchronous native iterator. Load schema, mapping and kernel plugins before construction. */
export class Iterator extends IfcOpenshellGeomIterator {
  private readonly sourceFile: File;

  constructor(
    readonly settings: Settings,
    file: File,
    options: IteratorOptions = {},
  ) {
    refuseLazyFile(file);
    const { numThreads = 1, include, exclude, geometryLibrary = 'opencascade' } = options;
    if (include !== undefined && exclude !== undefined) {
      throw new IfcOpenShellError('Specify either include or exclude, not both');
    }
    const geom = nativeModule().geom;
    const filter = include ?? exclude;
    const handle = filter === undefined
      ? geom.createIterator(geometryLibrary, settings, file, numThreads)
      : filter.every(value => typeof value === 'number')
        ? geom.createIteratorWithIncludeExcludeId(geometryLibrary, settings, file, filter as number[], include !== undefined, numThreads)
        : geom.createIteratorWithIncludeExclude(geometryLibrary, settings, file, filter as string[], include !== undefined, numThreads);
    if (!handle || handle.ptr === 0) throw new IfcOpenShellError('Failed to create iterator');
    super(handle);
    this.sourceFile = file;
  }
}
