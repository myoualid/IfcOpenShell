// This file was generated with the assistance of an AI coding tool.
//
// The operations on the settings that the project saves: background, unit, false origin.
// One export for each operation, named after its id (scene.x is sceneX), so a
// bundler keeps only those a page uses.

import type { Background } from '../view/scene.js';
import type { FalseOrigin, Unit } from '../project/types.js';
import * as scenes from '../view/scene.js';
import { defineOperation } from './operation.js';

/**
 * Sets the background and the fog; the fog changes only the keys given.
 *
 * @category scene
 */
export const sceneSetBackground = /* @__PURE__ */ defineOperation( {
	id: 'scene.setBackground',
	label: 'Set Background',
	undoable: true,
	run: ( project, background: Background ) => scenes.setBackground( project, background ),
} );

/**
 * Sets the length unit of the federation.
 *
 * @category scene
 */
export const sceneSetUnits = /* @__PURE__ */ defineOperation( {
	id: 'scene.setUnits',
	label: 'Set Units',
	undoable: true,
	run: ( project, length: Partial<Unit> ) => scenes.setUnits( project, length ),
} );

/**
 * Moves the false origin that large coordinates are drawn relative to.
 *
 * @category scene
 */
export const sceneSetGeoreference = /* @__PURE__ */ defineOperation( {
	id: 'scene.setGeoreference',
	label: 'Set False Origin',
	undoable: true,
	run: ( project, origin: Partial<FalseOrigin> ) => scenes.setGeoreference( project, origin ),
} );
