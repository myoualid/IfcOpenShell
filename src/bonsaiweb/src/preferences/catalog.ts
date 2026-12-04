// This file was generated with the assistance of an AI coding tool.
//
// The preferences.* operations: the catalog entries of the preferences domain.

import { defineOperation, p } from '../catalog/index.js';
import { NAV_PRESETS, setPreferences } from './index.js';

export default [
	defineOperation( {
		id: 'preferences.set',
		label: 'Set Preferences',
		description: 'Change the preferences of this page. Only the keys given change. Returns { navPreset, snapshot }.',
		params: {
			navPreset: p.enum( NAV_PRESETS ).optional().describe( 'which mouse buttons orbit, pan and select: the program whose controls to copy' ),
			snapshot: p.object( {
				size: p.enum( [ 'viewport', 'viewport2x', 'hd', 'uhd', 'uhd8k' ] ).optional().describe( 'viewport is the size on screen; the others are in pixels' ),
				transparent: p.boolean().optional().describe( 'true leaves the background clear' ),
			} ).optional().describe( 'the size and background that view.snapshot uses without options' ),
		},
		run: ( project, args ) => setPreferences( project, args ),
	} ),
];
