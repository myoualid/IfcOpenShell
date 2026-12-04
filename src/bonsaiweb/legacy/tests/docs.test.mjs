// This file was generated with the assistance of an AI coding tool.

// docs/reference/, the reference links of docs/_sidebar.md, types/operations.d.ts
// are written from the code (npm run docs). They
// must not be stale, and every signal must say what it carries.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { renderReference, renderTypes, withReferenceLinks } from '../scripts/docs.mjs';

const root = path.resolve( path.dirname( fileURLToPath( import.meta.url ) ), '..' );

const read = ( file ) => fs.readFileSync( path.join( root, file.startsWith( 'types/' ) ? file : `../${ file }` ), 'utf8' ).replaceAll( '\r\n', '\n' );

test( 'docs/reference/ is up to date, one page for each domain: run npm run docs', async () => {

	const { files, sidebar } = await renderReference();
	assert.deepEqual( fs.readdirSync( path.join( root, '../docs/reference' ) ).sort(), Object.keys( files ).sort() );
	for ( const [ name, text ] of Object.entries( files ) ) assert.equal( read( `docs/reference/${ name }` ), text, name );
	for ( const domain of [ 'project', 'model', 'object', 'view' ] ) assert.ok( files[ `${ domain }.md` ], domain );
	const page = read( 'docs/_sidebar.md' );
	assert.equal( page, withReferenceLinks( page, sidebar ), 'docs/_sidebar.md' );

} );

test( 'the explorer data has the operations, the tools, the signals and the state', async () => {

	const api = JSON.parse( ( await renderReference() ).files[ 'api.json' ] );
	const ids = api.groups.flatMap( ( group ) => group.operations.map( ( entry ) => entry.id ) );
	assert.ok( ids.includes( 'object.setColor' ) );
	const files = api.tools.find( ( tool ) => tool.name === 'Federation' );
	assert.ok( files.methods.some( ( method ) => method.name === 'open' ) );
	assert.equal( files.methods.some( ( method ) => method.name.startsWith( '_' ) ), false, 'no private step' );
	assert.ok( api.tools.every( ( tool ) => ! ( 'kind' in tool ) ), 'a tool has no kind' );
	assert.ok( api.signals.length >= 10 );
	assert.ok( 'state' in api.state && 'context' in api.state );

} );

test( 'types/operations.d.ts is up to date: run npm run docs', async () => {

	assert.equal( read( 'types/operations.d.ts' ), await renderTypes() );

} );

test( 'every signal has a payload type and a meaning', async () => {

	const rows = ( await renderReference() ).files[ 'signals.md' ].split( '\n' ).filter( ( line ) => line.startsWith( '| `' ) );
	const untyped = rows.filter( ( line ) => /\| *\|$/.test( line ) || line.includes( '`unknown`' ) );
	assert.ok( rows.length >= 10 );
	assert.deepEqual( untyped, [] );

} );
