// Pins the .ifcview version that the library reads to the IfcOpenShell
// viewer it is built against. Version mismatch → viewer logs
// `loadIfcViewMetadataWeb: bad .ifcview head (wrong version?)` and refuses
// to render.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { SIDECAR_FORMAT_VERSION } from '../src/viewer/load.js';

const VIEWER_HEADER = fileURLToPath( new URL( '../../../ifcviewer/IfcViewFormat.h', import.meta.url ) );

test( 'the library reads the C++ IFCVIEW_VERSION', async () => {
	const src = await readFile( VIEWER_HEADER, 'utf8' );
	const m = src.match( /IFCVIEW_VERSION\s*=\s*(\d+)\s*;/ );
	assert.ok( m, 'IFCVIEW_VERSION not found in IfcViewFormat.h' );
	assert.equal( SIDECAR_FORMAT_VERSION, Number( m[ 1 ] ) );
} );
