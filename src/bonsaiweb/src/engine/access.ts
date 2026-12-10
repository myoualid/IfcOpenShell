// This file was generated with the assistance of an AI coding tool.
//
// What the domains share, inside the package: the viewer of a context, the
// ids a function takes turned into GlobalIds by model, the IFC layer, and
// the bytes and edits of a model. The package does not export this file;
// ./live.ts is the public part.

import type * as ifc from '../ifc/layer.js';
import { bonsaiError } from '../context/errors.js';
import { update } from '../context/context.js';
import type { Context } from '../context/types.js';
import { modelIdOfSource, objectRows } from './engine.js';
import { guidsByModel, objectIdsOf } from './objects.js';
import type { ObjectRef } from './objects.js';
import type { Ids, NamedBytes } from './types.js';
import type { ObjectRow, ViewerApi } from './viewer-api.js';

export type IfcLayer = typeof ifc;

/**
 * The IFC layer, loaded on first use: a page that opens no IFC file never
 * downloads ifcopenshell.
 */
export const loadIfcLayer = (): Promise<IfcLayer> => import( '../ifc/layer.js' );

export const asList = ( ids: Ids | null | undefined ): string[] => ( ids == null ? [] : typeof ids === 'string' ? [ ids ] : [ ...ids ] );

/** The viewer of the context's engine. */
export function viewerOf( context: Context ): ViewerApi {

	const api = context.engine?.alive ? context.engine.viewer : null;
	if ( ! api ) throw bonsaiError( 'NOT_ALLOWED', 'the viewer is not ready' );
	return api;

}

/**
 * Every element row, with the id of the model it belongs to (null for a
 * source with no model).
 */
export async function rowsOf( context: Context ): Promise<Array<Omit<ObjectRow, 'sourceId'> & { modelId: string | null }>> {

	const engine = context.engine;
	if ( ! engine ) return [];
	return ( await objectRows( engine ) ).map( ( { sourceId, ...row } ) => ( { ...row, modelId: modelIdOfSource( engine, sourceId ) } ) );

}

/**
 * Sorts objectIds or GlobalIds by model: returns a map from model id to
 * GlobalIds.
 */
export async function guidsByModelOf( context: Context, ids: Iterable<ObjectRef> ): Promise<Map<string, string[]>> {

	const engine = context.engine;
	if ( ! engine ) return new Map();
	return guidsByModel( await objectRows( engine ), ids, ( sourceId ) => modelIdOfSource( engine, sourceId ) );

}

/** The viewer objectIds of GlobalIds of one model. */
export async function objectIdsOfModel( context: Context, modelId: string, guids: Iterable<string> ): Promise<number[]> {

	const engine = context.engine;
	const model = engine?.models.get( modelId );
	if ( ! engine || model?.sourceId == null ) return [];
	return objectIdsOf( await objectRows( engine ), model.sourceId, guids );

}

/** The ids of the models of the context, in its order. */
export const modelIds = ( context: Context ): string[] => context.federation.models.map( ( model ) => model.id );

/**
 * Counts an edit of a model's live file: a save writes the file again, and
 * panels that show the model read it again.
 */
export function markFileEdited( context: Context, modelId: string ): void {

	update( context, ( draft ) => {

		const model = draft.models.find( ( item ) => item.id === modelId );
		if ( model ) model.revision += 1;

	} );

}

/**
 * The bytes of a model as they are now: what a save or an export writes.
 * The .ifc is the bytes as loaded while there is no edit, else the live
 * file written out; the .ifcview is there while it matches the live file.
 */
export function modelBytes( context: Context, modelId: string ): { ifc: NamedBytes | null, view: NamedBytes | null } {

	const held = context.engine?.models.get( modelId );
	const record = context.models.find( ( model ) => model.id === modelId );
	let ifc = held?.ifc ?? null;
	if ( held?.file && ( ! ifc || ( record?.revision ?? 0 ) > 0 ) ) {

		const name = ifc?.name || record?.name.replace( /\.ifcview$/i, '.ifc' ) || 'model.ifc';
		ifc = { name, data: new TextEncoder().encode( held.file.toString() ) };

	}

	return { ifc, view: held?.view && ! record?.viewStale ? held.view : null };

}
