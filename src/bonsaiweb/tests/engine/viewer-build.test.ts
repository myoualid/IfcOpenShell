// This file was generated with the assistance of an AI coding tool.
//
// What the engine needs from the builds beside it: the .ifcview version of
// the C++ viewer, and the geometry kernels staged in the ifcopenshell wasm.

import { existsSync } from 'node:fs';
import { open, readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SIDECAR_FORMAT_VERSION } from '../../src/engine/constants.js';

const VIEWER_HEADER = fileURLToPath( new URL( '../../../ifcviewer/IfcViewFormat.h', import.meta.url ) );
const WASM_ROOT = fileURLToPath( new URL( '../../../ts/ifcopenshell-wasm/wasm/', import.meta.url ) );
const MANIFEST = `${ WASM_ROOT }ifcopenshell_plugins.json`;
const KERNELS = [ 'passthrough', 'opencascade', 'manifold', 'cgal', 'cgal-simple' ];

describe( 'the viewer build', () => {

	// A mismatch makes the viewer refuse every .ifcview.
	it( 'reads the .ifcview version of IfcViewFormat.h', async () => {

		const match = ( await readFile( VIEWER_HEADER, 'utf8' ) ).match( /IFCVIEW_VERSION\s*=\s*(\d+)\s*;/ );
		expect( match ).not.toBe( null );
		expect( SIDECAR_FORMAT_VERSION ).toBe( Number( match![ 1 ] ) );

	} );

} );

// The wasm is build output, not in the repository.
describe.skipIf( ! existsSync( MANIFEST ) )( 'the ifcopenshell wasm build', () => {

	it.each( KERNELS )( 'stages the kernel plugin %s as a wasm binary', async ( id ) => {

		const manifest = JSON.parse( await readFile( MANIFEST, 'utf8' ) );
		const wasm = manifest.kernel?.[ id ]?.wasm;
		expect( wasm, `manifest.kernel["${ id }"]` ).toBeTruthy();
		const path = fileURLToPath( new URL( wasm, `file:///${ WASM_ROOT.replace( /\\/g, '/' ) }` ) );
		// even passthrough is tens of KB: a smaller file is a stale stub
		expect( ( await stat( path ) ).size ).toBeGreaterThan( 1024 );
		const header = Buffer.alloc( 4 );
		const handle = await open( path, 'r' );
		try {

			await handle.read( header, 0, 4, 0 );

		} finally {

			await handle.close();

		}

		expect( [ ...header ] ).toEqual( [ 0x00, 0x61, 0x73, 0x6d ] );

	} );

} );
