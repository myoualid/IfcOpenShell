// This file was generated with the assistance of an AI coding tool.

import type { ElementShape } from './shapes.js';

/** A part of a search: which shapes to test against which, as their places in the list. */
export interface ClashBatch {
	a: number[];
	b: number[];
}

/**
 * Splits a search in many shapes into parts of about `triangles` triangles. So
 * openShapes() does not get more than it can write at once, and the parts can
 * run in several workers. Only shapes whose boxes are near each other are in a
 * part, and a shape with none near it is in no part.
 *
 * `a` and `b` are the places of the shapes of each group. With null for `b`,
 * group A is tested against itself. `within` is how far apart two boxes can
 * be, in metres: the clearance, or 0 for shapes that go into each other.
 *
 * Two parts can find the same clash. mergeRun() has it once.
 *
 * @example
 * ```ts
 * import { type ElementShape, clashBatches } from 'ifcopenshell/toolkit/clash';
 *
 * const at = ( x: number ): ElementShape => ( { guid: '', ifcClass: 'IfcWall', name: '', verts: [ x, 0, 0, x + 2, 0, 1, x, 2, 0 ], faces: [ 0, 1, 2 ] } );
 * console.log( clashBatches( [ at( 0 ), at( 1 ), at( 9 ) ], [ 0, 1, 2 ], null ) );   // [ { a: [ 1 ], b: [ 0 ] } ]
 * ```
 */
export function clashBatches( shapes: Iterable<Pick<ElementShape, 'verts' | 'faces'>>, a: Iterable<number>, b: Iterable<number> | null, { within = 0, triangles = 100000 }: { within?: number, triangles?: number } = {} ): ClashBatch[] {

	const groupA = new Set( a );
	const groupB = b ? new Set( b ) : groupA;
	const boxes = Array.from( shapes, ( { verts, faces }, place ) => {

		const [ low, high ] = [ [ Infinity, Infinity, Infinity ], [ - Infinity, - Infinity, - Infinity ] ];
		if ( groupA.has( place ) || groupB.has( place ) ) for ( let i = 0; i < verts.length; i ++ ) {

			const [ value, axis ] = [ verts[ i ], i % 3 ];
			if ( value < low[ axis ] ) low[ axis ] = value;
			if ( value > high[ axis ] ) high[ axis ] = value;

		}

		return { place, low, high, size: faces.length / 3 };

	} ).filter( ( { low, high } ) => low[ 0 ] <= high[ 0 ] ).sort( ( p, q ) => p.low[ 0 ] - q.low[ 0 ] );

	const parts: { a: Set<number>, b: Set<number>, left: number }[] = [];
	let open: typeof boxes = []; // from low x to high x: the boxes that the next one can still reach
	for ( const box of boxes ) {

		open = open.filter( ( { high } ) => high[ 0 ] > box.low[ 0 ] - within );
		for ( const other of open ) {

			if ( other.high[ 1 ] <= box.low[ 1 ] - within || box.high[ 1 ] <= other.low[ 1 ] - within || other.high[ 2 ] <= box.low[ 2 ] - within || box.high[ 2 ] <= other.low[ 2 ] - within ) continue;
			const pair = [ [ box, other ], [ other, box ] ].find( ( [ p, q ] ) => groupA.has( p.place ) && groupB.has( q.place ) );
			if ( ! pair ) continue;
			const sizeIn = ( part?: typeof parts[ number ] ) => pair.reduce( ( sum, { place, size } ) => part?.a.has( place ) || part?.b.has( place ) ? sum : sum + size, 0 );
			let part = parts.at( - 1 );
			if ( ! part || sizeIn( part ) > part.left ) parts.push( part = { a: new Set(), b: new Set(), left: Math.max( triangles, 2 * sizeIn() ) } ); // a very large shape gets room for more than itself, or each of its neighbours would have a part of its own
			part.left -= sizeIn( part );
			part.a.add( pair[ 0 ].place );
			part.b.add( pair[ 1 ].place );

		}

		open.push( box );

	}

	return parts.map( ( part ) => ( { a: [ ...part.a ], b: [ ...part.b ] } ) );

}
