// This file was generated with the assistance of an AI coding tool.

/**
 * Make and stop the engine: the viewer and the convert worker of a page.
 * Get the live IFC file of a model.
 *
 * Import it from `@aeco-dev/bonsaiweb`.
 *
 * @module engine
 */

export { findEntity, liveFile } from './live.js';
export { createEngine, destroyEngine, whenSettled } from './engine.js';
export { SNAPSHOT_SIZES } from './types.js';
export type { Engine, EngineOptions, Ids, NamedBytes, ViewCache } from './types.js';
export type { MeasureSegment, ViewerCamera, ViewerTransform } from './viewer-api.js';
