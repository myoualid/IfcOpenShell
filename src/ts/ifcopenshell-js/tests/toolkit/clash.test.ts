// This file was generated with the assistance of an AI coding tool.
//
// Clash detection with the clash tree of the wasm: on a model of the tests, on
// walls drawn here, and on two files. Then the results from run to run, the
// smart groups and the JSON of IfcClash.

import { expect, vi } from 'vitest';
import { init } from 'ifcopenshell';
import { Iterator, Settings } from 'ifcopenshell/geom';
import type { File } from 'ifcopenshell';
import { type ClashDetection, type ClashGroup, type ClashHit, type ClashModel, type ClashSet, type ClashTest, type ElementShape, clashBatches, clashKey, detectClashes, insetShape, mergeRun, openShapes, smartGroups, toIfcClashSet } from 'ifcopenshell/toolkit/clash';
import { blankIfc, describe, drawWall, it, loadPlugins, modelBytes, openIfc, putDoor } from './_helper';

const INTERSECTION: ClashTest = { mode: 'intersection', tolerance: 0.002, checkAll: true };
const every: ClashGroup = { models: [], classes: '' };
const of = ( classes: string, ...models: string[] ) => ( { models, classes } );
const setOf = ( test: ClashTest, a = every, b: ClashSet[ 'b' ] = null ): ClashSet => ( { name: 'R', ...test, a, b } );

async function detect( files: File | ClashModel[], test: ClashTest, a = every, b: ClashSet[ 'b' ] = null ): Promise<ClashDetection> {

	await loadPlugins( [ 'tree', 'opencascade.trianglebvh' ] );
	return detectClashes( Array.isArray( files ) ? files : [ { id: 'm1', file: files } ], setOf( test, a, b ) );

}

