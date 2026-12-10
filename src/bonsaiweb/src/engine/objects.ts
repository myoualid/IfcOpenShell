// This file was generated with the assistance of an AI coding tool.
//
// The element rows of the viewer, and the ids the engine works with: the
// viewer's objectIds, or GlobalIds. Pure functions over the rows. The
// public API takes GlobalIds only.

export interface Row {
	objectId: number;
	guid: string;
	sourceId: number;
}

/** A viewer objectId or a GlobalId. */
export type ObjectRef = number | string;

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
 * Sorts objectIds or GlobalIds by model: returns a map from model id to
 * GlobalIds. `modelIdOf( sourceId )` gives the model of a row. A row of a
 * source with no model (a mesh) is left out.
 */
export function guidsByModel( rows: readonly Row[], ids: Iterable<ObjectRef> | null | undefined, modelIdOf: ( sourceId: number | null | undefined ) => string | null ): Map<string, string[]> {

	const byId = new Map( rows.map( ( row ) => [ row.objectId, row ] ) );
	// an element can have several objects: one row each
	const byGuid = new Map<string, Row[]>();
	for ( const row of rows ) {

		const list = byGuid.get( row.guid );
		if ( list ) list.push( row );
		else byGuid.set( row.guid, [ row ] );

	}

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

			for ( const row of byGuid.get( id ) ?? [] ) add( row );

		}

	}

	return new Map( [ ...out ].map( ( [ modelId, guids ] ) => [ modelId, [ ...guids ]] ) );

}
