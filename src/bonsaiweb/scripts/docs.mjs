// This file was generated with the assistance of an AI coding tool.
//
// Writes, from the code, the part of the docs that is never edited by hand:
//
//   docs/reference/     the API reference: TypeDoc (typedoc.json) reads the
//                       TSDoc comments and the types of each entry
//   docs/_sidebar.md    the links to those pages, between the two reference
//                       marks
//
//   npm run docs              write
//   npm run docs -- --check   fail if a file differs from what the code says

import { execFileSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { root } from './build.mjs';

const check = process.argv.includes( '--check' );
const reference = resolve( root, 'docs/reference' );
const sidebarFile = resolve( root, 'docs/_sidebar.md' );
const START = '<!-- reference:start -->';
const END = '<!-- reference:end -->';

// A checkout may turn LF into CRLF: compare the text, not the line ends.
const read = async ( file ) => ( await readFile( file, 'utf8' ) ).replaceAll( '\r\n', '\n' );

async function listFiles( dir ) {

	const out = [];
	for ( const entry of await readdir( dir, { withFileTypes: true, recursive: true } ) ) {

		if ( entry.isFile() ) out.push( relative( dir, join( entry.parentPath, entry.name ) ).replaceAll( '\\', '/' ) );

	}

	return out.sort();

}

function typedoc( out ) {

	execFileSync( process.execPath, [ resolve( root, 'node_modules/typedoc/bin/typedoc' ), '--out', out, '--treatWarningsAsErrors', '--logLevel', 'Warn' ], { cwd: root, stdio: 'inherit' } );

}

// The modules in the order of typedoc.json, and the namespaces under each.
async function sidebar( pages ) {

	const { entryPoints } = JSON.parse( await readFile( resolve( root, 'typedoc.json' ), 'utf8' ) );
	const lines = [ '  - [Index](/reference/README.md)' ];
	for ( const entry of entryPoints ) {

		const name = entry.split( '/' ).at( - 2 );
		const page = pages.includes( `${ name }.md` ) ? `${ name }.md` : `${ name }/README.md`;
		lines.push( `  - [${ name }](/reference/${ page })` );
		for ( const sub of pages.filter( ( file ) => file.startsWith( `${ name }/namespaces/` ) ) ) {

			lines.push( `    - [${ sub.split( '/' ).at( - 1 ).replace( /\.md$/, '' ) }](/reference/${ sub })` );

		}

	}

	const text = await read( sidebarFile );
	const start = text.indexOf( START ) + START.length;
	const end = text.indexOf( END );
	if ( start < START.length || end < 0 ) throw new Error( `docs/_sidebar.md has no ${ START } … ${ END }` );
	return `${ text.slice( 0, start ) }\n${ lines.join( '\n' ) }\n${ text.slice( end ) }`;

}

if ( check ) {

	const out = await mkdtemp( join( tmpdir(), 'bonsaiweb-docs-' ) );
	try {

		typedoc( out );
		const want = await listFiles( out );
		const have = await listFiles( reference );
		const differ = [
			...want.filter( ( file ) => ! have.includes( file ) ).map( ( file ) => `missing docs/reference/${ file }` ),
			...have.filter( ( file ) => ! want.includes( file ) ).map( ( file ) => `extra docs/reference/${ file }` ),
		];
		for ( const file of want.filter( ( file ) => have.includes( file ) ) ) {

			if ( await read( join( out, file ) ) !== await read( join( reference, file ) ) ) differ.push( `changed docs/reference/${ file }` );

		}

		if ( await sidebar( want ) !== await read( sidebarFile ) ) differ.push( 'changed docs/_sidebar.md' );
		if ( differ.length ) {

			console.error( `The docs differ from the code; run npm run docs:\n  ${ differ.join( '\n  ' ) }` );
			process.exitCode = 1;

		} else console.log( 'docs: up to date' );

	} finally {

		await rm( out, { recursive: true, force: true } );

	}

} else {

	typedoc( reference );
	await writeFile( sidebarFile, await sidebar( await listFiles( reference ) ) );
	console.log( 'docs: written' );

}
