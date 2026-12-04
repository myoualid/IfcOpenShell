// This file was generated with the assistance of an AI coding tool.
//
// The selection and the active object: project.current, which the viewer
// fills. These functions ask the viewer; the project follows.
//
//   select( project, [ guid ] );
//   await selectByClass( project, 'IfcWindow' );   // { class, matched, selected }
//   await reveal( project, guid );

import { asList, guidsByModelOf, loadIfcLayer, objectIdsOfModel, rowsOf, viewerOf } from '../engine/access.js';
import { publishPick, whenSettled } from '../engine/engine.js';
import type { Ids } from '../engine/access.js';
import { bonsaiError } from '../project/errors.js';
import { setObjectsVisible } from '../project/saved.js';
import { update } from '../project/project.js';
import type { Pick, Project } from '../project/types.js';

/** How select() changes the selection: it sets it, adds to it, or removes from it. */
export type SelectMode = 'set' | 'add' | 'remove';

/** set replaces the selection (an empty list clears it), add adds, remove takes out. */
export function select( project: Project, ids: Ids, mode: SelectMode = 'set' ): void {

	const api = viewerOf( project );
	const list = asList( ids );
	if ( mode === 'add' ) api.addToSelection( list );
	else if ( mode === 'remove' ) api.removeFromSelection( list );
	else if ( mode === 'set' ) api.setSelection( list );
	else throw bonsaiError( 'INVALID_ARGUMENT', `unknown mode "${ String( mode ) }"` );

}

/** Selects every object, or none with `on` false. */
export async function selectAll( project: Project, on = true ): Promise<void> {

	const api = viewerOf( project );
	if ( ! on ) return void api.clearSelection();
	api.setSelection( ( await rowsOf( project ) ).map( ( row ) => row.objectId ) );

}

/** Selects every element of one IFC class of the live files: 'IfcWindow' or 'window'. */
export async function selectByClass( project: Project, ifcClass: string ): Promise<{ class: string, matched: number, selected: number }> {

	const api = viewerOf( project );
	const { className } = await loadIfcLayer();
	const name = className( ifcClass );
	if ( ! name ) throw bonsaiError( 'INVALID_ARGUMENT', 'an IFC class is required' );
	const ids: number[] = [];
	let matched = 0;
	for ( const model of project.engine!.models.values() ) {

		if ( ! model.file ) continue;
		const guids = model.file.byType( name ).map( ( entity ) => entity.get( 'GlobalId' ) ).filter( ( guid ): guid is string => typeof guid === 'string' && !! guid );
		matched += guids.length;
		ids.push( ...await objectIdsOfModel( project, model.modelId, guids ) );

	}

	if ( ids.length ) api.setSelection( ids );
	return { class: name, matched, selected: ids.length };

}

/** Shows, selects and frames the element with this GlobalId. */
export async function reveal( project: Project, guid: string ): Promise<void> {

	const api = viewerOf( project );
	const globalId = String( guid ?? '' ).trim();
	if ( ! globalId ) throw bonsaiError( 'INVALID_ARGUMENT', 'a GlobalId is required' );
	const rows = ( await rowsOf( project ) ).filter( ( row ) => row.guid === globalId );
	if ( ! rows.length ) throw bonsaiError( 'NOT_FOUND', `no element with GlobalId ${ globalId }` );
	const guids = await guidsByModelOf( project, [ globalId ] );
	if ( guids.size ) {

		update( project, ( draft ) => setObjectsVisible( draft.saved, guids, true ) );
		await whenSettled( project.engine! );

	}

	api.setSelection( rows.map( ( row ) => row.objectId ) );
	api.frameSelection();

}

/**
 * Makes an element active, as a click would, without changing the
 * selection. The viewer fills in its name and class when the pick has none.
 */
export async function setActive( project: Project, pick: Pick ): Promise<void> {

	viewerOf( project );
	if ( ! pick?.guid ) throw bonsaiError( 'INVALID_ARGUMENT', 'a guid is required' );
	await publishPick( project.engine!, { ...pick } );

}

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
export async function listObjects( project: Project, { hidden = false }: { hidden?: boolean } = {} ): Promise<ObjectListRow[]> {

	const rows = await rowsOf( project );
	const ids = hidden ? new Set( viewerOf( project ).getHidden() ) : null;
	const seen = new Set<string>();
	const out: ObjectListRow[] = [];
	for ( const { objectId, guid, name, type, modelId } of rows ) {

		if ( ! guid || seen.has( guid ) || ( ids && ! ids.has( objectId ) ) ) continue;
		seen.add( guid );
		out.push( { guid, modelId, ...( name ? { name } : {} ), ...( type ? { type } : {} ) } );

	}

	return out;

}
