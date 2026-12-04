// This file was generated with the assistance of an AI coding tool.
//
// Bonsai Web: a browser BIM library of plain data and functions. The one
// entry of the package. It has no side effects, so a bundler keeps only
// what a page imports; ifcopenshell, the GUI and zip code load the first
// time a page uses them.
//
//   import { addModel, createEngine, createProject, loadIfc, setColor } from '@aeco-dev/bonsaiweb';
//
//   const engine = await createEngine( container );
//   const project = createProject( engine );
//   addModel( project, await loadIfc( engine, file ) );
//   await setColor( project, undefined, '#d04040' );

export * from './project/index.js';
export * from './engine/index.js';
export * from './model/index.js';
export * from './object/index.js';
export * from './view/index.js';
export * from './undo/index.js';
export * from './storage/index.js';
export * from './operations/index.js';
export * from './ifc/index.js';
export * from './shell/index.js';
export * from './testing/index.js';
