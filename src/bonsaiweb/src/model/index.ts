// This file was generated with the assistance of an AI coding tool.

/**
 * The model domain: load models and projects, and manage the models of a
 * project.
 *
 * Import it from `@aeco-dev/bonsaiweb`.
 *
 * @module model
 */

export { addModel, fetchFile, loadIfc, loadModel, loadView, newModel } from './load.js';
export type { LoadedFiles, LoadIfcOptions, Opened } from './load.js';
export { addGroup, exportModel, listModels, removeGroup, removeModel, renameModel, setGroupHidden, setModelGroup, setModelHidden, setModelTransform } from './models.js';
export type { ExportFormat, ModelListRow } from './models.js';
export { clearProject, describeProject, openProject } from './project.js';
export type { ModelSummary, OpenOptions, ProjectDescription } from './project.js';
