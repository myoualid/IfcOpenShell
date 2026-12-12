// This file was generated with the assistance of an AI coding tool.
//
// Clash coordination: detection with the clash tree of the wasm (one file,
// and two files against each other), the results from run to run, the smart
// groups, the rules as undoable operations, and the IfcClash JSON.

import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { attachUndo, createContext, undo } from '../../src/index.js';
import { addClashRule, clashData, editClash, editClashes, editClashRule, removeClashRule } from '../../src/clash/clash.js';
import { detectClashes, parseClasses } from '../../src/ifc/clash.js';
import { toIfcClashSets } from '../../src/clash/exchange.js';
import { mergeRun, smartGroups } from '../../src/clash/results.js';
import type { ClashHit, ClashRule } from '../../src/clash/types.js';
import { openIfc } from '../../src/ifc/layer.js';
import { update } from '../../src/context/context.js';

const WINDOW_WALL = new URL( '../../apps/files/ifc/window_wall.ifc', import.meta.url );

const rule = ( changes: Partial<ClashRule> = {} ): ClashRule => ( {
	id: 'r', name: 'R', mode: 'intersection', tolerance: 0.002, clearance: 0.05, allowTouching: false, checkAll: false,
	a: { models: [], classes: '' }, b: null, ...changes,
} );

const open = async ( name: string ) => openIfc( new Uint8Array( await readFile( WINDOW_WALL ) ), name );

describe( 'detecting clashes', () => {

	it( 'finds the clashes of one file as IfcClash does', async () => {

		const file = await open( 'window_wall.ifc' );
		try {

			const hard = await detectClashes( [ { id: 'm1', file } ], rule() );
			expect( hard.elements ).toEqual( { a: 6, b: 6 } );
			expect( hard.hits ).toHaveLength( 1 );
			expect( hard.hits[ 0 ]!.type ).toBe( 'protrusion' );
			expect( hard.hits[ 0 ]!.distance ).toBeCloseTo( 0.05, 3 );
			expect( hard.hits[ 0 ]!.a.model ).toBe( 'm1' );
			expect( hard.hits[ 0 ]!.a.guid ).toMatch( /^[0-9A-Za-z_$]{22}$/ );
			expect( hard.hits[ 0 ]!.a.storey ).toBe( 'My Storey' );

			const clearance = await detectClashes( [ { id: 'm1', file } ], rule( { mode: 'clearance' } ) );
			expect( clearance.hits ).toHaveLength( 5 );
			expect( clearance.hits.every( ( hit ) => hit.type === 'clearance' ) ).toBe( true );

		} finally {

			file.dispose();

		}

	} );

	it( 'tests the models of a federation against each other', async () => {

		const first = await open( 'first.ifc' );
		const second = await open( 'second.ifc' );
		try {

			// the same file twice: each wall of the first is on its copy in the second, face on face
			const { hits, elements } = await detectClashes(
				[ { id: 'first', file: first }, { id: 'second', file: second } ],
				rule( { mode: 'clearance', a: { models: [ 'first' ], classes: 'IfcWall' }, b: { models: [ 'second' ], classes: 'IfcWall' } } ),
			);
			// the sample has two walls
			expect( elements ).toEqual( { a: 2, b: 2 } );
			expect( hits.length ).toBeGreaterThan( 0 );
			for ( const hit of hits ) {

				expect( hit.a.model ).toBe( 'first' );
				expect( hit.b.model ).toBe( 'second' );
				expect( hit.a.ifcClass ).toBe( 'IfcWall' );

			}

		} finally {

			first.dispose();
			second.dispose();

		}

	} );

	it( 'finds nothing when a group has no element', async () => {

		// the clash tree of the wasm fails on an empty group: detectClashes() does not call it
		const file = await open( 'window_wall.ifc' );
		try {

			const { hits, elements } = await detectClashes( [ { id: 'm1', file } ], rule( { a: { models: [], classes: 'IfcWall' }, b: { models: [], classes: 'IfcSlab' } } ) );
			expect( elements ).toEqual( { a: 2, b: 0 } );
			expect( hits ).toEqual( [] );

		} finally {

			file.dispose();

		}

	} );

	it( 'reads the classes of a group', () => {

		expect( parseClasses( '' ) ).toEqual( { include: [ 'IfcElement' ], exclude: [ 'IfcFeatureElement' ] } );
		expect( parseClasses( 'IfcBeam, IfcColumn' ).include ).toEqual( [ 'IfcBeam', 'IfcColumn' ] );
		expect( parseClasses( 'IfcElement, !IfcWall' ) ).toEqual( { include: [ 'IfcElement' ], exclude: [ 'IfcWall', 'IfcFeatureElement' ] } );

	} );

} );

const hit = ( a: string, b: string, at: number ): ClashHit => ( {
	a: { guid: a, model: 'm', ifcClass: 'IfcBeam', name: a },
	b: { guid: b, model: 'm', ifcClass: 'IfcDuctSegment', name: b },
	type: 'pierce',
	distance: 0.1,
	p1: [ at, 0, 0 ],
	p2: [ at, 0, 0 ],
} );

