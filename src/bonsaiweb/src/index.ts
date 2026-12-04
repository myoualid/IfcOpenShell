// This file was generated with the assistance of an AI coding tool.
//
// Bonsai Web: an IFC viewer as plain data and functions.
//
//   import { createEngine, createProject, addModel, loadIfc, fitView } from '@aeco-dev/bonsaiweb';
//
//   const engine = await createEngine( container );
//   const project = createProject( engine );
//   addModel( project, await loadIfc( engine, file ) );
//   fitView( project );
//
// This entry holds the project, the engine, and the model and view domains.
// Every other domain, undo, storage, the catalog, the IFC helpers and the
// shell are their own entries: a page pays only for what it imports.

export * from './project/index.js';
export { createEngine, destroyEngine, drawn, findLive, liveFile, markEdited, settled, SNAPSHOT_SIZES } from './engine/index.js';
export type { Engine, EngineOptions, Ids, MeasureReadout, NamedBytes, ObjectRef, ViewerApi, ViewerCamera, ViewerPick, ViewerTransform } from './engine/index.js';
export * from './model/index.js';
export * from './view/index.js';
