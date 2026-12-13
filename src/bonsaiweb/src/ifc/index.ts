// This file was generated with the assistance of an AI coding tool.

/**
 * Read and edit IFC data: elements, property sets, the spatial tree,
 * georeferencing. It works on any IFC file, also in Node, with no engine.
 *
 * Import it from `@aeco-dev/bonsaiweb`.
 *
 * @module ifc
 */

export { appendType, assemblyTree, attributesOf, blankIfc, className, describeElement, displayName, editPset, georefOf, isSpatial, openIfc, projectLengthToMeters, psetsOf, psetValues, spatialElements, spatialTree, storeyOf, summarizeElement, summarizeFile } from './helpers.js';
export type { ElementDescription, ElementSummary, PropertyKind, PropertySpec, Row, RowSet } from './element.js';
export type { Assembly, FileSummary } from './file.js';
export type { Georef } from './georef.js';
export type { SpatialNode } from './spatial.js';
export type { Shape } from './stream.js';
