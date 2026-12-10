// This file was generated with the assistance of an AI coding tool.
//
// The selection and the active object: context.current, which the viewer
// fills. These functions ask the viewer; the context follows.

import { asList, guidsByModelOf, loadIfcLayer, rowsOf, viewerOf } from '../engine/access.js';
import { publishPick, whenSettled } from '../engine/engine.js';
import type { Ids } from '../engine/types.js';
import { bonsaiError } from '../context/errors.js';
import { setObjectsVisible } from './state.js';
import { update } from '../context/context.js';
import type { Pick, Context } from '../context/types.js';
import { defineOperation, needsViewer } from '../context/operation.js';

/** How select() changes the selection: it sets it, adds to it, or removes from it. */
export type SelectMode = 'set' | 'add' | 'remove';

/** set replaces the selection (an empty list clears it), add adds, remove takes out. */
export const select = /* @__PURE__ */ defineOperation( {
	id: 'select',
	label: 'Select',
	available: needsViewer,
	run: ( context: Context, ids: Ids, mode: SelectMode = 'set' ): void => {

		const api = viewerOf( context );
		const list = asList( ids );
		if ( mode === 'add' ) api.addToSelection( list );
		else if ( mode === 'remove' ) api.removeFromSelection( list );
		else api.setSelection( list );

	},
} );

/** Selects every object, or none with `on` false. */
export const selectAll = /* @__PURE__ */ defineOperation( {
	id: 'selectAll',
	label: 'Select All',
	available: needsViewer,
	run: async ( context: Context, on = true ): Promise<void> => {

		const api = viewerOf( context );
		if ( ! on ) return void api.clearSelection();
		api.setSelection( ( await rowsOf( context ) ).map( ( row ) => row.objectId ) );

	},
} );

/** Selects every element of one IFC class of the live files: 'IfcWindow' or 'window'. */
export const selectByClass = /* @__PURE__ */ defineOperation( {
	id: 'selectByClass',
	label: 'Select By Class',
	available: needsViewer,
	run: async ( context: Context, ifcClass: string ): Promise<{ class: string, matched: number, selected: number }> => {

		const api = viewerOf( context );
		const { classesOf, className } = await loadIfcLayer();
		const name = className( ifcClass );
		if ( ! name ) throw bonsaiError( 'INVALID_ARGUMENT', 'an IFC class is required' );
		// the element table of the viewer has the class of each element: no live file is needed
		const rows = await api.getObjects();
		const classes = await classesOf( name, rows.flatMap( ( row ) => row.type ? [ row.type ] : [] ) );
		const found = rows.filter( ( row ) => row.objectId > 0 && row.type && classes.has( row.type ) );
		const ids = found.map( ( row ) => row.objectId );
		if ( ids.length ) api.setSelection( ids );
		return { class: name, matched: new Set( found.map( ( row ) => row.guid ) ).size, selected: ids.length };

	},
} );

/** Shows, selects and frames the element with this GlobalId. */
export const reveal = /* @__PURE__ */ defineOperation( {
	id: 'reveal',
	label: 'Reveal GlobalId',
	available: needsViewer,
	run: async ( context: Context, guid: string ): Promise<void> => {

		const api = viewerOf( context );
		const globalId = guid.trim();
		if ( ! globalId ) throw bonsaiError( 'INVALID_ARGUMENT', 'a GlobalId is required' );
		const rows = ( await rowsOf( context ) ).filter( ( row ) => row.guid === globalId );
		if ( ! rows.length ) throw bonsaiError( 'NOT_FOUND', `no element with GlobalId ${ globalId }` );
		const guids = await guidsByModelOf( context, [ globalId ] );
		if ( guids.size ) {

			update( context, ( draft ) => setObjectsVisible( draft, guids, true ) );
			await whenSettled( context.engine! );

		}

		api.setSelection( rows.map( ( row ) => row.objectId ) );
		api.frameSelection();

	},
} );

/**
 * Makes an element active, as a click would, without changing the
 * selection. The viewer fills in its name and class when the pick has none.
 */
export const setActive = /* @__PURE__ */ defineOperation( {
	id: 'setActive',
	label: 'Set Active Object',
	available: needsViewer,
	run: async ( context: Context, pick: Pick ): Promise<void> => {

		viewerOf( context );
		await publishPick( context.engine!, { ...pick } );

	},
} );

/** One element the viewer draws. */
export interface ObjectListRow {
	/** its GlobalId */
	guid: string;
	/** its Name */
	name?: string;
	/** its IFC class */
	type?: string;
	/** the model it belongs to, or null for a mesh of no model */
	modelId: string | null;
}

/**
 * The elements the viewer draws, once each; with hidden, only those hidden
 * now. Empty until a model is drawn, and with no viewer.
 */
export async function listObjects( context: Context, { hidden = false }: { hidden?: boolean } = {} ): Promise<ObjectListRow[]> {

	const rows = await rowsOf( context );
	const ids = hidden ? new Set( viewerOf( context ).getHidden() ) : null;
	const seen = new Set<string>();
	const out: ObjectListRow[] = [];
	for ( const { objectId, guid, name, type, modelId } of rows ) {

		if ( ! guid || seen.has( guid ) || ( ids && ! ids.has( objectId ) ) ) continue;
		seen.add( guid );
		out.push( { guid, modelId, ...( name ? { name } : {} ), ...( type ? { type } : {} ) } );

	}

	return out;

}
