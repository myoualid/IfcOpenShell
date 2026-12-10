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

/**
 * Hides objects, or shows them with `hidden` false. With no ids, it acts on the
 * selection.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, loadModel, selectByClass, setHidden } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * await selectByClass( context, 'IfcSlab' );
 * await setHidden( context );                                      // hide the selection
 * await setHidden( context, '2O2Fr$t4X7Zf8NOew3FLOH', false );     // show one element
 * ```
 *
 * @function
 */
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

/**
 * Shows every object again. Models that are hidden in the context stay hidden.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, hideAll, loadModel, showAll } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * await hideAll( context );
 * await showAll( context );   // every element of every model
 * ```
 *
 * @function
 */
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

/**
 * Hides every element of every model. It is one undo step.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, hideAll, loadModel, setHidden } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * await hideAll( context );
 * await setHidden( context, '2O2Fr$t4X7Zf8NOew3FLOH', false );   // then show only this element
 * ```
 *
 * @function
 */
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

/**
 * Hides everything except these objects. With no ids, it acts on the selection.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, isolate, loadModel, selectByClass } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * await selectByClass( context, 'IfcDoor' );
 * await isolate( context );   // show the selection, hide all other elements
 * ```
 *
 * @function
 */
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

/**
 * Paints objects with one colour (#rrggbb). With no ids, it acts on the
 * selection.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, loadModel, selectByClass, setColor } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * await selectByClass( context, 'IfcWall' );
 * await setColor( context, '#d04040' );                              // the selection
 * await setColor( context, '#40a040', '2O2Fr$t4X7Zf8NOew3FLOH' );    // one element
 * ```
 *
 * @function
 */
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

/**
 * Removes every colour that setColor() gave.
 *
 * @example
 * ```ts
 * import { clearStyle, createContext, createEngine, loadModel, setColor } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * await setColor( context, '#d04040', '2O2Fr$t4X7Zf8NOew3FLOH' );
 * await clearStyle( context );   // every element has the colour of its file again
 * ```
 *
 * @function
 */
export const clearStyle = /* @__PURE__ */ defineOperation( {
	id: 'clearStyle',
	label: 'Clear Colors',
	undoable: true,
	run: async ( context: Context ): Promise<void> => {

		update( context, ( draft ) => clearColors( draft ) );
		await done( context );

	},
} );
