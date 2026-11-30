// This file was generated with the assistance of an AI coding tool.

// docs/reference.md is written from the code (npm run docs). It must not be
// stale, and every event must say what it carries.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { renderReference } from '../scripts/docs.mjs';

const root = path.resolve( path.dirname( fileURLToPath( import.meta.url ) ), '..' );

test( 'docs/reference.md is up to date: run npm run docs', async () => {

	const written = fs.readFileSync( path.join( root, 'docs/reference.md' ), 'utf8' ).replaceAll( '\r\n', '\n' );
	assert.equal( written, await renderReference() );

} );

test( 'every event documents its payload', async () => {

	const reference = await renderReference();
	const rows = reference.split( '## Events' )[ 1 ].split( '\n' ).filter( ( line ) => line.startsWith( '| `' ) );
	const empty = rows.filter( ( line ) => /\| *\|$/.test( line ) );
	assert.ok( rows.length > 15 );
	assert.deepEqual( empty, [] );

} );
