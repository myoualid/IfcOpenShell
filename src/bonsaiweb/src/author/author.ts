// This file was generated with the assistance of an AI coding tool.
//
// Authoring as the package gives it: the functions load the IFC layer, and
// ifcopenshell with it, the first time a page asks for them. They work on
// any ifcopenshell File, also in Node. On a live model, authorStep puts an
// edit in one undo step and draws again what it changed.

import type { File } from '@aeco-dev/ifcopenshell';
import type { Context } from '../context/types.js';
import { liveFile } from '../engine/live.js';
import { redrawObjects } from '../engine/redraw.js';
import type * as Layer from '../ifc/author.js';
import { addUndo, step } from '../undo/history.js';
import type { AuthorEdit } from './types.js';

/** The authoring functions: the module src/ifc/author.ts. */
export type Authoring = typeof Layer;

/**
 * The authoring functions, loaded on the first call: types and their layer,
 * profile and constituent sets, materials, storeys, and walls, slabs,
 * columns, beams, doors and windows. Each takes an ifcopenshell File and
 * lengths in metres. On a live model, call the functions that change the
 * file in authorStep.
 *
 * @example
 * ```ts
 * import { blankIfc, loadAuthoring } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await blankIfc();
 * const author = await loadAuthoring();
 * const type = author.addType( ifc, { ifcClass: 'IfcWallType', name: 'Cavity wall', layers: [ { material: 'Brick', thickness: 0.1 }, { material: 'Block', thickness: 0.1 } ] } );
 * const wall = author.addWall( ifc, { type, start: [ 0, 0 ], end: [ 5, 0 ], height: 3 } );
 * console.log( author.readElement( ifc, wall.guid! ) );
 * ```
 */
export const loadAuthoring = (): Promise<Authoring> => import( '../ifc/author.js' );

/** Draws again the elements of these GlobalIds: an element no longer in the file goes. */
function redraw( context: Context, modelId: string, guids: string[] ): Promise<void> {

	const file = liveFile( context, modelId );
	if ( ! file || ! guids.length ) return Promise.resolve();
	const ids: number[] = [];
	const removed: string[] = [];
	for ( const guid of guids ) {

		try {

			ids.push( file.byGuid( guid ).id() );

		} catch {

			removed.push( guid );

		}

	}

	return redrawObjects( context, modelId, ids, removed ).catch( ( error ) => console.warn( '[bonsai] authorStep: redraw', error ) );

}

/**
 * Runs an edit of the live file of a model in one undo step, and draws again
 * the elements it changed, made or deleted, also on undo and redo. `edit`
 * gets the authoring functions and the file; it returns an AuthorEdit, as
 * the functions that change elements do, or nothing for an edit that
 * changes no shape (a name, a material of a set with no elements). Returns
 * what `edit` returned.
 *
 * @example
 * ```ts
 * import { authorStep, createContext, createEngine, newModel, runOperation } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * const { modelId } = await runOperation( context, newModel );
 * const type = await authorStep( context, modelId, 'Add a wall type', ( author, ifc ) => author.addType( ifc, { ifcClass: 'IfcWallType', name: 'Wall 200' } ) );
 * const wall = await authorStep( context, modelId, 'Draw a wall', ( author, ifc ) => author.addWall( ifc, { type, start: [ 0, 0 ], end: [ 4, 0 ] } ) );
 * console.log( wall.guid );
 * ```
 */
export async function authorStep<T extends AuthorEdit | string | void>( context: Context, modelId: string, label: string, edit: ( author: Authoring, file: File ) => T ): Promise<T> {

	const file = liveFile( context, modelId );
	if ( ! file ) throw new Error( `authorStep: the model ${ modelId } has no live IFC file` );
	const author = await loadAuthoring();
	const result = await step( context, label, () => {

		const value = edit( author, file );
		const touched = touchedBy( value );
		if ( touched.length ) addUndo( context, { undo: () => void redraw( context, modelId, touched ), redo: () => void redraw( context, modelId, touched ) } );
		return value;

	} );
	await redraw( context, modelId, touchedBy( result ) );
	return result;

}

const touchedBy = ( value: unknown ): string[] => {

	if ( ! value || typeof value !== 'object' ) return [];
	const { guid, changed, removed } = value as AuthorEdit;
	return [ ...new Set( [ ...( guid ? [ guid ] : [] ), ...changed, ...removed ] ) ];

};
