// This file was generated with the assistance of an AI coding tool.

// @aeco-dev/bonsaiweb: the headless library.
//
//   import { createBonsai } from '@aeco-dev/bonsaiweb';
//   const bonsai = await createBonsai( { container: document.body } );
//   await bonsai.ops.run( 'model.load', { source: file } );
//
// Everything stateful hangs from the session. What is exported here is
// classes and pure helpers: importing them twice is harmless.

export { Bonsai, createBonsai } from './session.js';
export { initIfcOpenShell } from './runtime.js';
// argumentsOf, refusal and toBonsaiError are the steps of bonsai.ops.run that
// @aeco-dev/bonsaiweb/testing (testOperation) runs without a session.
export { Operation, argumentsOf, refusal, typed } from './core/operations.js';
export { BonsaiError, ERROR_CODES, toBonsaiError } from './core/errors.js';
export { definePlugin, loadPlugins } from './core/plugins.js';
export { EVENTS } from './core/events.js';
export { blankDoc, DOC_SCHEMA } from './core/document.js';
export { readProject, writeProject } from './formats/project.js';
export { parseIfcfed, serializeIfcfed, textOf } from './formats/ifcfed.js';
export { basename, isProjectPath, sidecarPath } from './core/paths.js';
export { autosave, download, downloadStorage, fileSystemStorage, opfsStorage, pickFile } from './storage/storage.js';
export * as tool from './tools/pure.js';
