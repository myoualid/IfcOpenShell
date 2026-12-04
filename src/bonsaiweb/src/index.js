// This file was generated with the assistance of an AI coding tool.

// @aeco-dev/bonsaiweb: the headless library.
//
//   import { createBonsai } from '@aeco-dev/bonsaiweb';
//   const bonsai = await createBonsai( { container: document.body } );
//   await bonsai.ops.run( 'model.load', { source: file } );
//
// Everything stateful hangs from the session. What is exported here is
// classes and helpers: importing them twice is harmless.

// Each name here is a promise to the users of the package: tests/exports.test.mjs
// holds the list. What only the library needs stays in its own file.

export { Bonsai, createBonsai } from './session.js';
export { Operation, typed } from './core/operations.js';
export { BonsaiError, ERROR_CODES } from './core/errors.js';
export { definePlugin, loadPlugins } from './core/plugins.js';
export { parseIfcfed, textOf } from './formats/ifcfed.js';
export { basename, isProjectPath, sidecarPath } from './core/paths.js';
export { autosave, download, downloadStorage, fileSystemStorage, opfsStorage, pickFile } from './core/storage.js';
export * as tool from './tools/index.js';
