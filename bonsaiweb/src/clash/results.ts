// This file was generated with the assistance of an AI coding tool.
//
// The results of a run, made from the hits and the run before it: a clash
// keeps its status, assignee and comment from run to run (the key is the
// pair of GlobalIds), a clash that is gone becomes resolved, and clashes
// near each other share a smart group.

import type { Vec3 } from '../context/types.js';
import type { Clash, ClashHit } from './types.js';

/**
 * The key of a clash: the same pair of elements gives the same key in each run.
 *
 * @example
 * ```ts
 * import { clashKey } from '@aeco-dev/bonsaiweb';
 *
 * const side = ( guid: string ) => ( { guid, model: 'm1', ifcClass: 'IfcWall', name: '' } );
 * console.log( clashKey( { a: side( '2O2Fr$t4X7Zf8NOew3FLOH' ), b: side( '1hqIFTRjfV6AWq_bMtnZwI' ) } ) );
 * ```
 */
export const clashKey = ( hit: Pick<ClashHit, 'a' | 'b'> ): string => `${ hit.a.guid }-${ hit.b.guid }`;

const middle = ( { p1, p2 }: Pick<ClashHit, 'p1' | 'p2'> ): Vec3 => [ ( p1[ 0 ] + p2[ 0 ] ) / 2, ( p1[ 1 ] + p2[ 1 ] ) / 2, ( p1[ 2 ] + p2[ 2 ] ) / 2 ];

/**
 * Smart groups: two clashes nearer than `distance` metres (from the middle
 * of p1 and p2) are in the same group, and so are the clashes near those.
 * Groups are numbered from 1, the largest first.
 *
 * @example
 * ```ts
 * import { smartGroups } from '@aeco-dev/bonsaiweb';
 *
 * const at = ( x: number ) => ( { p1: [ x, 0, 0 ] as [ number, number, number ], p2: [ x, 0, 0 ] as [ number, number, number ] } );
 * console.log( smartGroups( [ at( 0 ), at( 2 ), at( 50 ) ] ) );   // [ 1, 1, 2 ]: 0 and 2 m are near, 50 m is not
 * ```
 */
export function smartGroups( hits: ReadonlyArray<Pick<ClashHit, 'p1' | 'p2'>>, distance = 3 ): number[] {

	const points = hits.map( middle );
	const parent = points.map( ( _, i ) => i );
	const find = ( i: number ): number => {

		while ( parent[ i ] !== i ) i = parent[ i ] = parent[ parent[ i ]! ]!;
		return i;

	};

	// a grid of cells of `distance`: a pair can only be near in the same or a next cell
	const cells = new Map<string, number[]>();
	const cellOf = ( p: Vec3 ): Vec3 => [ Math.floor( p[ 0 ] / distance ), Math.floor( p[ 1 ] / distance ), Math.floor( p[ 2 ] / distance ) ];
	points.forEach( ( p, i ) => {

		const [ x, y, z ] = cellOf( p );
		for ( let dx = - 1; dx <= 1; dx ++ ) for ( let dy = - 1; dy <= 1; dy ++ ) for ( let dz = - 1; dz <= 1; dz ++ ) {

			for ( const j of cells.get( `${ x + dx },${ y + dy },${ z + dz }` ) ?? [] ) {

				const q = points[ j ]!;
				if ( Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ], p[ 2 ] - q[ 2 ] ) <= distance ) parent[ find( i ) ] = find( j );

			}

		}

		const key = `${ x },${ y },${ z }`;
		cells.set( key, [ ...( cells.get( key ) ?? [] ), i ] );

	} );

	const sizes = new Map<number, number>();
	for ( let i = 0; i < points.length; i ++ ) sizes.set( find( i ), ( sizes.get( find( i ) ) ?? 0 ) + 1 );
	const order = [ ...sizes.keys() ].sort( ( a, b ) => sizes.get( b )! - sizes.get( a )! || a - b );
	const numbers = new Map( order.map( ( root, index ) => [ root, index + 1 ] ) );
	return points.map( ( _, i ) => numbers.get( find( i ) )! );

}

/**
 * The clashes of a new run. A clash found before keeps its status, assignee
 * and comment; one that was resolved and comes back is active again. A clash
 * of the run before that this run does not find stays in the list, resolved
 * and gone. The list is sorted by smart group, then by depth.
 *
 * @example
 * ```ts
 * import { mergeRun } from '@aeco-dev/bonsaiweb';
 * import type { ClashHit } from '@aeco-dev/bonsaiweb';
 *
 * const side = ( guid: string ) => ( { guid, model: 'm1', ifcClass: 'IfcWall', name: '' } );
 * const hit: ClashHit = { a: side( 'A' ), b: side( 'B' ), type: 'collision', distance: 0, p1: [ 0, 0, 0 ], p2: [ 0, 0, 0 ] };
 * const first = mergeRun( [ hit ], [], '2026-12-01T00:00:00Z' );    // status 'new'
 * const second = mergeRun( [], first, '2026-12-02T00:00:00Z' );     // not found again: 'resolved'
 * console.log( second[ 0 ]!.status );
 * ```
 */
export function mergeRun( hits: ClashHit[], previous: Clash[], at: string, groupDistance = 3 ): Clash[] {

	const before = new Map( previous.map( ( clash ) => [ clash.key, clash ] ) );
	const seen = new Set<string>();
	const unique = hits.filter( ( hit ) => {

		const key = clashKey( hit );
		if ( seen.has( key ) ) return false;
		seen.add( key );
		return true;

	} );
	const gone = previous.filter( ( clash ) => ! seen.has( clash.key ) );
	const all: ClashHit[] = [ ...unique, ...gone ];
	const groups = smartGroups( all, groupDistance );
	const clashes = all.map( ( hit, i ): Clash => {

		const key = clashKey( hit );
		const old = before.get( key );
		const isGone = i >= unique.length;
		const status = isGone ? 'resolved' : old ? ( old.status === 'resolved' ? 'active' : old.status ) : 'new';
		return {
			a: hit.a,
			b: hit.b,
			type: hit.type,
			distance: hit.distance,
			p1: hit.p1,
			p2: hit.p2,
			key,
			status,
			group: groups[ i ]!,
			found: old?.found ?? at,
			gone: isGone,
			assignee: old?.assignee ?? '',
			comment: old?.comment ?? '',
			...( old?.viewpoint ? { viewpoint: old.viewpoint } : {} ),
		};

	} );
	return clashes.sort( ( x, y ) => Number( x.gone ) - Number( y.gone ) || x.group - y.group || y.distance - x.distance );

}
