// This file was generated with the assistance of an AI coding tool.

// The preferences.* operations.

import { Operation } from '../../core/operations.js';
import { BonsaiError } from '../../core/errors.js';

const NAV_PRESETS = Object.freeze( [ 'blender', 'rhino', 'revit', 'web' ] );

/**
 * @typedef {object} PreferencesSetArgs
 * @property {'blender'|'rhino'|'revit'|'web'} [navPreset] which mouse buttons orbit, pan and select: the program whose controls to copy
 * @property {object} [snapshot] The size and background that view.snapshot uses when it is called without options.
 * @property {'viewport'|'viewport2x'|'hd'|'uhd'|'uhd8k'} [snapshot.size] viewport is the size on screen; the others are in pixels
 * @property {boolean} [snapshot.transparent] true leaves the background clear
 */
class PreferencesSet extends Operation {

	static id = 'preferences.set';
	static label = 'Set Preferences';
	static description = 'Change the preferences of this session. Only the keys given change. Returns { navPreset, snapshot }.';

	/** @param {PreferencesSetArgs} args */
	poll( { navPreset, snapshot }, { tool } ) {

		if ( navPreset !== undefined && ! tool.Viewer.api() ) return 'the viewer is not ready';
		if ( navPreset !== undefined && ! NAV_PRESETS.includes( navPreset ) ) return `unknown preset "${ navPreset }"`;
		const size = snapshot?.size;
		return size === undefined || Boolean( tool.Viewer.snapshotSize( size ) ) || `unknown size "${ size }"`;

	}

	/** @param {PreferencesSetArgs} args */
	execute( { navPreset, snapshot }, { tool, state } ) {

		const changes = {};
		if ( navPreset !== undefined ) {

			tool.Viewer.api().setNavPreset( navPreset );
			changes.navPreset = navPreset;

		}

		if ( snapshot ) {

			const current = state.get().session.snapshot ?? { size: 'viewport', transparent: false };
			const next = { ...current, ...snapshot };
			if ( typeof next.transparent !== 'boolean' ) throw new BonsaiError( 'INVALID_ARGUMENT', 'snapshot.transparent is true or false' );
			changes.snapshot = next;

		}

		state.setSession( changes );
		const session = state.get().session;
		return { navPreset: session.navPreset, snapshot: session.snapshot };

	}

}

export default [ PreferencesSet ];
