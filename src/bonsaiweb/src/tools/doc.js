// This file was generated with the assistance of an AI coding tool.

// The project document: the recipes that change one. Each takes the
// document first, inside state.updateDoc( ( doc ) => … ).

import {
	addView, blankDoc, clearColors, isolateObjects, setAllObjectsVisible, setObjectsColor, setObjectsVisible,
} from '../core/document.js';

export class Doc {

	// A blank document.
	static blank() {

		return blankDoc();

	}

	// Adds a named view; returns it.
	static addView( doc, name, camera ) {

		return addView( doc, name, camera );

	}

	// guids: Map of model id → GlobalIds.
	static setObjectsVisible( doc, guids, on ) {

		setObjectsVisible( doc, guids, on );

	}

	static setAllObjectsVisible( doc, modelIds, on ) {

		setAllObjectsVisible( doc, modelIds, on );

	}

	static isolateObjects( doc, modelIds, guids ) {

		isolateObjects( doc, modelIds, guids );

	}

	static setObjectsColor( doc, guids, color ) {

		setObjectsColor( doc, guids, color );

	}

	static clearColors( doc ) {

		clearColors( doc );

	}

}
