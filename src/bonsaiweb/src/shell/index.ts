// This file was generated with the assistance of an AI coding tool.
//
// The shell: the GUI around a project, and what a plugin defines.
//
//   const shell = createShell( document.body, { ui, ribbon } );
//   const engine = await createEngine( shell.canvas );
//   const project = createProject( engine );
//   attachUndo( project );
//   await showProject( shell, project, { plugins: [ counts ] } );

export { confirmDiscard, runAction, saveOperation } from './actions.js';
export { definePanel, definePlugin } from './define.js';
export { collectDrop } from './drop.js';
export { panelVisible, requestPanel, togglePanel } from './panels.js';
export { BUILT_IN_PANELS } from './panels/index.js';
export { pluginCurrent, pluginSaved, setPluginCurrent, setPluginSaved } from './plugin-data.js';
export { reportFailure, runFromUi } from './report.js';
export { setWorkMode } from './ribbon.js';
export { createShell, destroyShell, showProject } from './shell.js';
export type { ShowOptions } from './shell.js';
export type * from './types.js';
