// This file was generated with the assistance of an AI coding tool.

import { type Vec3, distance as between } from '../shared/vectors.js';
import type { ClashGroup, ClashHit, ClashSet, ClashSide, ClashType } from './detect.js';

/** The coordination status of a clash. */
export type ClashStatus = 'new' | 'active' | 'reviewed' | 'approved' | 'resolved';

/** A clash of a run, with its coordination data. */
export interface Clash extends ClashHit {
	/** clashKey(): the same pair of elements has the same key in each run */
	key: string;
	status: ClashStatus;
	/** the smart group: clashes near each other have the same number */
	group: number;
	/** when a run found it first (ISO time) */
	found: string;
	/** true when the last run did not find it again: it is resolved */
	gone: boolean;
	assignee: string;
	comment: string;
}

/** A clash as IfcClash writes it. */
export interface IfcClashResult {
	a_global_id: string;
	b_global_id: string;
	a_ifc_class: string;
	b_ifc_class: string;
	a_name: string;
	b_name: string;
	type: ClashType;
	p1: Vec3;
	p2: Vec3;
	distance: number;
	smart_group: number;
}

/** The elements of a file, as IfcClash takes them: all ('a') or those of a selector query ('i'). */
export type IfcClashSource = { file: string, mode: 'a' } | { file: string, mode: 'i', selector: string };

/** A clash set as IfcClash writes it. */
export interface IfcClashSet {
	name: string;
	mode: ClashSet[ 'mode' ];
	a: IfcClashSource[];
	b?: IfcClashSource[];
	tolerance?: number;
	check_all?: boolean;
	allow_touching?: boolean;
	clearance?: number;
	clashes: Record<string, IfcClashResult>;
}

/**
 * The key of a clash, from the GlobalIds of its two elements in any order:
 * the tree can give the same two in another order after a change.
 *
 * @example
 * ```ts
 * import { clashKey } from 'ifcopenshell/toolkit/clash';
 *
 * const [ wall, duct ] = [ { guid: '0zCJl$9z9FYg$_PGPY46bd' }, { guid: '3qB$fcoBf6pOy98pdz1eXf' } ];
 * console.log( clashKey( { a: wall, b: duct } ) === clashKey( { a: duct, b: wall } ) );   // true
 * ```
 */
export const clashKey = ( { a, b }: { a: Pick<ClashSide, 'guid'>, b: Pick<ClashSide, 'guid'> } ): string => [ a.guid, b.guid ].sort().join( '-' );

/**
 * The group number of each clash. Two clashes not more than `distance` metres
 * apart (from the middle of p1 and p2) are in the same group, and so are the
 * clashes near those. The largest group is number 1.
 *
 * @example
 * ```ts
 * import { smartGroups } from 'ifcopenshell/toolkit/clash';
 *
 * const at = ( x: number ) => ( { p1: [ x, 0, 0 ] as [ number, number, number ], p2: [ x, 0, 0 ] as [ number, number, number ] } );
 * console.log( smartGroups( [ at( 0 ), at( 50 ), at( 2 ) ], 3 ) );   // [ 1, 2, 1 ]
 * ```
 */
export function smartGroups( hits: Pick<ClashHit, 'p1' | 'p2'>[], distance = 3 ): number[] {

	const points = hits.map( ( { p1, p2 } ) => p1.map( ( value, i ) => ( value + p2[ i ] ) / 2 ) as Vec3 );
	const parent = points.map( ( _, i ) => i );
	const rootOf = ( i: number ): number => {

		while ( parent[ i ] !== i ) i = parent[ i ] = parent[ parent[ i ] ];
		return i;

	};

	// a grid of cells of `distance`: a clash is near those of its own cell and of the cells around it only
	const cells = new Map<string, number[]>();
	points.forEach( ( point, i ) => {

		const [ x, y, z ] = point.map( ( value ) => Math.floor( value / distance ) ) as Vec3;
		for ( const dx of [ - 1, 0, 1 ] ) for ( const dy of [ - 1, 0, 1 ] ) for ( const dz of [ - 1, 0, 1 ] ) {

			for ( const j of cells.get( `${ x + dx },${ y + dy },${ z + dz }` ) ?? [] ) if ( between( point, points[ j ] ) <= distance ) parent[ rootOf( i ) ] = rootOf( j );

		}

		const key = `${ x },${ y },${ z }`;
		if ( ! cells.has( key ) ) cells.set( key, [] );
		cells.get( key )!.push( i );

	} );

	const numbers: number[] = [];
	const groups = [ ...Map.groupBy( points.keys(), rootOf ).values() ].sort( ( a, b ) => b.length - a.length );
	groups.forEach( ( members, n ) => members.forEach( ( i ) => numbers[ i ] = n + 1 ) );
	return numbers;

}

