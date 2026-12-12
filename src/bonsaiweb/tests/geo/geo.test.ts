// This file was generated with the assistance of an AI coding tool.
//
// The globe in Node: places on the ellipsoid, the tile tree of a
// tileset.json, and context.geo (saved, undone). The browser test
// (tests/browser/ui/apps.spec.mjs, World) streams real tiles.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ecefToGeodetic, enuToEcef, geodeticToEcef, rigidInverse, transformPoint } from '../../src/geo/geodesy.js';
import { readTiles, tileMetric } from '../../src/geo/tiles.js';
import { addTileset, flyTo, removeTileset, setGlobe, setPins, setTileColors } from '../../src/geo/globe.js';
import { createContext, isBonsaiError, on } from '../../src/context/index.js';
import { dataOf } from '../../src/context/context.js';
import { readContextFiles, writeContextFiles } from '../../src/context/files/context-files.js';
import { attachUndo, undo } from '../../src/undo/index.js';
import { createEngine } from '../../src/engine/engine.js';
import { fakeViewer } from '../helpers/fake-viewer.js';
import { tick } from '../helpers/scene.js';

const close = ( a: number, b: number, digits = 6 ): void => expect( a ).toBeCloseTo( b, digits );

describe( 'places on the ellipsoid', () => {

	it( 'goes to earth-centred coordinates and back', () => {

		for ( const [ lat, lon, h ] of [[ 0, 0, 0 ], [ 34.02, - 6.84, 30 ], [ - 33.9, 151.2, 1200 ], [ 89.9, 10, 5 ], [ - 60, - 179.5, 0 ]] as const ) {

			const back = ecefToGeodetic( geodeticToEcef( lat, lon, h ) );
			close( back.lat, lat, 8 );
			close( back.lon, lon, 8 );
			close( back.h, h, 4 );

		}

		expect( geodeticToEcef( 0, 0, 0 ) ).toEqual( [ 6378137, 0, 0 ] );

	} );

	it( 'puts the east-north-up frame of a place at the place, with up away from the centre', () => {

		const frame = enuToEcef( 34.02, - 6.84 );
		const origin = ecefToGeodetic( transformPoint( frame, [ 0, 0, 0 ] ) );
		close( origin.lat, 34.02 );
		close( origin.h, 0, 4 );
		close( ecefToGeodetic( transformPoint( frame, [ 0, 0, 100 ] ) ).h, 100, 4 );
		// 1 km north is 1 / 111 degree of latitude, approximately
		close( ecefToGeodetic( transformPoint( frame, [ 0, 1000, 0 ] ) ).lat - 34.02, 0.009, 3 );
		const p: [ number, number, number ] = [ 120, - 40, 7 ];
		const back = transformPoint( rigidInverse( frame ), transformPoint( frame, p ) );
		back.forEach( ( v, i ) => close( v, p[ i ]!, 6 ) );

	} );

} );

describe( 'the tile tree', () => {

	const json = JSON.parse( readFileSync( new URL( '../../apps/files/world/tileset.json', import.meta.url ), 'utf8' ) );
	const tiles = readTiles( json, new URL( 'https://tiles.example.com/world/tileset.json' ) );

	it( 'reads the globe levels and the region tiles, with their parents and URLs', () => {

		expect( tiles.map( ( t ) => t.key ) ).toEqual( [ 'globe/0', 'site/12/1970/1635', 'site/13/3940/3270', 'site/13/3941/3270', 'site/13/3940/3271', 'site/13/3941/3271' ] );
		const parent = tiles[ 1 ]!;
		expect( parent.parent ).toBeNull();
		expect( parent.children.map( ( t ) => t.key ) ).toHaveLength( 4 );
		expect( tiles[ 2 ]!.parent ).toBe( parent );
		expect( tiles[ 0 ]!.url ).toBe( 'https://tiles.example.com/world/globe/0.ifcview' );

	} );

	it( 'measures the globe by eye height and a tile by the distance to its box', () => {

		const above = geodeticToEcef( 34.02, - 6.84, 5000 );
		close( tileMetric( tiles[ 0 ]!, above ), 5000, 2 );
		// right above the tile: the distance to the top of its box (400 m)
		close( tileMetric( tiles[ 1 ]!, above ), 4600, - 1 );
		expect( tileMetric( tiles[ 1 ]!, geodeticToEcef( 40, 10, 5000 ) ) ).toBeGreaterThan( 1e6 );

	} );

} );

describe( 'context.geo', () => {

	it( 'is one undo step for each change, and null with no globe', async () => {

		const context = createContext();
		attachUndo( context );
		expect( context.geo ).toBeNull();
		await addTileset( context, 'https://tiles.example.com/world/tileset.json', { memoryMB: 320 } );
		expect( context.geo ).toMatchObject( { atmosphere: true, sky: true, tilesets: [ { url: 'https://tiles.example.com/world/tileset.json', memoryMB: 320, fadeMs: 400 } ] } );
		await setPins( context, [ { id: 'rabat', lat: 34.02, lon: - 6.84, label: 'Rabat' } ] );
		expect( context.geo!.pins[ 0 ] ).toMatchObject( { id: 'rabat', height: 0, maxHeight: 1e9, occlude: true } );
		await setTileColors( context, { 'road.motorway': '#f0f0f0' } );
		await setGlobe( context, { sun: { azimuth: 235, elevation: 38 } } );
		expect( context.geo!.sun ).toEqual( { azimuth: 235, elevation: 38 } );
		undo( context );
		expect( context.geo!.sun ).toBeNull();
		undo( context );
		expect( context.geo!.colors ).toEqual( {} );
		await setGlobe( context, null );
		expect( context.geo ).toBeNull();

	} );

	it( 'refuses wrong arguments', async () => {

		const context = createContext();
		const code = ( promise: Promise<unknown> ): Promise<string> => promise.then( () => 'resolved', ( error ) => ( isBonsaiError( error ) ? error.code : String( error ) ) );
		expect( await code( setPins( context, [ { id: 'a', lat: 0, lon: 0 }, { id: 'a', lat: 1, lon: 1 } ] ) ) ).toBe( 'INVALID_ARGUMENT' );
		expect( await code( addTileset( context, '' ) ) ).toBe( 'INVALID_ARGUMENT' );
		expect( await code( removeTileset( context, '/none.json' ) ) ).toBe( 'NOT_FOUND' );
		expect( await code( flyTo( context, { lat: 0, lon: 0, distance: 100 } ) ) ).toBe( 'NOT_ALLOWED' );

	} );

	it( 'is saved and opened again', async () => {

		const context = createContext();
		await addTileset( context, '/tiles/tileset.json' );
		await setPins( context, [ { id: 'a', lat: 1, lon: 2, maxHeight: 5000 }, { id: 'b', lat: 3, lon: 4 } ] );
		const written = writeContextFiles( dataOf( context ), new Map() );
		const opened = readContextFiles( written.files.map( ( file ) => ( { path: file.name, bytes: file.data } ) ) );
		expect( opened.data.geo ).toEqual( context.geo );

	} );

	it( 'reports a viewer with no globe calls', async () => {

		const engine = await createEngine( null, { viewerApi: fakeViewer() } );
		const context = createContext( engine );
		const errors: string[] = [];
		on( context, 'error', ( { source, message } ) => errors.push( `${ source }: ${ message }` ) );
		await setGlobe( context, {} ).catch( () => undefined );
		await tick();
		expect( errors ).toEqual( [ expect.stringMatching( /^viewer\.geo: the viewer has no globe calls/ ) ] );

	} );

} );
