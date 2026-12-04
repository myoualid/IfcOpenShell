// This file was generated with the assistance of an AI coding tool.
//
// produce(): a recipe changes a draft; the result shares every part the
// recipe did not change with the base.

import { describe, expect, it } from 'vitest';
import { produce } from '../../src/project/draft.js';

interface Sample {
	list: number[];
	map: Record<string, { n: number, seen?: boolean } | { inner: unknown }>;
	text: string;
	moved?: unknown;
	pair?: unknown[];
}

describe( 'produce', () => {

	it( 'reads and writes as the value does', () => {

		const base: Sample = { list: [ 3, 1, 2 ], map: { a: { n: 1 }, b: { n: 2 } }, text: 'x' };
		const next = produce( base, ( draft ) => {

			expect( Array.isArray( draft.list ) ).toBe( true );
			expect( Object.keys( draft.map ) ).toEqual( [ 'a', 'b' ] );
			expect( 'a' in draft.map ).toBe( true );
			expect( JSON.stringify( draft.map ) ).toBe( '{"a":{"n":1},"b":{"n":2}}' );
			draft.list.push( 0 );
			draft.list.sort();
			draft.list.splice( 1, 1 );
			const a = draft.map.a as { n: number };
			const b = draft.map.b as { n: number };
			draft.map.c = { n: a.n + b.n };
			// A part moved to another key, and one made from drafts.
			draft.moved = draft.map.b;
			draft.pair = [ draft.map.a, { inner: draft.map.c } ];
			delete draft.map.b;
			for ( const entry of Object.values( draft.map ) ) ( entry as { seen?: boolean } ).seen = true;

		} );
		expect( next ).toEqual( {
			list: [ 0, 2, 3 ],
			map: { a: { n: 1, seen: true }, c: { n: 3, seen: true } },
			text: 'x',
			moved: { n: 2 },
			pair: [ { n: 1, seen: true }, { inner: { n: 3, seen: true } } ],
		} );
		expect( base ).toEqual( { list: [ 3, 1, 2 ], map: { a: { n: 1 }, b: { n: 2 } }, text: 'x' } );
		expect( () => structuredClone( next ) ).not.toThrow();

	} );

	it( 'returns the base itself when nothing changed', () => {

		const base = { a: { list: [ 'x', 'y' ] }, b: null as string | null };
		expect( produce( base, () => {} ) ).toBe( base );
		expect( produce( base, ( draft ) => { draft.b = null; } ) ).toBe( base );
		expect( produce( base, ( draft ) => { draft.a.list = [ 'x', 'y' ]; } ) ).toBe( base );
		expect( produce( base, () => structuredClone( base ) ) ).toBe( base );
		expect( produce( base, ( draft ) => draft ) ).toBe( base );

	} );

	it( 'shares each part the recipe did not change', () => {

		const base = { a: { n: 1 }, b: { n: 2 } };
		const next = produce( base, ( draft ) => { draft.a.n = 5; } );
		expect( next.b ).toBe( base.b );
		expect( next.a ).not.toBe( base.a );
		expect( base.a.n ).toBe( 1 );

	} );

	it( 'refuses defineProperty on a draft', () => {

		expect( () => produce( { a: 1 }, ( draft ) => { Object.defineProperty( draft, 'b', { value: 2 } ); } ) ).toThrow( TypeError );

	} );

} );
