// This file was generated with the assistance of an AI coding tool.

// bonsai.context: what is current in this session and is never saved: the
// selection, the loaded models, what the viewer has on. What a project
// saves is bonsai.state (core/state.js).
//
//   bonsai.context.get().selection
//   bonsai.context.set( { selection: ids } );
//   const off = bonsai.context.subscribe( ( context ) => context.selection, ( ids ) => … );

import { Watched } from './state.js';

// The context of a new Bonsai. A key that is not here is not in the
// context: tests/layers.test.mjs checks that the code reads no other.
export function blankContext() {

	return {
		// true once the viewer and ifcopenshell are up (Bonsai.start)
		ready: false,
		// the selected viewer objectIds (tool.Viewer)
		selection: [],
		// the active object: { objectId?, guid, modelId, name?, type? } (tool.Viewer)
		active: null,
		// what the viewer has on: { fly, section, grid, ortho, … }, or null before it is up (tool.Viewer)
		viewerFlags: null,
		// the mouse preset of the viewer (tool.Viewer, preferences.set)
		navPreset: null,
		// the size and background of view.snapshot (preferences.set)
		snapshot: { size: 'viewport', transparent: false },
		// one record per loaded model (tool.Models)
		models: [],
		// the number of steps on each undo stack (bonsai.ops)
		history: { undo: 0, redo: 0 },
		// the measurement (tool.Measure), or null
		measure: null,
		// plugin id → its working state (bonsai.plugins.context( id ))
		plugins: {},
		// what the last save or open wrote: the state revision and each model's (tool.Federation)
		saved: { revision: 0, models: {} },
	};

}

export class Context extends Watched {

	constructor() {

		super( blankContext() );

	}

	// Shallow merge.
	set( patch ) {

		if ( Object.keys( patch ).every( ( key ) => this._value[ key ] === patch[ key ] ) ) return;
		this._commit( { ...this._value, ...patch } );

	}

}
