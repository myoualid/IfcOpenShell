// This file was generated with the assistance of an AI coding tool.

// The code samples of the docs. A reader copies them, so each one must
// parse, and each name it uses must be in the library: the exports it
// imports, the operations it runs and the tool methods it calls.
//
// A sample that contains … is a shape, not code: it is not parsed, but its
// names are checked. An operation or a tool that a page defines itself (a
// plugin example) is known from its `static id` or from `tool.Name?.`.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { transformSync } from 'esbuild';

import { installDom } from './helpers/fake.mjs';
import { pkg as root } from './helpers/scan.mjs';

installDom();
const exported = {
	index: Object.keys( await import( '../src/index.js' ) ),
	full: Object.keys( await import( '../src/full.js' ) ),
	testing: Object.keys( await import( '../src/testing.js' ) ),
};
const api = JSON.parse( fs.readFileSync( path.join( root, 'docs/reference/api.json' ), 'utf8' ) );
const operations = new Set( api.groups.flatMap( ( group ) => group.operations.map( ( entry ) => entry.id ) ) );
const tools = new Map( api.tools.map( ( entry ) => [ entry.name, new Set( entry.methods.map( ( method ) => method.name ) ) ] ) );

const pages = [ 'README.md', 'CHANGELOG.md', ...fs.readdirSync( path.join( root, 'docs' ) ).filter( ( name ) => name.endsWith( '.md' ) ).map( ( name ) => `docs/${ name }` ), ...fs.readdirSync( path.join( root, 'docs/examples' ) ).map( ( name ) => `docs/examples/${ name }` ) ];

const scripts = ( html ) => [ ...html.matchAll( /<script type="module">([\s\S]*?)<\/script>/g ) ].map( ( match ) => match[ 1 ] );

// The samples of a page: [ { code, line } ].
function samples( file ) {

	const text = fs.readFileSync( path.join( root, file ), 'utf8' ).replaceAll( '\r\n', '\n' );
	const lineOf = ( index ) => text.slice( 0, index ).split( '\n' ).length;
	if ( file.endsWith( '.html' ) ) return scripts( text ).map( ( code ) => ( { code, line: lineOf( text.indexOf( code ) ) } ) );
	const found = [];
	for ( const match of text.matchAll( /^```(js|html)\n([\s\S]*?)^```$/gm ) ) {

		const line = lineOf( match.index );
		if ( match[ 1 ] === 'js' ) found.push( { code: match[ 2 ], line } );
		else for ( const code of scripts( match[ 2 ] ) ) found.push( { code, line } );

	}

	return found;

}

const entryOf = ( specifier ) => {

	if ( /^@aeco-dev\/bonsaiweb\/full$|\/bonsai-full\.js$/.test( specifier ) ) return 'full';
	if ( /^@aeco-dev\/bonsaiweb\/testing$|\/dist\/testing\.js$/.test( specifier ) ) return 'testing';
	if ( /^@aeco-dev\/bonsaiweb$|\/dist\/bonsai\.js$/.test( specifier ) ) return 'index';
	return null;

};

test( 'the docs have samples', () => {

	assert.ok( pages.includes( 'docs/getting-started.md' ) && pages.includes( 'docs/plugins.md' ) && pages.includes( 'docs/examples/headless.html' ) );
	assert.ok( pages.flatMap( samples ).length >= 25 );

} );

test( 'each sample parses', () => {

	const problems = [];
	for ( const file of pages ) for ( const { code, line } of samples( file ) ) {

		if ( code.includes( '…' ) ) continue;
		try {

			transformSync( code, { loader: 'js', format: 'esm', logLevel: 'silent' } );

		} catch ( error ) {

			problems.push( `${ file }:${ line }: ${ error.errors?.[ 0 ]?.text ?? error.message }` );

		}

	}

	assert.deepEqual( problems, [] );

} );

test( 'each name that a sample imports is an export of that entry', () => {

	const problems = [];
	for ( const file of pages ) for ( const { code, line } of samples( file ) ) {

		for ( const match of code.matchAll( /import\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g ) ) {

			const entry = entryOf( match[ 2 ] );
			if ( ! entry ) continue;
			for ( const name of match[ 1 ].split( ',' ).map( ( part ) => part.trim().split( /\s+as\s+/ )[ 0 ] ).filter( Boolean ) ) {

				if ( ! exported[ entry ].includes( name ) ) problems.push( `${ file }:${ line }: ${ name } is not an export of ${ match[ 2 ] }` );

			}

		}

	}

	assert.deepEqual( problems, [] );

} );

test( 'each operation and each tool method that a sample names is there', () => {

	const problems = [];
	for ( const file of pages ) {

		const all = samples( file );
		// What the page defines itself.
		const own = new Set( all.flatMap( ( { code } ) => [ ...code.matchAll( /static id = '([^']+)'/g ) ].map( ( match ) => match[ 1 ] ) ) );
		const known = ( id ) => operations.has( id ) || own.has( id );
		for ( const { code, line } of all ) {

			for ( const match of code.matchAll( /\b(?:run|callTool|get)\(\s*'([a-z][A-Za-z]*\.[A-Za-z]+)'|\boperation:\s*'([^']+)'/g ) ) {

				const id = match[ 1 ] ?? match[ 2 ];
				if ( ! known( id ) ) problems.push( `${ file }:${ line }: no operation ${ id }` );

			}

			for ( const match of code.matchAll( /\bbonsai\.ops\.([a-z][A-Za-z]*)\.([a-z][A-Za-z]*)\(/g ) ) {

				if ( ! known( `${ match[ 1 ] }.${ match[ 2 ] }` ) ) problems.push( `${ file }:${ line }: no operation ${ match[ 1 ] }.${ match[ 2 ] }` );

			}

			for ( const match of code.matchAll( /\btool\.([A-Z][A-Za-z]*)(\??)\.([a-z][A-Za-z]*)\(/g ) ) {

				const [ , name, optional, method ] = match;
				if ( ! tools.has( name ) ) {

					if ( ! optional ) problems.push( `${ file }:${ line }: no tool ${ name }` );
					continue;

				}

				if ( ! tools.get( name ).has( method ) ) problems.push( `${ file }:${ line }: no tool.${ name }.${ method }()` );

			}

		}

	}

	assert.deepEqual( problems, [] );

} );
