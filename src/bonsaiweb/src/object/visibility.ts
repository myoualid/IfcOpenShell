// This file was generated with the assistance of an AI coding tool.
//
// Which objects are visible, and their colours. The context keeps both by
// GlobalId (context.objects); the viewer follows. Each function
// resolves once the change is on screen.

import { asList, guidsByModelOf, modelIds } from '../engine/access.js';
import { whenSettled } from '../engine/engine.js';
import type { Ids } from '../engine/types.js';
import { bonsaiError } from '../context/errors.js';
import { clearColors, isolateObjects, setAllObjectsVisible, setObjectsColor, setObjectsVisible } from './state.js';
import { update } from '../context/context.js';
import type { Context } from '../context/types.js';
import { defineOperation, needsViewer } from '../context/operation.js';

const done = ( context: Context ): Promise<void> => ( context.engine ? whenSettled( context.engine ) : Promise.resolve() );

// The GlobalIds by model of the ids given.
async function guidsOf( context: Context, ids: Ids ): Promise<Map<string, string[]>> {

	const targets = asList( ids );
	if ( ! targets.length ) throw bonsaiError( 'INVALID_ARGUMENT', 'no ids and nothing selected' );
	const guids = await guidsByModelOf( context, targets );
	if ( ! guids.size ) throw bonsaiError( 'NOT_FOUND', 'those objects belong to no model of the context' );
	return guids;

}

/** Hides objects, or shows them with hidden false. Without ids, the selection. */
export const setHidden = /* @__PURE__ */ defineOperation( {
	id: 'setHidden',
	label: 'Hide Objects',
	undoable: true,
	available: needsViewer,
	run: async ( context: Context, ids: Ids = context.selection, hidden = true ): Promise<void> => {

		const guids = await guidsOf( context, ids );
		update( context, ( draft ) => setObjectsVisible( draft, guids, ! hidden ) );
		await done( context );

	},
} );

/** Every object visible again. Models hidden in the context stay hidden. */
export const showAll = /* @__PURE__ */ defineOperation( {
	id: 'showAll',
	label: 'Show All',
	undoable: true,
	available: needsViewer,
	run: async ( context: Context ): Promise<void> => {

		update( context, ( draft ) => setAllObjectsVisible( draft, modelIds( context ), true ) );
		await done( context );

	},
} );

/** Hides every element of every model. One revision. */
export const hideAll = /* @__PURE__ */ defineOperation( {
	id: 'hideAll',
	label: 'Hide All',
	undoable: true,
	available: needsViewer,
	run: async ( context: Context ): Promise<void> => {

		update( context, ( draft ) => setAllObjectsVisible( draft, modelIds( context ), false ) );
		await done( context );

	},
} );

/** Hides everything except these objects. Without ids, the selection. */
export const isolate = /* @__PURE__ */ defineOperation( {
	id: 'isolate',
	label: 'Isolate',
	undoable: true,
	available: needsViewer,
	run: async ( context: Context, ids: Ids = context.selection ): Promise<void> => {

		const guids = await guidsOf( context, ids );
		update( context, ( draft ) => isolateObjects( draft, modelIds( context ), guids ) );
		await done( context );

	},
} );

/** Paints objects with one colour (#rrggbb). Without ids, the selection. */
export const setColor = /* @__PURE__ */ defineOperation( {
	id: 'setColor',
	label: 'Set Color',
	undoable: true,
	available: needsViewer,
	run: async ( context: Context, color: string, ids: Ids = context.selection ): Promise<void> => {

		const guids = await guidsOf( context, ids );
		update( context, ( draft ) => setObjectsColor( draft, guids, color ) );
		await done( context );

	},
} );

/** Removes every colour setColor gave. */
export const clearStyle = /* @__PURE__ */ defineOperation( {
	id: 'clearStyle',
	label: 'Clear Colors',
	undoable: true,
	run: async ( context: Context ): Promise<void> => {

		update( context, ( draft ) => clearColors( draft ) );
		await done( context );

	},
} );
