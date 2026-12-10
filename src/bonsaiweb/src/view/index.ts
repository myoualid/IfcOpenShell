// This file was generated with the assistance of an AI coding tool.

/**
 * The camera, the display (shading, clipping, overlays, snapshots), saved
 * views, measurement, units and the false origin.
 *
 * Import it from `@aeco-dev/bonsaiweb`.
 *
 * @module view
 */

export { fitAll, fitSelection, getCamera, lookFrom, setCamera } from './camera.js';
export type { CameraChange, Side } from './camera.js';
export { setClipping, setOverlay, setShading, snapshot } from './display.js';
export type { Clipping, Overlays, RenderMode, Shading, SnapshotOptions } from './display.js';
export { addMeasurePoint, clearMeasure, measureReadout, undoMeasurePoint } from './measure.js';
export type { MeasureReadout } from './measure.js';
export { pointerOf, setPointer } from './pointer.js';
export type { PointerMode } from './pointer.js';
export { setPreferences } from './preferences.js';
export type { NavPreset, Preferences } from './preferences.js';
export { setGeoreference, setUnits, setBackground } from './scene.js';
export type { Background } from './scene.js';
export { removeViewpoint, restoreViewpoint, saveViewpoint, setHomeViewpoint } from './viewpoints.js';
