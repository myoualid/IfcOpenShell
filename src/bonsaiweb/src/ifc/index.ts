// This file was generated with the assistance of an AI coding tool.

/**
 * Read and write the IFC data of a live file: elements, property sets, the
 * spatial tree, georeferencing. The only code that imports ifcopenshell.
 *
 * Import it from `@aeco-dev/bonsaiweb/ifc`.
 *
 * @module ifc
 */

export { attributesOf, describeElement, displayName, editPset, psetsOf, psetValues, storeyOf, summarizeElement } from './element.js';
export type { ElementDescription, ElementSummary, PropertyKind, PropertySpec, Row, RowSet } from './element.js';
export { assemblyTree, blankIfc, className, summarizeFile } from './file.js';
export type { Assembly, FileSummary } from './file.js';
export { georefOf, projectLengthToMeters } from './georef.js';
export type { Georef } from './georef.js';
export { openIfc } from './runtime.js';
export { isSpatial, spatialElements, spatialTree } from './spatial.js';
export type { SpatialNode } from './spatial.js';
export type { Shape } from './stream.js';
