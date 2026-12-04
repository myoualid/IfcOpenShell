// This file was generated with the assistance of an AI coding tool.
//
// The current branch of a project: what is current and never written. A
// key that is not here is not in it.

import type { Current, LoadedModel } from './types.js';

export function blankCurrent(): Current {

	return {
		selection: [],
		active: null,
		viewerFlags: null,
		navPreset: null,
		snapshot: { size: 'viewport', transparent: false },
		models: [],
		measure: null,
		undo: { undo: 0, redo: 0 },
		plugins: {},
		lastSave: { revision: 0, models: {} },
	};

}

/** The loaded model with this id, or null. */
export function loadedModel( current: Current, modelId: string ): LoadedModel | null {

	return current.models.find( ( model ) => model.id === modelId ) ?? null;

}
