// This file was generated with the assistance of an AI coding tool.

/**
 * Read and write the IFC data of a live file: elements, property sets, the
 * spatial tree, georeferencing. The only code that imports ifcopenshell.
 *
 * Import it from `@aeco-dev/bonsaiweb/ifc`.
 *
 * @module ifc
 */

export { assemblyTree, attributesOf, blankIfc, className, describeElement, displayName, editPset, georefOf, isSpatial, openIfc, projectLengthToMeters, psetsOf, psetValues, spatialElements, spatialTree, storeyOf, summarizeElement, summarizeFile } from './helpers.js';
export type { ElementDescription, ElementSummary, PropertyKind, PropertySpec, Row, RowSet } from './element.js';
export type { Assembly, FileSummary } from './file.js';
export type { Georef } from './georef.js';
export type { SpatialNode } from './spatial.js';
export type { Shape } from './stream.js';
