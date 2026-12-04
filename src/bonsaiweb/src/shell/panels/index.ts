// This file was generated with the assistance of an AI coding tool.
//
// The built-in panels, in the order they mount. showProject() mounts them
// unless the page gives its own list. Each one loads when it mounts.

import type { PanelLoader } from '../types.js';

/**
 * The panels of the shell, in the order they mount: project, settings,
 * survey, spatial tree, properties, viewer tools, shading. Give
 * showProject() a list of your own to leave some out.
 */
export const BUILT_IN_PANELS: readonly PanelLoader[] = /* @__PURE__ */ Object.freeze( [
	() => import( './project.js' ),
	() => import( './settings.js' ),
	() => import( './survey.js' ),
	() => import( './spatial.js' ),
	() => import( './properties.js' ),
	() => import( './viewer-tools.js' ),
	() => import( './shading.js' ),
] );
