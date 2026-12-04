// This file was generated with the assistance of an AI coding tool.
//
// The geometry of an IFC file, as the desktop GeometryStreamer makes it:
// shapes, with the desktop's element filter and context priority.

import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { openIfc } from '../../src/ifc/index.js';
import { KERNEL, KERNEL_PLUGINS } from '../../src/ifc/runtime.js';
import { elementFilter, iteratorThreads, prioritisedContexts, streamShapes } from '../../src/ifc/stream.js';
import type { Shape } from '../../src/ifc/stream.js';

const WINDOW_WALL = new URL( '../../app/files/ifc/window_wall.ifc', import.meta.url );

describe( 'the geometry kernel', () => {

	it( 'is the hybrid of its plugins', () => {

		expect( KERNEL ).toBe( `hybrid-${ KERNEL_PLUGINS.join( '-' ) }` );

	} );

	it( 'uses one iterator thread when the runtime has no thread support', () => {

		const isolated = { crossOriginIsolated: true, navigator: { hardwareConcurrency: 16 } };
		expect( iteratorThreads( undefined, {} ) ).toBe( 1 );
		expect( iteratorThreads( undefined, isolated ) ).toBe( 1 );
		expect( iteratorThreads( 4, isolated ) ).toBe( 1 );
		expect( iteratorThreads( 4, {}, true ) ).toBe( 1 );

	} );

	it( 'follows the cores, up to 8, with thread support and isolation', () => {

		const isolated = { crossOriginIsolated: true, navigator: { hardwareConcurrency: 16 } };
		expect( iteratorThreads( undefined, isolated, true ) ).toBe( 8 );
		expect( iteratorThreads( 4, isolated, true ) ).toBe( 4 );
		expect( iteratorThreads( 64, isolated, true ) ).toBe( 8 );

	} );

} );

describe( 'streamShapes', () => {

	it( 'streams window_wall one shape per element, without openings', async () => {

		const bytes = new Uint8Array( await readFile( WINDOW_WALL ) );
		const file = await openIfc( bytes, 'window_wall.ifc' );
		try {

			const { net, gross } = elementFilter( file );
			for ( const id of [ ...net, ...gross ] ) expect( file.byId( id ).isA( 'IfcOpeningElement' ) ).toBe( false );
			const contexts = prioritisedContexts( file );
			expect( contexts.length ).toBeGreaterThan( 0 );
			expect( file.byId( contexts[ 0 ]! ).get( 'ContextType' ) ).toBe( 'Model' );

			const shapes: Shape[] = [];
			const progress: number[] = [];
			const result = await streamShapes( file, { onShape: ( shape ) => shapes.push( shape ), onProgress: ( ratio ) => progress.push( ratio ) } );
			expect( result.shapeCount ).toBe( shapes.length );
			expect( shapes.length ).toBeGreaterThan( 0 );
			expect( new Set( shapes.map( ( shape ) => shape.id ) ).size ).toBe( shapes.length );
			for ( const shape of shapes ) {

				expect( shape.placement.length ).toBe( 16 );
				expect( shape.verts.length > 0 && shape.verts.length % 3 === 0 ).toBe( true );
				expect( shape.faces.length > 0 && shape.faces.length % 3 === 0 ).toBe( true );
				expect( shape.materials.length % 4 ).toBe( 0 );
				expect( shape.guid ).toHaveLength( 22 );

			}

			expect( progress.at( - 1 ) ).toBe( 1 );
			expect( result.georef.hasCoordinateOperation ).toBe( false );
			expect( result.georef.matrix.length ).toBe( 16 );

			const only = [ shapes[ 0 ]!.id ];
			const some: Shape[] = [];
			await streamShapes( file, { only, onShape: ( shape ) => some.push( shape ) } );
			expect( some.map( ( shape ) => shape.id ) ).toEqual( only );

		} finally {

			file.dispose();

		}

	} );

} );
