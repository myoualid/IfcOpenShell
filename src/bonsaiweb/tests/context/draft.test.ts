// This file was generated with the assistance of an AI coding tool.
//
// produce(): a recipe changes a draft; the result shares every part the
// recipe did not change with the base.

import { describe, expect, it } from 'vitest';
import { produce } from '../../src/context/draft.js';

interface Sample {
	list: number[];
	map: Record<string, { n: number, seen?: boolean } | { inner: unknown }>;
	text: string;
	moved?: unknown;
	pair?: unknown[];
}

// A value that throws when something writes to it.
function frozen<T>( value: T ): T {

	if ( value !== null && typeof value === 'object' ) {

		for ( const item of Object.values( value ) ) frozen( item );
		Object.freeze( value );

	}

	return value;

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

		const base = frozen( { a: { list: [ 'x', 'y' ] }, b: null as string | null, map: { x: 1 } as Record<string, number> } );
		expect( produce( base, () => {} ) ).toBe( base );
		expect( produce( base, ( draft ) => { JSON.stringify( draft ); } ) ).toBe( base );
		// The same data again.
		expect( produce( base, ( draft ) => { draft.b = null; } ) ).toBe( base );
		expect( produce( base, ( draft ) => { draft.a.list = [ 'x', 'y' ]; } ) ).toBe( base );
		expect( produce( base, ( draft ) => { draft.a = { list: draft.a.list.filter( () => true ) }; } ) ).toBe( base );
		expect( produce( base, ( draft ) => { Object.assign( draft.map, { x: 1 } ); } ) ).toBe( base );
		// A change that the recipe puts back.
		expect( produce( base, ( draft ) => { draft.b = 'z'; draft.b = null; } ) ).toBe( base );
		expect( produce( base, ( draft ) => { draft.a.list.push( 'z' ); draft.a.list.pop(); } ) ).toBe( base );
		expect( produce( base, ( draft ) => { draft.a.list.reverse(); draft.a.list.reverse(); } ) ).toBe( base );
		expect( produce( base, ( draft ) => { draft.map.y = 2; delete draft.map.y; } ) ).toBe( base );
		expect( produce( base, ( draft ) => { delete draft.map.x; draft.map.x = 1; } ) ).toBe( base );

	} );

	it( 'copies the way to a change, and shares each part beside it', () => {

		interface Group { id: string, visible: boolean, children: Group[] }
		const group = ( id: string, children: Group[] = [] ): Group => ( { id, visible: true, children } );
		const base = frozen( {
			federation: { unit: { name: 'METRE' }, groups: [ group( 'g1', [ group( 'g11' ), group( 'g12' ) ] ), group( 'g2' ) ] },
			render: { background: '#fff' },
		} );
		const next = produce( base, ( draft ) => {

			// The recipe reads g11 and changes g12.
			const inner = draft.federation.groups[ 0 ]?.children.find( ( item ) => item.id === 'g12' );
			if ( inner ) inner.visible = false;

		} );
		expect( next.federation.groups[ 0 ]?.children ).toEqual( [ group( 'g11' ), { id: 'g12', visible: false, children: [] } ] );
		expect( next.federation ).not.toBe( base.federation );
		expect( next.federation.groups ).not.toBe( base.federation.groups );
		expect( next.federation.groups[ 0 ] ).not.toBe( base.federation.groups[ 0 ] );
		expect( next.render ).toBe( base.render );
		expect( next.federation.unit ).toBe( base.federation.unit );
		expect( next.federation.groups[ 1 ] ).toBe( base.federation.groups[ 1 ] );
		expect( next.federation.groups[ 0 ]?.children[ 0 ] ).toBe( base.federation.groups[ 0 ]?.children[ 0 ] );

	} );

	it( 'adds, changes and removes the entries of a record', () => {

		interface State { base: string, except: string[], colors: Record<string, string[]> }
		const m1: State = { base: 'shown', except: [ 'a' ], colors: { red: [ 'a' ], blue: [ 'b' ] } };
		const base = frozen( { m1, others: {} as Record<string, State> } );
		const fresh: State = frozen( { base: 'shown', except: [], colors: {} } );
		const next = produce( base, ( draft ) => {

			draft.others.m2 ??= fresh;
			draft.others.m2.except.push( 'c' );
			for ( const key of Object.keys( draft.m1.colors ) ) if ( key !== 'red' ) delete draft.m1.colors[ key ];
			Object.assign( draft.m1.colors, { green: [ 'd' ] } );

		} );
		expect( next ).toEqual( {
			m1: { base: 'shown', except: [ 'a' ], colors: { red: [ 'a' ], green: [ 'd' ] } },
			others: { m2: { base: 'shown', except: [ 'c' ], colors: {} } },
		} );
		// The recipe gave `fresh`. A later change copies it.
		expect( fresh.except ).toEqual( [] );
		expect( next.m1.except ).toBe( base.m1.except );
		expect( next.m1.colors.red ).toBe( base.m1.colors.red );

	} );

	it( 'leaves the base as it is when the recipe throws', () => {

		const base = frozen( { a: { n: 1 } } );
		expect( () => produce( base, ( draft ) => {

			draft.a.n = 2;
			throw new Error( 'stop' );

		} ) ).toThrow( 'stop' );
		expect( base ).toEqual( { a: { n: 1 } } );

	} );

	it( 'refuses defineProperty on a draft', () => {

		expect( () => produce( { a: 1 }, ( draft ) => { Object.defineProperty( draft, 'b', { value: 2 } ); } ) ).toThrow( TypeError );

	} );

	it( 'ignores what a recipe returns', () => {

		const base = frozen( { list: [ 1 ] } );
		// @ts-expect-error the type of a recipe refuses a value
		expect( produce( base, ( draft ) => draft.list.push( 2 ) ) ).toEqual( { list: [ 1, 2 ] } );
		// @ts-expect-error and an async recipe: a draft lives for one call
		expect( produce( base, async ( draft ) => { draft.list.pop(); } ) ).toEqual( { list: [] } );

	} );

} );

