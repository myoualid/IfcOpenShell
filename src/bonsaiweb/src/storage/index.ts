// This file was generated with the assistance of an AI coding tool.

/**
 * Storage, for a page that saves: the project as files, where they go,
 * autosave, and the .ifcview cache.
 *
 * Import it from `@aeco-dev/bonsaiweb/storage`.
 *
 * @module storage
 */

export { autosave } from './autosave.js';
export { saveProjectZip, writeProject } from './save.js';
export type { ProjectFiles } from './save.js';
export type { ZipFile } from '../project/files/zip.js';
export { download, downloadStorage, fileSystemStorage, opfsStorage, pickFile } from './storages.js';
export type { FileSystemStorage, OpfsStorage, Storage } from './storages.js';
export { opfsViewCache } from './view-cache.js';
