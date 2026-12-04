// This file was generated with the assistance of an AI coding tool.
//
// The preferences of the page, which the project does not save.
// One export for each operation, named after its id (preferences.x is preferencesX), so a
// bundler keeps only those a page uses.

import type { Preferences } from '../view/preferences.js';
import * as settings from '../view/preferences.js';
import { defineOperation } from './operation.js';

/**
 * Changes the preferences. Only the keys given change.
 *
 * @category preferences
 */
export const preferencesSet = /* @__PURE__ */ defineOperation( {
	id: 'preferences.set',
	label: 'Set Preferences',
	run: ( project, change: Preferences ) => settings.setPreferences( project, change ),
} );
