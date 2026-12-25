// This file was generated with the assistance of an AI coding tool.
//
// layoutTiles: with no joint, the tiles of each pattern cover the region
// exactly, also around a hole and at an angle, and no two tiles overlap.

import { expect } from 'vitest';
import { describe, it } from './_helper';
import { ClipType, FillRule, PolyTreeD, areaPathsD, booleanOpD, booleanOpDWithPolyTree, polyTreeToPathsD } from 'clipper2-ts';
import type { PathD, PathsD } from 'clipper2-ts';
import { layoutTiles } from 'ifcopenshell/toolkit/model';
import type { Vec2 } from 'ifcopenshell/toolkit/placement';

const ROOM: Vec2[] = [[ 0, 0 ], [ 4.1, 0 ], [ 4.1, 2.2 ], [ 2.5, 2.2 ], [ 2.5, 3.3 ], [ 0, 3.3 ]];
const COLUMN: Vec2[] = [[ 1.0, 1.0 ], [ 1.35, 1.0 ], [ 1.35, 1.35 ], [ 1.0, 1.35 ]];
const path = ( points: Vec2[] ): PathD => points.map( ( [ x, y ] ) => ( { x, y } ) );

/** Each tile and piece of a layout as paths: a full tile is a rectangle at its corner, turned. */
function shapes( layout: ReturnType<typeof layoutTiles> ): PathsD[] {

	const [ L, W ] = layout.size;
	const full = layout.full.map( ( { at, rotation } ) => {

		const a = rotation * Math.PI / 180, c = Math.cos( a ), s = Math.sin( a );
		return [ path( ( [[ 0, 0 ], [ L, 0 ], [ L, W ], [ 0, W ]] as Vec2[] ).map( ( [ x, y ] ) => [ at[ 0 ] + x * c - y * s, at[ 1 ] + x * s + y * c ] ) ) ];

	} );
	return [ ...full, ...layout.cut.map( ( piece ) => [ path( piece.outline ), ...piece.holes.map( path ) ] ) ];

}

describe( 'layoutTiles', () => {

	for ( const pattern of [ 'grid', 'running', 'herringbone' ] as const ) {

		for ( const angle of [ 0, 30 ] ) {

			it( `${ pattern } at ${ angle }°: the tiles cover the room with no overlap`, () => {

				const layout = layoutTiles( ROOM, { size: pattern === 'herringbone' ? [ 0.6, 0.15 ] : [ 0.6, 0.3 ], joint: 0, pattern, angle, holes: [ COLUMN ], minPiece: 0 } );
				const room = 4.1 * 2.2 + 2.5 * 1.1 - 0.35 * 0.35;
				expect( layout.regionArea ).toBeCloseTo( room, 6 );
				// Clipper keeps 0.01 mm: the cut edges round a little
				expect( layout.coveredArea ).toBeCloseTo( room, 3 );
				expect( layout.full.length ).toBeGreaterThan( 10 );
				expect( layout.cut.length ).toBeGreaterThan( 0 );

				// the union has the area of the sum: no two tiles overlap
				const all = shapes( layout );
				const tree = new PolyTreeD();
				booleanOpDWithPolyTree( ClipType.Union, all.flat(), null, tree, FillRule.NonZero, 6 );
				const sum = all.reduce( ( total, paths ) => total + Math.abs( areaPathsD( [ paths[ 0 ]! ] ) ) - paths.slice( 1 ).reduce( ( h, hole ) => h + Math.abs( areaPathsD( [ hole ] ) ), 0 ), 0 );
				expect( Math.abs( areaPathsD( polyTreeToPathsD( tree ) ) ) ).toBeCloseTo( sum, 3 );
				// and no tile is outside the room or in the column
				const outside = booleanOpD( ClipType.Difference, polyTreeToPathsD( tree ), [ path( ROOM ), path( COLUMN ) ], FillRule.EvenOdd, 6 );
				expect( Math.abs( areaPathsD( outside ) ) ).toBeLessThan( 1e-6 );

			} );

		}

	}

	it( 'joints leave gaps, and small pieces are dropped', () => {

		// four tiles and three joints: 1.215 m
		const layout = layoutTiles( [[ 0, 0 ], [ 1.22, 0 ], [ 1.22, 0.61 ], [ 0, 0.61 ]], { size: [ 0.3, 0.3 ], joint: 0.005 } );
		expect( layout.full.length ).toBe( 8 );
		expect( layout.coveredArea ).toBeLessThan( layout.regionArea );
		const small = layoutTiles( [[ 0, 0 ], [ 0.905, 0 ], [ 0.905, 0.3 ], [ 0, 0.3 ]], { size: [ 0.3, 0.3 ], joint: 0, minPiece: 0.01 } );
		expect( small.full.length ).toBe( 3 );
		expect( small.cut.length ).toBe( 0 );
		expect( small.dropped ).toBe( 1 );

	} );

	it( 'refuses an unknown pattern and an empty tile', () => {

		// @ts-expect-error an unknown pattern, as a caller from JSON can give
		expect( () => layoutTiles( ROOM, { size: [ 0.3, 0.3 ], pattern: 'basketweave' } ) ).toThrow( /pattern/ );
		expect( () => layoutTiles( ROOM, { size: [ 0, 0.3 ] } ) ).toThrow( /size/ );

	} );

} );
