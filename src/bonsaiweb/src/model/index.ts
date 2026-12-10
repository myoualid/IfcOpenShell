// This file was generated with the assistance of an AI coding tool.

/**
 * The model domain: load models and projects, and manage the models of a
 * context.
 *
 * Import it from `@aeco-dev/bonsaiweb`.
 *
 * @module model
 */

export { addModel, fetchFile, loadIfc, loadModel, loadView, newModel } from './load.js';
export type { LoadedFiles, LoadIfcOptions, Opened } from './load.js';
export { addGroup, exportModel, listModels, removeGroup, removeModel, renameModel, setGroupHidden, setModelGroup, setModelHidden, setModelTransform } from './models.js';
export type { ExportFormat, ModelListRow } from './models.js';
export { clearContext, describeContext, openContext } from './context.js';
export type { ModelSummary, OpenOptions, ContextDescription } from './context.js';
