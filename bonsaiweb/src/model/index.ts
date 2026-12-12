// This file was generated with the assistance of an AI coding tool.

/**
 * Load, add, hide, place, group, export and remove models. Open and clear
 * a context.
 *
 * Import it from `@aeco-dev/bonsaiweb`.
 *
 * @module model
 */

export { addModel, closeLiveFile, fetchFile, loadIfc, loadModel, loadView, newModel, openLiveFile } from './load.js';
export type { LoadedFiles, LoadIfcOptions, Opened } from './load.js';
export { addGroup, exportModel, listModels, removeGroup, removeModel, renameModel, setGroupHidden, setModelGroup, setModelHidden, setModelTransform } from './models.js';
export type { ExportFormat, ModelListRow } from './models.js';
export { clearContext, describeContext, openContext, readContextData } from './open.js';
export type { ModelSummary, OpenOptions, ContextDescription } from './open.js';