/**
 * The clashes of a new run, made at the ISO time `at`. A clash found before
 * keeps its status, assignee, comment and all else that `previous` has on it;
 * one that was resolved and comes back is active again. A clash that this run
 * does not find stays in the list, resolved and gone. Those come last; the
 * others are in the order of their smart group, the deepest first.
 *
 * @example
 * ```ts
 * import { type ClashHit, mergeRun } from 'ifcopenshell/toolkit/clash';
 *
 * const side = ( guid: string ) => ( { guid, model: 'services', ifcClass: 'IfcDuctSegment', name: '', storey: '' } );
 * const hit: ClashHit = { a: side( 'A' ), b: side( 'B' ), type: 'pierce', distance: 0.1, p1: [ 0, 0, 0 ], p2: [ 0.1, 0, 0 ] };
 * const first = mergeRun( [ hit ], [], '2026-12-01T00:00:00Z' );      // its status is 'new'
 * const second = mergeRun( [], first, '2026-12-02T00:00:00Z' );       // not found again
 * console.log( second[ 0 ]!.status );                                 // 'resolved'
 * ```
 */
export function mergeRun( hits: ClashHit[], previous: Clash[], at: string, groupDistance = 3 ): Clash[] {

	const found = new Map( hits.map( ( hit ) => [ clashKey( hit ), hit ] ) );
	const before = new Map( previous.map( ( clash ) => [ clashKey( clash ), clash ] ) );
	const all: ClashHit[] = [ ...found.values(), ...previous.filter( ( clash ) => ! found.has( clashKey( clash ) ) ) ];
	const groups = smartGroups( all, groupDistance );
	return all.map( ( hit, i ): Clash => {

		const key = clashKey( hit );
		const old = before.get( key );
		const gone = ! found.has( key );
		const status = gone ? 'resolved' : ! old ? 'new' : old.status === 'resolved' ? 'active' : old.status;
		return { assignee: '', comment: '', found: at, ...old, ...hit, key, status, group: groups[ i ], gone };

	} ).sort( ( x, y ) => Number( x.gone ) - Number( y.gone ) || x.group - y.group || y.distance - x.distance );

}

/**
 * A clash set and its clashes as IfcClash writes them: an item of the list in
 * a clashes.json. `paths` has the path of each model by its id. The points
 * stay in world metres, where IfcClash has the coordinates of the file.
 *
 * @example
 * ```ts
 * import { readFile, writeFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { type ClashSet, detectClashes, mergeRun, toIfcClashSet } from 'ifcopenshell/toolkit/clash';
 *
 * const set: ClashSet = { name: 'All', mode: 'collision', allowTouching: false, a: { models: [], classes: '' }, b: null };
 * const { hits } = detectClashes( [ { id: 'house', file: open( await readFile( 'house.ifc' ) ) } ], set );
 * const clashes = mergeRun( hits, [], new Date().toISOString() );
 * await writeFile( 'clashes.json', JSON.stringify( [ toIfcClashSet( set, clashes, { house: 'house.ifc' } ) ] ) );
 * ```
 */
export function toIfcClashSet( set: ClashSet, clashes: Clash[], paths: Record<string, string> ): IfcClashSet {

	const sources = ( { models, classes, guids }: ClashGroup ): IfcClashSource[] => ( models.length ? models : Object.keys( paths ) )
		.map( ( id ) => ( { file: paths[ id ], ...( guids ? { mode: 'i', selector: guids.join( ', ' ) } : classes.trim() ? { mode: 'i', selector: classes } : { mode: 'a' } ) } ) );
	return {
		name: set.name,
		mode: set.mode,
		a: sources( set.a ),
		...( set.b && { b: sources( set.b ) } ),
		...( set.mode === 'intersection' && { tolerance: set.tolerance, check_all: set.checkAll } ),
		...( set.mode === 'collision' && { allow_touching: set.allowTouching } ),
		...( set.mode === 'clearance' && { clearance: set.clearance, check_all: set.checkAll } ),
		clashes: Object.fromEntries( clashes.filter( ( clash ) => ! clash.gone ).map( ( { a, b, type, p1, p2, distance, group } ) => [ `${ a.guid }-${ b.guid }`, {
			a_global_id: a.guid,
			b_global_id: b.guid,
			a_ifc_class: a.ifcClass,
			b_ifc_class: b.ifcClass,
			a_name: a.name,
			b_name: b.name,
			type,
			p1,
			p2,
			distance,
			smart_group: group,
		} ] ) ),
	};

}
