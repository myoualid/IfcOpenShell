// This file was generated with the assistance of an AI coding tool.
//
// What the rest of the library calls in the IFC layer. The engine loads
// this module by dynamic import (engine/access.ts), and so do the public
// helpers (helpers.ts): a page that opens no IFC file never downloads
// ifcopenshell.

export { attributesOf, describeElement, displayName, editPset, psetsOf, psetValues, storeyOf, summarizeElement } from './element.js';
export { assemblyTree, blankIfc, classesOf, className, summarizeFile } from './file.js';
export { georefOf, projectLengthToMeters } from './georef.js';
export { openIfc } from './runtime.js';
export { isSpatial, spatialElements, spatialTree } from './spatial.js';
export { streamShapes } from './stream.js';
