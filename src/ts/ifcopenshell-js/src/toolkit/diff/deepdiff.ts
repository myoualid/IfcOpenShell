// This file was generated with the assistance of an AI coding tool.
//
// The part of DeepDiff, the Python package, that IfcDiff needs.

import { EntityInstance } from '../../core.js';

/** The changes of nested values, by path: `root['Pset_WallCommon']['FireRating']`. */
export interface ValueChanges {
	values_changed?: Record<string, { new_value: unknown, old_value: unknown, diff?: string }>;
	/** the value has another type: a text for a null, a list for a number… */
	type_changes?: Record<string, { new_value: unknown, old_value: unknown }>;
	dictionary_item_added?: string[];
	dictionary_item_removed?: string[];
	iterable_item_added?: Record<string, unknown>;
	iterable_item_removed?: Record<string, unknown>;
}

type Change = [ kind: keyof ValueChanges | 'incomparable', path: string, value?: unknown ];

/** Start and end in one list, then start and end in the other. */
type Chunk = [ number, number, number, number ];

/** The parts where two lists differ, as difflib.SequenceMatcher finds them. */
function chunksOf( a: unknown[], b: unknown[], [ a0, a1, b0, b1 ]: Chunk = [ 0, a.length, 0, b.length ] ): Chunk[] {

	let [ i, j, size ] = [ a0, b0, 0 ];
	for ( let x = a0; x < a1; x ++ ) for ( let y = b0; y < b1; y ++ ) {

		let k = 0;
		while ( x + k < a1 && y + k < b1 && a[ x + k ] === b[ y + k ] ) k ++;
		if ( k > size ) [ i, j, size ] = [ x, y, k ];

	}

	if ( ! size ) return a0 < a1 || b0 < b1 ? [ [ a0, a1, b0, b1 ] ] : [];
	return [ ...chunksOf( a, b, [ a0, i, b0, j ] ), ...chunksOf( a, b, [ i + size, a1, j + size, b1 ] ) ];

}

/** The lines that differ, with three equal lines around them, as difflib.unified_diff; '' when none does. */
function unifiedDiff( old: string, now: string ): string {

	// the end of the last line starts no other
	const [ a, b ] = [ old, now ].map( ( text ) => text.split( /\r\n|\r|\n/ ) ).map( ( lines ) => ( lines.at( - 1 ) ? lines : lines.slice( 0, - 1 ) ) );
	const range = ( from: number, to: number ) => ( to - from === 1 ? to : `${ to === from ? from : from + 1 },${ to - from }` );
	const hunks: Chunk[][] = [];
	for ( const chunk of chunksOf( a, b ) ) {

		const last = hunks.at( - 1 );
		if ( last && chunk[ 0 ] - last.at( - 1 )![ 1 ] <= 6 ) last.push( chunk ); else hunks.push( [ chunk ] );

	}

	const lines = hunks.flatMap( ( hunk ) => {

		const [ first, last ] = [ hunk[ 0 ], hunk.at( - 1 )! ];
		const from = Math.max( 0, first[ 0 ] - 3 );
		const to = Math.min( a.length, last[ 1 ] + 3 );
		let next = from;
		return [
			`@@ -${ range( from, to ) } +${ range( first[ 2 ] - first[ 0 ] + from, last[ 3 ] - last[ 1 ] + to ) } @@`,
			...hunk.flatMap( ( [ a0, a1, b0, b1 ] ) => {

				const equal = a.slice( next, a0 );
				next = a1;
				return [ ...equal.map( ( line ) => ` ${ line }` ), ...a.slice( a0, a1 ).map( ( line ) => `-${ line }` ), ...b.slice( b0, b1 ).map( ( line ) => `+${ line }` ) ];

			} ),
			...a.slice( next, to ).map( ( line ) => ` ${ line }` ),
		];

	} );
	return lines.length ? [ '--- ', '+++ ', ...lines ].join( '\n' ) : '';

}

