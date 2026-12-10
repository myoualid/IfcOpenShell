// This file was generated with the assistance of an AI coding tool.
//
// The preferences: the settings of the page, in context.

import { SNAPSHOT_SIZES } from '../engine/types.js';
import { viewerOf } from '../engine/access.js';
import { bonsaiError } from '../context/errors.js';
import { update } from '../context/context.js';
import type { Context } from '../context/types.js';
import { defineOperation } from '../context/operation.js';

/** The mouse controls of the viewer: those of Blender, Rhino, Revit, or a web map. */
export type NavPreset = 'blender' | 'rhino' | 'revit' | 'web';

/** The preferences: the mouse preset and the snapshot settings. */
export interface Preferences {
	/** which mouse buttons orbit, pan and select: the program whose controls to copy */
	navPreset?: NavPreset;
	/** what snapshot() uses without options: viewport is the size on screen */
	snapshot?: { size?: string, transparent?: boolean };
}

/** Changes the keys given. Returns the preferences now. */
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
