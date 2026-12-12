// This file was generated with the assistance of an AI coding tool.

/**
 * Save the context, pick files, autosave, and keep the converted geometry
 * in a cache.
 *
 * Import it from `@aeco-dev/bonsaiweb`.
 *
 * @module storage
 */

export { autosave } from './autosave.js';
export { saveContextZip, writeContext } from './save.js';
export type { ContextFiles } from './save.js';
export type { ZipFile } from '../context/files/zip.js';
export { download, downloadStorage, fileSystemStorage, opfsStorage, pickFile, recoveryCopies } from './storages.js';
export type { FileSystemStorage, OpfsStorage, RecoveryCopy, Storage } from './storages.js';
export { opfsViewCache } from './view-cache.js';