describe( 'the results from run to run', () => {

	it( 'keeps the status of a clash, resolves one that is gone, and reopens one that comes back', () => {

		const first = mergeRun( [ hit( 'A', 'B', 0 ), hit( 'C', 'D', 10 ) ], [], '2026-12-01T00:00:00Z' );
		expect( first.map( ( clash ) => clash.status ) ).toEqual( [ 'new', 'new' ] );
		const edited = first.map( ( clash ) => ( clash.key === 'A-B' ? { ...clash, status: 'active' as const, comment: 'lower the duct' } : clash ) );

		const second = mergeRun( [ hit( 'A', 'B', 0 ) ], edited, '2026-12-02T00:00:00Z' );
		expect( second.find( ( clash ) => clash.key === 'A-B' ) ).toMatchObject( { status: 'active', comment: 'lower the duct', found: '2026-12-01T00:00:00Z', gone: false } );
		expect( second.find( ( clash ) => clash.key === 'C-D' ) ).toMatchObject( { status: 'resolved', gone: true } );

		const third = mergeRun( [ hit( 'A', 'B', 0 ), hit( 'C', 'D', 10 ) ], second, '2026-12-03T00:00:00Z' );
		expect( third.find( ( clash ) => clash.key === 'C-D' ) ).toMatchObject( { status: 'active', gone: false } );

	} );

	it( 'groups clashes that are near each other', () => {

		const hits = [ hit( 'a', 'b', 0 ), hit( 'c', 'd', 2 ), hit( 'e', 'f', 4 ), hit( 'g', 'h', 50 ) ];
		// 0, 2 and 4 make one chain of steps of 2 m; 50 is alone
		expect( smartGroups( hits, 3 ) ).toEqual( [ 1, 1, 1, 2 ] );
		expect( smartGroups( hits, 1 ) ).toEqual( [ 1, 2, 3, 4 ] );

	} );

} );

describe( 'the clash sets of a context', () => {

	it( 'adds, edits and removes rules as undo steps', () => {

		const context = createContext();
		attachUndo( context );
		const id = addClashRule( context, { name: 'Ducts vs beams' } );
		expect( clashData( context ).rules.map( ( item ) => item.name ) ).toEqual( [ 'Ducts vs beams' ] );
		editClashRule( context, id, { mode: 'clearance', clearance: 0.1 } );
		expect( clashData( context ).rules[ 0 ] ).toMatchObject( { mode: 'clearance', clearance: 0.1 } );
		undo( context );
		expect( clashData( context ).rules[ 0 ]!.mode ).toBe( 'intersection' );
		removeClashRule( context, id );
		expect( clashData( context ).rules ).toEqual( [] );
		undo( context );
		expect( clashData( context ).rules ).toHaveLength( 1 );

	} );

	it( 'edits a clash and writes the IfcClash JSON', () => {

		const context = createContext();
		const id = addClashRule( context, { b: { models: [], classes: 'IfcBeam' } } );
		const clashes = mergeRun( [ hit( 'A', 'B', 0 ) ], [], '2026-12-01T00:00:00Z' );
		update( context, ( draft ) => {

			const entry = draft.plugins.clash as { data: { runs: Record<string, unknown> } };
			entry.data.runs[ id ] = { at: '2026-12-01T00:00:00Z', elements: { a: 1, b: 1 }, ms: 1, clashes, notes: [] };

		} );
		editClash( context, id, 'A-B', { status: 'approved', assignee: 'HVAC lead' } );
		const [ set ] = toIfcClashSets( context );
		expect( set ).toMatchObject( { name: 'Clash set 1', mode: 'intersection', tolerance: 0.002, check_all: false } );
		expect( set!.b ).toEqual( [] );
		expect( set!.clashes![ 'A-B' ] ).toMatchObject( { a_global_id: 'A', b_global_id: 'B', type: 'pierce', status: 'approved', smart_group: 1 } );

	} );

	it( 'edits many clashes in one undo step, and keeps a viewpoint from run to run', () => {

		const context = createContext();
		attachUndo( context );
		const id = addClashRule( context );
		const clashes = mergeRun( [ hit( 'A', 'B', 0 ), hit( 'C', 'D', 1 ), hit( 'E', 'F', 90 ) ], [], '2026-12-01T00:00:00Z' );
		update( context, ( draft ) => {

			const entry = draft.plugins.clash as { data: { runs: Record<string, unknown> } };
			entry.data.runs[ id ] = { at: '2026-12-01T00:00:00Z', elements: { a: 3, b: 3 }, ms: 1, clashes, notes: [] };

		} );
		const viewpoint = { target: [ 1, 2, 3 ] as [ number, number, number ], distance: 5, yaw: 45, pitch: 30 };
		expect( editClashes( context, id, [ 'A-B', 'C-D', 'X-Y' ], { status: 'active', assignee: 'MEP lead', viewpoint } ) ).toBe( 2 );
		const run = () => clashData( context ).runs[ id ]!.clashes;
		expect( run().map( ( item ) => [ item.key, item.status, item.assignee ] ) ).toEqual( [[ 'A-B', 'active', 'MEP lead' ], [ 'C-D', 'active', 'MEP lead' ], [ 'E-F', 'new', '' ]] );
		expect( mergeRun( [ hit( 'A', 'B', 0 ) ], run(), '2026-12-02T00:00:00Z' )[ 0 ]!.viewpoint ).toEqual( viewpoint );
		editClashes( context, id, [ 'A-B' ], { viewpoint: undefined } );
		expect( 'viewpoint' in run()[ 0 ]! ).toBe( false );
		undo( context );
		undo( context );
		expect( run().every( ( item ) => item.status === 'new' && ! item.viewpoint ) ).toBe( true );

	} );

} );
