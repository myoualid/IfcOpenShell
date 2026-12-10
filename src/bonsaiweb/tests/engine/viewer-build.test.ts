// This file was generated with the assistance of an AI coding tool.
//
// The .ifcview version of the engine is that of the C++ viewer beside it.

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SIDECAR_FORMAT_VERSION } from '../../src/engine/types.js';

const VIEWER_HEADER = fileURLToPath( new URL( '../../../ifcviewer/IfcViewFormat.h', import.meta.url ) );

describe( 'the viewer build', () => {

	// A mismatch makes the viewer refuse every .ifcview.
	it( 'reads the .ifcview version of IfcViewFormat.h', async () => {

		const match = ( await readFile( VIEWER_HEADER, 'utf8' ) ).match( /IFCVIEW_VERSION\s*=\s*(\d+)\s*;/ );
		expect( match ).not.toBe( null );
		expect( SIDECAR_FORMAT_VERSION ).toBe( Number( match![ 1 ] ) );

	} );

} );
