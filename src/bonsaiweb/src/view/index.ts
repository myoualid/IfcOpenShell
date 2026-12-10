// This file was generated with the assistance of an AI coding tool.

/**
 * The view domain: the camera, what the viewport draws, the named views,
 * the scene settings (background, unit, false origin), what a click does,
 * the measurement and the preferences of the page.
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
