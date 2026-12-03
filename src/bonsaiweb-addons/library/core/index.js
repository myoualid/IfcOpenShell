// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later
//
// IFC Library Editor core: headless, isomorphic (node and browser). Bonsai Web's
// bim.library module, the ifclib CLI and custom UIs all sit on this.
//
//   import { LibraryDocument } from './addons/dist/library/ifc-library.js';
//   const doc = await LibraryDocument.open( ifcText, 'library.ifc' );
//   const { types } = await doc.run( 'overview' );

export { LibraryDocument } from './document.js';
export { changedProducts } from './changes.js';
export { COMMANDS, run, operatorId, overview, exportJson } from './commands.js';
export { init, openIfc, createLibraryFile, detectSchema, schemaOf, serialise } from './runtime.js';
export { CONTEXT_KEYS, LEVELS_OF_DETAIL } from './contexts.js';
export { PROFILE_CLASSES, CATALOGUE, profileOutline } from './profiles.js';
export { parseObj, parseStl } from './geometry.js';
export { evaluateDefinition, flexTest, fromEquipment, catalogueToCsv, csvToCatalogue } from './parametric.js';
export { evaluate, resolve } from './expression.js';
export { unitScale } from './units.js';

export * as assets from './assets.js';
export * as geometry from './geometry.js';
export * as materials from './materials.js';
export * as parametric from './parametric.js';
export * as profiles from './profiles.js';
export * as types from './types.js';
export * as validation from './validate.js';
export * as diff from './diff.js';
