// This file was generated with the assistance of an AI coding tool.
//
// The element rows of the viewer and the ids that functions take: viewer
// objectIds, GlobalIds, or picks. Pure functions over the rows.

import type { Pick } from '../project/types.js';

export interface Row {
	objectId: number;
	guid: string;
	sourceId: number;
}

export type ObjectRef = number | string | Pick;

/**
 * Viewer objectIds of a source, all of them or those with these GlobalIds.
 * One product can be drawn as several objects that share its GlobalId.
 */
export function objectIdsOf( rows: readonly Row[], sourceId: number | null | undefined, guids: Iterable<string> | null = null ): number[] {

	const want = guids ? new Set( guids ) : null;
	return rows
		.filter( ( row ) => row.sourceId === sourceId && row.objectId > 0 && ( ! want || want.has( row.guid ) ) )
		.map( ( row ) => row.objectId );

}

/** The GlobalIds of the rows of one source, once each. */
export function guidsOf( rows: readonly Row[], sourceId: number | null | undefined ): string[] {

	return [ ...new Set( rows.filter( ( row ) => row.sourceId === sourceId && row.guid ).map( ( row ) => row.guid ) ) ];

}

/**
 * objectIds, GlobalIds or picks → model id → GlobalIds. modelIdOf( sourceId )
 * gives the model of a row; a row of a source with no model (meshes) is left out.
 */
export function guidsByModel( rows: readonly Row[], ids: Iterable<ObjectRef> | null | undefined, modelIdOf: ( sourceId: number | null | undefined ) => string | null ): Map<string, string[]> {

	const byId = new Map( rows.map( ( row ) => [ row.objectId, row ] ) );
	const out = new Map<string, Set<string>>();
	const add = ( row: Row | undefined ): void => {

		const modelId = modelIdOf( row?.sourceId );
		if ( ! modelId || ! row?.guid ) return;
		if ( ! out.has( modelId ) ) out.set( modelId, new Set() );
		out.get( modelId )!.add( row.guid );

	};

	for ( const id of ids ?? [] ) {

		if ( typeof id === 'number' ) {

			add( byId.get( id ) );

		} else if ( typeof id === 'string' ) {

			for ( const row of rows ) if ( row.guid === id ) add( row );

		} else if ( id && typeof id === 'object' ) {

			add( id.objectId ? byId.get( id.objectId ) : rows.find( ( row ) => row.guid === id.guid ) );

		}

	}

	return new Map( [ ...out ].map( ( [ modelId, guids ] ) => [ modelId, [ ...guids ]] ) );

}
