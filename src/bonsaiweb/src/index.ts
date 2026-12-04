// This file was generated with the assistance of an AI coding tool.
//
// Bonsai Web: an IFC viewer as plain data and functions.
//
//   import { createEngine, createProject, loadModel, setColor } from '@aeco-dev/bonsaiweb';
//
//   const engine = await createEngine( container );
//   const project = createProject( engine );
//   await loadModel( project, file );
//   await setColor( project, undefined, '#d04040' );
//
// This entry holds the project, the engine and the three domains: model,
// object and view. A bundler keeps only the functions a page imports. Undo,
// storage, the catalog, the IFC helpers and the shell are their own
// entries, and the IFC library loads only when a file opens.

export * from './project/index.js';
export { createEngine, destroyEngine, drawn, findLive, liveFile, markEdited, settled, SNAPSHOT_SIZES } from './engine/index.js';
export type { Engine, EngineOptions, Ids, MeasureReadout, NamedBytes, ObjectRef, ViewerApi, ViewerCamera, ViewerPick, ViewerTransform } from './engine/index.js';
export * from './model/index.js';
export * from './object/index.js';
export * from './view/index.js';