describe( 'detecting clashes', () => {

	it( 'names the plugin that is not loaded', async () => {

		const file = await blankIfc();
		expect( () => detectClashes( [ { id: 'm1', file } ], setOf( INTERSECTION ) ) ).toThrow( 'opencascade.trianglebvh' );

	} );

	it( 'finds the clashes of one file as IfcClash does', async () => {

		const file = await openIfc( modelBytes( 'window_wall.ifc' ) );
		const { hits, elements } = await detect( file, { ...INTERSECTION, checkAll: false } );
		expect( elements ).toEqual( { a: 6, b: 6 } );
		expect( hits ).toHaveLength( 1 );
		expect( hits[ 0 ] ).toMatchObject( { type: 'protrusion', a: { model: 'm1', storey: 'My Storey' } } );
		expect( hits[ 0 ]!.distance ).toBeCloseTo( 0.05, 3 );
		expect( hits[ 0 ]!.a.guid ).toMatch( /^[0-9A-Za-z_$]{22}$/ );

		const clearance = await detect( file, { mode: 'clearance', clearance: 0.05, checkAll: false } );
		expect( clearance.hits.map( ( hit ) => hit.type ) ).toEqual( Array( 5 ).fill( 'clearance' ) );

	} );

	it( 'takes the elements of a group by a selector query, without openings', async () => {

		const file = await openIfc( modelBytes( 'window_wall.ifc' ) );
		const count = async ( classes: string ) => ( await detect( file, INTERSECTION, of( classes ), of( 'IfcNoSuchClass' ) ) ).elements.a;
		expect( await count( '' ) ).toBe( 6 );
		expect( await count( 'IfcWall, IfcSlab' ) ).toBe( 2 );
		expect( await count( 'IfcElement, ! IfcWall' ) ).toBe( 4 );
		const [ { GlobalId } ] = file.byType( 'IfcWall' );
		expect( ( await detect( file, INTERSECTION, { ...every, guids: [ GlobalId ] }, of( 'IfcNoSuchClass' ) ) ).elements.a ).toBe( 1 );

	} );

	it( 'finds nothing when a group has no element, or none with a shape', async () => {

		const file = await blankIfc();
		drawWall( file, [ 0, 0 ], [ 5, 0 ] );
		file.create( 'IfcElementAssembly', { GlobalId: '0000000000000000000001' } );
		expect( await detect( file, INTERSECTION, of( 'IfcWall' ), of( 'IfcSlab' ) ) ).toEqual( { hits: [], elements: { a: 1, b: 0 } } );
		expect( await detect( file, INTERSECTION, of( 'IfcWall' ), of( 'IfcElementAssembly' ) ) ).toEqual( { hits: [], elements: { a: 1, b: 1 } } );

	} );

	it( 'finds two walls that cross, as deep as the wall is thick', async () => {

		const file = await blankIfc();
		const walls = [ drawWall( file, [ 0, 0 ], [ 5, 0 ] ), drawWall( file, [ 2, - 2 ], [ 2, 2 ] ) ];
		const { hits } = await detect( file, INTERSECTION );
		expect( hits ).toHaveLength( 1 );
		const [ { a, b, type, distance, p1, p2 } ] = hits;
		expect( [ a.guid, b.guid ].sort() ).toEqual( walls.map( ( wall ) => wall.GlobalId ).sort() );
		expect( a ).toMatchObject( { model: 'm1', ifcClass: 'IfcWall', storey: 'Ground Floor' } );
		expect( type ).toBe( 'pierce' );
		expect( distance ).toBeCloseTo( 0.2 );
		// both points are where the walls cross
		for ( const [ x, y, z ] of [ p1, p2 ] ) {

			expect( Math.abs( x - 2 ) ).toBeCloseTo( 0.1 );
			expect( Math.abs( y ) ).toBeCloseTo( 0.1 );
			expect( z > 0 && z < 3 ).toBe( true );

		}

		expect( ( await detect( file, { ...INTERSECTION, tolerance: 0.25 } ) ).hits ).toEqual( [] );

	} );

	it( 'finds a wall that touches another only when touching counts', async () => {

		const file = await blankIfc();
		drawWall( file, [ 0, 0 ], [ 5, 0 ] );
		drawWall( file, [ 2, 0.1 ], [ 2, 3 ] );
		expect( ( await detect( file, INTERSECTION ) ).hits ).toEqual( [] );
		expect( ( await detect( file, { mode: 'collision', allowTouching: false } ) ).hits ).toEqual( [] );
		const { hits } = await detect( file, { mode: 'collision', allowTouching: true } );
		expect( hits ).toMatchObject( [ { type: 'collision', distance: 0 } ] );

		drawWall( file, [ 4, - 1 ], [ 4, 1 ] );
		expect( ( await detect( file, { mode: 'collision', allowTouching: false } ) ).hits ).toHaveLength( 1 );

	} );

	it( 'finds two walls that are too near, and not the same two for a smaller clearance', async () => {

		const file = await blankIfc();
		drawWall( file, [ 0, 0 ], [ 5, 0 ] );
		drawWall( file, [ 2, 0.13 ], [ 2, 3 ] );
		const { hits } = await detect( file, { mode: 'clearance', clearance: 0.05, checkAll: true } );
		expect( hits ).toHaveLength( 1 );
		expect( hits[ 0 ]!.type ).toBe( 'clearance' );
		expect( hits[ 0 ]!.distance ).toBeCloseTo( 0.03 );
		expect( ( await detect( file, { mode: 'clearance', clearance: 0.02, checkAll: true } ) ).hits ).toEqual( [] );

	} );

	it( 'gives the element of group A first, and reports a door in its own wall as IfcClash does', async () => {

		const file = await blankIfc();
		putDoor( file, drawWall( file, [ 0, 0 ], [ 5, 0 ] ) );
		const wallFirst = await detect( file, INTERSECTION, of( 'IfcWall' ), of( 'IfcDoor' ) );
		const doorFirst = await detect( file, INTERSECTION, of( 'IfcDoor' ), of( 'IfcWall' ) );
		expect( wallFirst.hits ).toMatchObject( [ { a: { ifcClass: 'IfcWall' }, b: { ifcClass: 'IfcDoor' } } ] );
		// the tree gives the door first both times
		const [ { a, b, p1, p2 } ] = doorFirst.hits;
		expect( wallFirst.hits[ 0 ] ).toMatchObject( { a: b, b: a, p1: p2, p2: p1 } );

	} );

	it( 'tests the elements of two files against each other', async () => {

		const [ first, second ] = [ await blankIfc(), await blankIfc() ];
		const wall = drawWall( first, [ 0, 0 ], [ 5, 0 ] );
		drawWall( first, [ 1, - 2 ], [ 1, 2 ] );
		const other = drawWall( second, [ 3, - 2 ], [ 3, 2 ] );
		const models = [ { id: 'first', file: first }, { id: 'second', file: second } ];
		const { hits, elements } = await detect( models, INTERSECTION, of( 'IfcWall', 'first' ), of( 'IfcWall', 'second' ) );
		expect( elements ).toEqual( { a: 2, b: 1 } );
		expect( hits ).toMatchObject( [ { a: { guid: wall.GlobalId, model: 'first' }, b: { guid: other.GlobalId, model: 'second' } } ] );
		// with no model ids, the elements of both files
		expect( ( await detect( models, INTERSECTION ) ).hits ).toHaveLength( 2 );

	} );

	it( 'tests files where their map conversion puts them, and gives the points on the map', async () => {

		const [ first, second, third ] = [ await blankIfc(), await blankIfc(), await blankIfc() ];
		const locate = ( file: File, more: Record<string, number> ) => file.create( 'IfcMapConversion', {
			SourceCRS: file.byType( 'IfcGeometricRepresentationContext' )[ 0 ],
			TargetCRS: file.create( 'IfcProjectedCRS', { Name: 'EPSG:2056' } ),
			OrthogonalHeight: 400,
			Scale: 0.001,
			...more,
		} );
		// on the map: a wall to the east, and one to the north that crosses it at 500 002, 200 001
		locate( first, { Eastings: 500000, Northings: 200000, XAxisAbscissa: 1, XAxisOrdinate: 0 } );
		drawWall( first, [ 0, 1 ], [ 5, 1 ] );
		locate( second, { Eastings: 500002, Northings: 199990, XAxisAbscissa: 0, XAxisOrdinate: 1 } );
		drawWall( second, [ 9, 0 ], [ 13, 0 ] );
		// no place on the map: it has the coordinates of the first
		drawWall( third, [ 4, 0 ], [ 4, 2 ] );
		const models = [ { id: 'first', file: first }, { id: 'second', file: second }, { id: 'third', file: third } ];
		const { hits } = await detect( models, INTERSECTION, of( '', 'first' ), of( '', 'second', 'third' ) );
		hits.sort( ( x, y ) => x.p1[ 0 ] - y.p1[ 0 ] );
		expect( hits.map( ( hit ) => hit.b.model ) ).toEqual( [ 'second', 'third' ] );
		hits.forEach( ( { distance, p1, p2 }, i ) => {

			expect( distance ).toBeCloseTo( 0.2 );
			for ( const [ x, y, z ] of [ p1, p2 ] ) {

				expect( Math.abs( x - [ 500002, 500004 ][ i ]! ) ).toBeCloseTo( 0.1 );
				expect( Math.abs( y - 200001 ) ).toBeCloseTo( 0.1 );
				expect( z > 400 && z < 403 ).toBe( true );

			}

		} );

	} );

	it( 'tests shapes that are there already, with the same results', async () => {

		const file = await openIfc( modelBytes( 'window_wall.ifc' ) );
		await loadPlugins( [ 'kernel', 'opencascade' ], [ 'kernel', 'passthrough' ], [ 'schema', 'ifc4x3_add2' ], [ 'mapping', 'ifc4x3_add2' ] );
		const [ settings, drawn ] = [ new Settings(), [] as ElementShape[] ];
		settings.set( 'use-world-coords', true );
		const iterator = new Iterator( settings, file );
		if ( iterator.initialize() ) do {

			const shape = iterator.get()!;
			const geometry = shape.asTriangulationElement()!.geometry();
			drawn.push( { guid: shape.guid(), ifcClass: shape.type(), name: shape.name(), verts: geometry.vertsBuffer(), faces: geometry.facesBuffer() } );

		} while ( iterator.next() );
		const told = ( { hits }: ClashDetection ) => hits.map( ( { a, b, type, distance } ) => [ clashKey( { a, b } ), type, distance.toFixed( 6 ), a.name, a.ifcClass, b.name, b.ifcClass ].join() ).sort();
		const walls = of( 'IfcWall, IfcSlab' );
		for ( const schema of [ 'IFC4', 'IFC4X3_ADD2' ] as const ) {

			const shapes = openShapes( drawn, schema );
			for ( const test of [ INTERSECTION, { mode: 'clearance', clearance: 0.05, checkAll: true } ] as ClashTest[] ) {

				const [ built, given, alone ] = [ await detect( file, test ), await detect( [ { id: 'm1', file, shapes } ], test ), await detect( shapes, test ) ];
				expect( built.hits.length ).toBeGreaterThan( 0 );
				expect( told( given ) ).toEqual( told( built ) );
				expect( given.hits[ 0 ]!.a.storey ).toBe( 'My Storey' ); // from the file
				expect( told( await detect( [ { id: 'm1', file: shapes, shapes } ], test ) ) ).toEqual( told( built ) );
				expect( alone.elements ).toEqual( given.elements );

			}

			expect( ( await detect( [ { id: 'm1', file, shapes } ], INTERSECTION, walls ) ).elements.a ).toBe( 2 );
			shapes.destroy();

		}

	} );

	it( 'leaves out what only touches, or overlaps by less than a tolerance', async () => {

		await loadPlugins( [ 'schema', 'ifc4' ], [ 'mapping', 'ifc4' ], [ 'kernel', 'opencascade' ], [ 'kernel', 'passthrough' ] );
		const box = ( guid: string, x: number, flip = false, up = 0 ): ElementShape => ( { guid, ifcClass: 'IfcWall', name: guid,
			verts: [ 0, 1, 2, 3, 4, 5, 6, 7 ].flatMap( ( i ) => [ x + ( i & 1 ), up + ( i >> 1 & 1 ) * 3, up + ( i >> 2 ) * 2 ] ),
			faces: [ [ 0, 2, 1 ], [ 1, 2, 3 ], [ 4, 5, 6 ], [ 5, 7, 6 ], [ 0, 1, 4 ], [ 1, 5, 4 ], [ 2, 6, 3 ], [ 3, 6, 7 ], [ 0, 4, 2 ], [ 2, 4, 6 ], [ 1, 3, 5 ], [ 3, 7, 5 ] ].flatMap( ( [ p, q, r ] ) => flip ? [ p, r, q ] : [ p, q, r ] ) } );
		for ( const flip of [ false, true ] ) insetShape( box( '', 0, flip ), 0.01 ).forEach( ( value, i ) => expect( value ).toBeCloseTo( [ [ 0.01, 0.99 ], [ 0.01, 2.99 ], [ 0.01, 1.99 ] ][ i % 3 ][ box( '', 0 ).verts[ i ] ? 1 : 0 ], 4 ) );
		for ( const [ overlap, count ] of [ [ 0, 0 ], [ 0.004, 0 ], [ 0.03, 1 ] ] ) {

			const shapes = openShapes( [ box( '0000000000000000000001', 0 ), box( '0000000000000000000002', 1 - overlap, false, 0.5 ) ].map( ( shape ) => ( { ...shape, verts: insetShape( shape, 0.005 ) } ) ) );
			expect( ( await detect( [ { id: 'm1', file: shapes, shapes } ], { mode: 'intersection', tolerance: 0, checkAll: true } ) ).hits ).toHaveLength( count );
			shapes.destroy();

		}

	} );

	it( 'finds the same in parts as at once', async () => {

		await loadPlugins( [ 'schema', 'ifc4' ], [ 'mapping', 'ifc4' ], [ 'kernel', 'opencascade' ], [ 'kernel', 'passthrough' ] );
		const guidOf = ( place: number ) => String( place ).padStart( 22, '0' );
		const boxes = Array.from( { length: 60 }, ( _, i ): ElementShape => {

			const [ x, y, z ] = [ 7, 11, 13 ].map( ( step ) => i * step % 17 / 4 ) as [ number, number, number ];
			const size = i % 9 ? 0.6 : 2.5;
			return { guid: guidOf( i ), ifcClass: i % 3 ? 'IfcWall' : 'IfcBeam', name: '',
				verts: [ 0, 1, 2, 3, 4, 5, 6, 7 ].flatMap( ( n ) => [ x + ( n & 1 ) * size, y + ( n >> 1 & 1 ) * size, z + ( n >> 2 ) * size ] ),
				faces: [ 0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 0, 1, 4, 1, 5, 4, 2, 6, 3, 3, 6, 7, 0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5 ] };

		} );
		const all = [ ...boxes.keys() ];
		const beams = all.filter( ( i ) => boxes[ i ]!.ifcClass === 'IfcBeam' );
		const walls = all.filter( ( i ) => ! beams.includes( i ) );
		const whole = openShapes( boxes );
		const models = [ { id: 'm1', file: whole, shapes: whole } ];
		for ( const test of [ { ...INTERSECTION, tolerance: 0 }, { mode: 'clearance', clearance: 0.3, checkAll: true } ] as ClashTest[] ) for ( const [ a, b, groupA, groupB ] of [ [ all, null, '', '' ], [ beams, walls, 'IfcBeam', 'IfcWall' ], [ all, beams, '', 'IfcBeam' ] ] as [ number[], number[] | null, string, string ][] ) {

			const once = await detect( models, test, of( groupA ), b && of( groupB ) );
			expect( once.hits.length ).toBeGreaterThan( 5 );
			for ( const triangles of [ 1, 100, 1e6 ] ) {

				const parts = clashBatches( boxes, a, b, { within: test.mode === 'clearance' ? test.clearance : 0, triangles } );
				expect( parts.length > 3 ).toBe( triangles < 1000 );
				const found = [];
				for ( const part of parts ) {

					const places = [ ...new Set( [ ...part.a, ...part.b ] ) ];
					if ( triangles === 100 ) expect( places.length * 12 ).toBeLessThanOrEqual( 100 );
					const shapes = openShapes( places.map( ( i ) => boxes[ i ]! ) );
					const [ sideA, sideB ] = [ part.a, part.b ].map( ( side ) => ( { ...every, guids: side.map( guidOf ) } ) );
					found.push( ...( await detect( [ { id: 'm1', file: shapes, shapes } ], test, sideA, sideB ) ).hits );
					shapes.destroy();

				}

				const told = ( hits: ClashHit[] ) => [ ...new Set( hits.map( ( hit ) => `${ clashKey( hit ) } ${ hit.distance.toFixed( 6 ) }` ) ) ].sort();
				expect( told( found ) ).toEqual( told( once.hits ) );

			}

		}

		whole.destroy();

	} );

	it( 'gives a very large shape one part with many of its neighbours', () => {

		const slab = { verts: [ 0, 0, 0, 100, 1, 1 ], faces: Array<number>( 3000 ).fill( 0 ) }; // 1,000 triangles
		const pipes = Array.from( { length: 100 }, ( _, i ) => ( { verts: [ i, 0, 0.5, i + 0.5, 1, 2 ], faces: Array<number>( 30 ).fill( 0 ) } ) ); // of 10
		const parts = clashBatches( [ slab, ...pipes ], [ 0, ...pipes.keys() ], null, { triangles: 20 } );
		expect( parts.length ).toBeLessThan( 3 );

	} );

	it( 'keeps the names of shapes, and has a proxy for a class that the schema does not know', async () => {

		await loadPlugins( [ 'schema', 'ifc4' ] );
		const [ verts, faces ] = [ [ 0, 0, 0, 1e-7, 0, 0, 0, - 2.5, 1e21 ], [ 0, 1, 2 ] ];
		const shapes = openShapes( [
			{ guid: '0000000000000000000001', ifcClass: 'IfcDoor', name: "L'entrée \\ 門 😀", verts, faces },
			{ guid: '0000000000000000000002', ifcClass: 'IfcBearing', name: '', verts, faces },
			{ guid: '', ifcClass: 'IfcWall', name: 'No GlobalId', verts, faces },
			{ guid: '0000000000000000000003', ifcClass: 'IfcWall', name: 'No shape', verts: [], faces: [] },
			{ guid: '0000000000000000000004', ifcClass: 'IfcWall', name: 'No surface', verts: [ 0, 0, 0, 1, 0, 0, 0, 0, 0 ], faces: [ 0, 1, 2 ] },
		] );
		expect( shapes.byType( 'IfcProduct' ).map( ( element ) => [ element.isA(), element.GlobalId, element.Name ] ).sort( ( a, b ) => a[ 1 ].localeCompare( b[ 1 ] ) ) ).toEqual( [ [ 'IfcDoor', '0000000000000000000001', "L'entrée \\ 門 😀" ], [ 'IfcBuildingElementProxy', '0000000000000000000002', '' ] ] );
		expect( shapes.byType( 'IfcCartesianPointList3D' )[ 0 ]!.CoordList ).toEqual( [ [ 0, 0, 0 ], [ 1e-7, 0, 0 ], [ 0, - 2.5, 1e21 ] ] );
		shapes.destroy();

	} );

	it( 'builds the shapes with the kernel that it is asked for', async () => {

		await loadPlugins( [ 'kernel', 'manifold' ], [ 'tree', 'opencascade.trianglebvh' ] );
		const file = await blankIfc();
		drawWall( file, [ 0, 0 ], [ 5, 0 ] );
		drawWall( file, [ 2, - 2 ], [ 2, 2 ] );
		const [ { distance } ] = detectClashes( [ { id: 'm1', file } ], setOf( INTERSECTION ), { geometryLibrary: 'hybrid-manifold-opencascade' } ).hits;
		expect( distance ).toBeCloseTo( 0.2, 6 );
		expect( () => detectClashes( [ { id: 'm1', file } ], setOf( INTERSECTION ), { geometryLibrary: 'no-such-kernel' } ) ).toThrow();

	} );

	it( 'frees the tree when a file cannot be tested', async () => {

		await loadPlugins( [ 'tree', 'opencascade.trianglebvh' ] );
		const tree = ( await init() ).raw.geom.createTree( 'opencascade.trianglebvh' )!;
		const destroy = vi.spyOn( Object.getPrototypeOf( tree ), 'destroy' );
		const file = await openIfc( modelBytes( 'window_wall.ifc' ), { lazy: true } );
		expect( () => detectClashes( [ { id: 'm1', file } ], setOf( INTERSECTION ) ) ).toThrow( 'lazy' );
		expect( destroy ).toHaveBeenCalledTimes( 1 );
		destroy.mockRestore();
		tree.destroy();

	} );

} );

