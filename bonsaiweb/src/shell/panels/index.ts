// This file was generated with the assistance of an AI coding tool.
//
// The built-in panels, in the order they mount. showContext() mounts them
// unless the page gives its own list. Each one loads when it mounts.

import type { PanelLoader } from '../types.js';

/**
 * The panels of the shell, in the order they mount: context, settings,
 * display, survey, spatial tree, properties, viewer tools, shading. Give
 * showContext() a list of your own to leave some out.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, createShell, showContext, BUILT_IN_PANELS } from '@aeco-dev/bonsaiweb';
 *
 * // the default panels: federation, settings, display, georeferencing, spatial, properties, viewer tools, shading
 * const shell = await createShell( document.body );
 * await showContext( shell, createContext( await createEngine( shell.canvas, { assets: '/bonsai/' } ) ), { panels: BUILT_IN_PANELS } );
 * ```
 */
export const BUILT_IN_PANELS: readonly PanelLoader[] = /* @__PURE__ */ Object.freeze( [
	() => import( './federation.js' ),
	() => import( './settings.js' ),
	() => import( './display.js' ),
	() => import( './survey.js' ),
	() => import( './spatial.js' ),
	() => import( './properties.js' ),
	() => import( './viewer-tools.js' ),
	() => import( './shading.js' ),
	() => import( './history.js' ),
] );