function changesOf( path: string, old: unknown, now: unknown, epsilon: number ): Change[] {

	if ( old === now ) return [];
	const changed = { new_value: now, old_value: old };
	// in Python a boolean is a number
	const [ type, newType ] = [ old, now ].map( ( value ) => ( value === null ? 'null' : Array.isArray( value ) ? 'list' : value instanceof EntityInstance ? 'entity' : typeof value === 'boolean' ? 'number' : typeof value ) );
	if ( type !== newType ) return [ [ 'type_changes', path, changed ] ];
	if ( type === 'entity' ) return [ [ 'incomparable', path ] ];

	if ( type === 'number' ) {

		const [ a, b ] = [ Number( old ), Number( now ) ];
		const tolerance = typeof old === 'boolean' ? 0 : Math.max( 1e-9 * Math.max( Math.abs( a ), Math.abs( b ) ), epsilon );
		return Math.abs( a - b ) <= tolerance ? [] : [ [ 'values_changed', path, changed ] ];

	}

	if ( Array.isArray( old ) && Array.isArray( now ) ) {

		const pairs = ( [ a0, a1, b0, b1 ]: Chunk ): Change[] => Array.from( { length: Math.max( a1 - a0, b1 - b0 ) }, ( _, k ): Change[] => {

			if ( a0 + k >= a1 ) return [ [ 'iterable_item_added', `${ path }[${ b0 + k }]`, now[ b0 + k ] ] ];
			if ( b0 + k >= b1 ) return [ [ 'iterable_item_removed', `${ path }[${ a0 + k }]`, old[ a0 + k ] ] ];
			return changesOf( `${ path }[${ a0 + k }]`, old[ a0 + k ], now[ b0 + k ], epsilon );

		} ).flat();
		const inOrder = pairs( [ 0, old.length, 0, now.length ] );
		if ( [ ...old, ...now ].some( ( item ) => item !== null && typeof item === 'object' ) ) return inOrder;
		const aligned = chunksOf( old, now ).flatMap( pairs );
		return aligned.length > 1 && aligned.length >= inOrder.length ? inOrder : aligned;

	}

	if ( type === 'object' ) {

		const [ a, b ] = [ old, now ] as Record<string, unknown>[];
		const [ keys, newKeys ] = [ a, b ].map( ( value ) => Object.keys( value ).filter( ( key ) => ! key.startsWith( '__' ) ) );
		const pathOf = ( key: string ) => `${ path }[${ key.includes( '\'' ) ? `"${ key }"` : `'${ key }'` }]`;
		const both = newKeys.filter( ( key ) => keys.includes( key ) );
		const all = keys.length + newKeys.length - both.length;
		// too different to compare key by key
		if ( all > 1 && both.length / all < 0.33 ) return [ [ 'values_changed', path, changed ] ];
		return [
			...newKeys.filter( ( key ) => ! both.includes( key ) ).map( ( key ): Change => [ 'dictionary_item_added', pathOf( key ) ] ),
			...keys.filter( ( key ) => ! both.includes( key ) ).map( ( key ): Change => [ 'dictionary_item_removed', pathOf( key ) ] ),
			...both.flatMap( ( key ) => changesOf( pathOf( key ), a[ key ], b[ key ], epsilon ) ),
		];

	}

	const lines = `${ old }${ now }`.includes( '\n' ) && unifiedDiff( String( old ), String( now ) );
	return [ [ 'values_changed', path, lines ? { ...changed, diff: lines } : changed ] ];

}

/**
 * What changed between two values, or null when nothing did. Numbers are equal
 * within epsilon. Entities can not be compared: a value that has one on both
 * sides gives true.
 * @internal
 */
export function deepDiff( old: unknown, now: unknown, epsilon: number ): ValueChanges | true | null {

	const changes = changesOf( 'root', old, now, epsilon );
	if ( ! changes.length ) return null;
	if ( changes.some( ( [ kind ] ) => kind === 'incomparable' ) ) return true;
	const byKind = Object.groupBy( changes, ( [ kind ] ) => kind );
	const values = ( kind: keyof ValueChanges ) => Object.fromEntries( ( byKind[ kind ] ?? [] ).map( ( [ , path, value ] ) => [ path, value ] ) );
	const [ changed, added, removed ] = [ values( 'values_changed' ), values( 'iterable_item_added' ), values( 'iterable_item_removed' ) ];
	for ( const path of Object.keys( added ) ) if ( path in removed ) {

		// an item that left and another that came at the same place
		changed[ path ] = { new_value: added[ path ], old_value: removed[ path ] };
		delete added[ path ];
		delete removed[ path ];

	}

	const all = {
		values_changed: changed,
		type_changes: values( 'type_changes' ),
		dictionary_item_added: byKind.dictionary_item_added?.map( ( [ , path ] ) => path ) ?? [],
		dictionary_item_removed: byKind.dictionary_item_removed?.map( ( [ , path ] ) => path ) ?? [],
		iterable_item_added: added,
		iterable_item_removed: removed,
	};
	return Object.fromEntries( Object.entries( all ).filter( ( [ , found ] ) => Object.keys( found ).length ) );

}