describe( 'a draft of a list', () => {

	interface Item { id: string, drawn?: boolean }
	const sample = (): { list: Item[], count: number } => frozen( { list: [ { id: 'a' }, { id: 'b' }, { id: 'c' } ], count: 3 } );

	it( 'does what the list does, and keeps the records of the base', () => {

		const steps: Record<string, ( list: Item[] ) => unknown> = {
			push: ( list ) => list.push( { id: 'x' } ),
			pop: ( list ) => list.pop(),
			shift: ( list ) => list.shift(),
			unshift: ( list ) => list.unshift( { id: 'x' } ),
			splice: ( list ) => list.splice( 1, 1, { id: 'x' }, { id: 'y' } ),
			sort: ( list ) => list.sort( ( a, b ) => b.id.localeCompare( a.id ) ),
			reverse: ( list ) => list.reverse(),
			length: ( list ) => { list.length = 1; },
			index: ( list ) => { list[ 1 ] = { id: 'x' }; },
		};
		for ( const [ name, step ] of Object.entries( steps ) ) {

			const base = sample();
			const plain = structuredClone( base );
			step( plain.list );
			const next = produce( base, ( draft ) => { step( draft.list ); } );
			expect( next, name ).toEqual( plain );
			expect( () => structuredClone( next ), name ).not.toThrow();
			const kept = next.list.filter( ( item ) => item.id < 'x' );
			expect( kept.every( ( item ) => base.list.includes( item ) ), name ).toBe( true );

		}

	} );

	it( 'changes one record and shares the others', () => {

		const base = sample();
		const next = produce( base, ( draft ) => {

			const item = draft.list.find( ( record ) => record.id === 'b' );
			if ( item ) item.drawn = true;

		} );
		expect( next.list ).toEqual( [ { id: 'a' }, { id: 'b', drawn: true }, { id: 'c' } ] );
		expect( next.list[ 0 ] ).toBe( base.list[ 0 ] );
		expect( next.list[ 2 ] ).toBe( base.list[ 2 ] );

	} );

	it( 'takes a filtered list, also when the recipe reads it again', () => {

		const base = sample();
		const next = produce( base, ( draft ) => {

			draft.list = draft.list.filter( ( item ) => item.id !== 'a' );
			draft.count = draft.list.length;

		} );
		expect( next ).toEqual( { list: [ { id: 'b' }, { id: 'c' } ], count: 2 } );
		expect( next.list[ 0 ] ).toBe( base.list[ 1 ] );
		expect( () => structuredClone( next ) ).not.toThrow();

	} );

	it( 'keeps two records with the same data apart', () => {

		const base = frozen( { list: [ { n: 1 }, { n: 2 } ] } );
		const next = produce( base, ( draft ) => {

			draft.list.unshift( { n: 1 } );
			const second = draft.list[ 1 ];
			if ( second ) second.n = 5;

		} );
		expect( next.list ).toEqual( [ { n: 1 }, { n: 5 }, { n: 2 } ] );

	} );

} );
