// This file was generated with the assistance of an AI coding tool.

/**
 * The shell: the GUI around a project, and what a plugin defines.
 *
 * ```ts
 * const shell = await createShell( document.body, { ui, ribbon } );
 * const engine = await createEngine( shell.canvas );
 * const project = createProject( engine );
 * attachUndo( project );
 * await showProject( shell, project, { plugins: [ counts ] } );
 * ```
 *
 * Import it from `@aeco-dev/bonsaiweb`. The gui code loads in the first
 * createShell(), each panel when it mounts.
 *
 * @module shell
 */

export { runAction } from './actions.js';
export { definePanel, definePlugin, pluginCurrent, pluginSaved, setPluginCurrent, setPluginSaved } from './plugins.js';
export { createShell, showProject } from './load.js';
export { BUILT_IN_PANELS } from './panels/index.js';
export { destroyShell, panelVisible, requestPanel, setWorkMode, togglePanel } from './state.js';
export type * from './types.js';
