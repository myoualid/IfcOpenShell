// This file was generated with the assistance of an AI coding tool.
//
// The preferences: the settings of the page, in context.

import { SNAPSHOT_SIZES } from '../engine/types.js';
import { viewerOf } from '../engine/access.js';
import { bonsaiError } from '../context/errors.js';
import { update } from '../context/context.js';
import type { Context } from '../context/types.js';
import { defineOperation } from '../context/operation.js';

/**
 * The mouse controls of the viewer: those of Blender, Rhino, Revit, a web
 * page, or a map (a left drag orbits, a left click selects, a right drag pans).
 */
export type NavPreset = 'blender' | 'rhino' | 'revit' | 'web' | 'map';

/** The preferences: the mouse preset and the snapshot settings. */
export interface Preferences {
	/**
	 * the program whose mouse controls the viewer copies: which buttons orbit,
	 * pan and select
	 */
	navPreset?: NavPreset;
	/**
	 * what snapshot() uses with no options. The size 'viewport' is the size on
	 * screen.
	 */
	snapshot?: { size?: string, transparent?: boolean };
}

/**
 * Changes the preferences that are given; the others stay. Returns the
 * preferences now.
 *
 * @param preferences - the mouse preset and the snapshot settings: only the keys given change
 *
 * @example
 * ```ts
 * import { createContext, createEngine, setPreferences } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 *
 * // the mouse works as in Revit; snapshot() makes 4K images on a transparent background
 * setPreferences( context, { navPreset: 'revit', snapshot: { size: 'uhd', transparent: true } } );
 * ```
 *
 * @function
 */
export const setPreferences = /* @__PURE__ */ defineOperation( {
	id: 'setPreferences',
	label: 'Set Preferences',
	run: ( context: Context, { navPreset, snapshot }: Preferences ): { navPreset: string | null, snapshot: { size: string, transparent: boolean } } => {

		const next = { ...context.snapshot, ...snapshot };
		if ( ! SNAPSHOT_SIZES[ next.size ] ) throw bonsaiError( 'INVALID_ARGUMENT', `unknown size "${ next.size }"` );
		if ( navPreset !== undefined ) viewerOf( context ).setNavPreset( navPreset );
		update( context, ( draft ) => {

			if ( navPreset !== undefined ) draft.navPreset = navPreset;
			if ( snapshot ) draft.snapshot = next;

		} );
		return { navPreset: context.navPreset, snapshot: context.snapshot };

	},
} );
