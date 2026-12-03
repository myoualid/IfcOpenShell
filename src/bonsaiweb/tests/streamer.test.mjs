// This file was generated with the assistance of an AI coding tool.
//
// The geometry stream works as the desktop GeometryStreamer does: shapes, not
// partial .ifcview files, with the desktop's element filter and context
// priority. And the part API it replaced does not come back.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { KERNEL, KERNEL_PLUGINS } from '../src/geometry/kernel.js';
import { elementFilter, openIfc, prioritisedContextIds, streamGeometry } from '../src/geometry/ifcopenshell/streamer.js';

const SRC = fileURLToPath( new URL( '../src/', import.meta.url ) );

test( 'the kernel name is the hybrid of its plugins', () => {

	assert.equal( KERNEL, `hybrid-${ KERNEL_PLUGINS.join( '-' ) }` );

} );

test( 'window_wall streams one shape per element, without openings', async () => {

	const bytes = new Uint8Array( await readFile( new URL( 'window_wall.ifc', import.meta.url ) ) );
	const file = await openIfc( bytes, 'window_wall.ifc' );
	try {

		const { net, gross } = elementFilter( file );
		for ( const id of [ ...net, ...gross ] ) assert.ok( ! file.byId( id ).isA( 'IfcOpeningElement' ), 'openings are not streamed' );
		const contexts = prioritisedContextIds( file );
		assert.ok( contexts.length > 0 );
		assert.equal( file.byId( contexts[ 0 ] ).get( 'ContextType' ), 'Model', 'the model context comes first' );

		const shapes = [];
		const progress = [];
		const result = await streamGeometry( file, { onShape: ( shape ) => shapes.push( shape ), onProgress: ( ratio ) => progress.push( ratio ) } );
		assert.equal( result.shapeCount, shapes.length );
		assert.ok( shapes.length > 0 );
		assert.equal( new Set( shapes.map( ( shape ) => shape.id ) ).size, shapes.length, 'one shape per element' );
		for ( const shape of shapes ) {

			assert.equal( shape.placement.length, 16 );
			assert.ok( shape.verts.length > 0 && shape.verts.length % 3 === 0 );
			assert.ok( shape.faces.length > 0 && shape.faces.length % 3 === 0 );
			assert.equal( shape.materials.length % 4, 0, 'rgba per material' );
			assert.ok( shape.guid.length === 22 );

		}

		assert.equal( progress.at( - 1 ), 1 );
		assert.equal( result.georef.hasCoordinateOperation, false );
		assert.equal( result.georef.matrix.length, 16 );

		const only = [ shapes[ 0 ].id ];
		const some = [];
		await streamGeometry( file, { only, onShape: ( shape ) => some.push( shape ) } );
		assert.deepEqual( some.map( ( shape ) => shape.id ), only, '`only` limits the stream' );

	} finally {

		file.dispose();

	}

} );

async function sources( dir ) {

	const out = [];
	for ( const entry of await readdir( dir, { withFileTypes: true } ) ) {

		const full = join( dir, entry.name );
		if ( entry.isDirectory() ) {

			if ( entry.name !== 'wasm' ) out.push( ...await sources( full ) );

		} else if ( entry.name.endsWith( '.js' ) ) out.push( full );

	}

	return out;

}

test( 'models stream as shapes, never as .ifcview parts', async () => {

	const parts = /\b(appendPart|beginStream|endStream|onPart|streamParts|delivery)\b/;
	for ( const file of await sources( SRC ) ) {

		const lines = ( await readFile( file, 'utf8' ) ).split( '\n' );
		lines.forEach( ( line, index ) => assert.ok( ! parts.test( line ), `${ file }:${ index + 1 } uses the part API: ${ line.trim() }` ) );

	}

} );