const hit = ( a: string, b: string, at: number ): ClashHit => ( {
	a: { guid: a, model: 'm', ifcClass: 'IfcBeam', name: a, storey: '' },
	b: { guid: b, model: 'm', ifcClass: 'IfcDuctSegment', name: b, storey: '' },
	type: 'pierce',
	distance: 0.1,
	p1: [ at, 0, 0 ],
	p2: [ at, 0, 0 ],
} );

describe( 'the results from run to run', () => {

	it( 'keeps the status of a clash, resolves one that is gone, and reopens one that comes back', () => {

		const first = mergeRun( [ hit( 'A', 'B', 0 ), hit( 'C', 'D', 10 ) ], [], '2026-12-01T00:00:00Z' );
		expect( first.map( ( clash ) => clash.status ) ).toEqual( [ 'new', 'new' ] );
		const edited = first.map( ( clash ) => ( clash.key === 'A-B' ? { ...clash, status: 'active' as const, comment: 'lower the duct', viewpoint: 7 } : clash ) );

		// the same two elements in the other order are the same clash
		const second = mergeRun( [ hit( 'B', 'A', 1 ) ], edited, '2026-12-02T00:00:00Z' );
		expect( second ).toMatchObject( [
			{ key: 'A-B', status: 'active', comment: 'lower the duct', viewpoint: 7, found: '2026-12-01T00:00:00Z', gone: false, p1: [ 1, 0, 0 ] },
			{ key: 'C-D', status: 'resolved', gone: true },
		] );

		const third = mergeRun( [ hit( 'A', 'B', 0 ), hit( 'C', 'D', 10 ) ], second, '2026-12-03T00:00:00Z' );
		expect( third.find( ( clash ) => clash.key === 'C-D' ) ).toMatchObject( { status: 'active', gone: false } );

	} );

	it( 'puts the largest group first, and the deepest clash of a group first', () => {

		const deep = { ...hit( 'E', 'F', 51 ), distance: 0.3 };
		const clashes = mergeRun( [ hit( 'A', 'B', 0 ), hit( 'C', 'D', 50 ), deep ], [], '2026-12-01T00:00:00Z' );
		expect( clashes.map( ( { key, group } ) => [ key, group ] ) ).toEqual( [[ 'E-F', 1 ], [ 'C-D', 1 ], [ 'A-B', 2 ]] );

	} );

	it( 'groups clashes that are near each other', () => {

		const hits = [ hit( 'a', 'b', 0 ), hit( 'c', 'd', 2 ), hit( 'e', 'f', 4 ), hit( 'g', 'h', 50 ) ];
		// 0, 2 and 4 make one chain of steps of 2 m; 50 is alone
		expect( smartGroups( hits, 3 ) ).toEqual( [ 1, 1, 1, 2 ] );
		expect( smartGroups( hits, 1 ) ).toEqual( [ 1, 2, 3, 4 ] );
		expect( smartGroups( [], 3 ) ).toEqual( [] );

	} );

	it( 'gives a pair of elements one key', () => {

		expect( clashKey( hit( 'A', 'B', 0 ) ) ).toBe( 'A-B' );
		expect( clashKey( hit( 'B', 'A', 0 ) ) ).toBe( 'A-B' );

	} );

	it( 'writes the JSON of IfcClash, without the clashes that are gone', () => {

		const before = mergeRun( [ hit( 'X', 'Y', 0 ) ], [], '2026-12-01T00:00:00Z' );
		const clashes = mergeRun( [ hit( 'B', 'A', 0 ) ], before, '2026-12-02T00:00:00Z' );
		const paths = { arc: 'arc.ifc', str: 'str.ifc' };
		expect( toIfcClashSet( setOf( INTERSECTION, of( 'IfcBeam', 'str' ), every ), clashes, paths ) ).toEqual( {
			name: 'R',
			mode: 'intersection',
			tolerance: 0.002,
			check_all: true,
			a: [ { file: 'str.ifc', mode: 'i', selector: 'IfcBeam' } ],
			b: [ { file: 'arc.ifc', mode: 'a' }, { file: 'str.ifc', mode: 'a' } ],
			clashes: { 'B-A': { a_global_id: 'B', b_global_id: 'A', a_ifc_class: 'IfcBeam', b_ifc_class: 'IfcDuctSegment', a_name: 'B', b_name: 'A', type: 'pierce', p1: [ 0, 0, 0 ], p2: [ 0, 0, 0 ], distance: 0.1, smart_group: 1 } },
		} );
		const collision = toIfcClashSet( setOf( { mode: 'collision', allowTouching: true } ), [], paths );
		expect( collision ).toMatchObject( { allow_touching: true, clashes: {} } );
		expect( collision ).not.toHaveProperty( 'b' );

	} );

} );
