// This file was generated with the assistance of an AI coding tool.

/**
 * The optional app around the viewer: the ribbon and the panels. Make your
 * own panels and plugins.
 *
 * Import it from `@aeco-dev/bonsaiweb`. The gui code loads in the first
 * createShell(), each panel when it mounts.
 *
 * @module shell
 */

export { runAction } from './actions.js';
export { definePanel, definePlugin, pluginData, setPluginData } from './plugins.js';
export { createShell, showContext } from './load.js';
export { defaultRibbon } from './default-ribbon.js';
export { BUILT_IN_PANELS } from './panels/index.js';
export { destroyShell, panelVisible, requestPanel, setWorkMode, togglePanel } from './state.js';
export type * from './types.js';
