// This file was generated with the assistance of an AI coding tool.
//
// The guides name only what the package has: each name a code sample of
// README.md or docs/*.md imports from @aeco-dev/bonsaiweb is an export of
// that entry, as the TypeScript checker reads it. npm run docs:check keeps
// the reference (TypeDoc) in step with the code.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import ts from 'typescript';
import { expect, it } from 'vitest';
import { ROOT } from '../helpers/source.js';

const PACKAGE = '@aeco-dev/bonsaiweb';
const entryFile = ( module: string ): string => module === PACKAGE ? `${ ROOT }/src/index.ts` : `${ ROOT }/src/${ module.slice( PACKAGE.length + 1 ) }/index.ts`;

const guides = [ 'README.md', ...readdirSync( `${ ROOT }/docs` ).filter( ( name ) => name.endsWith( '.md' ) ).map( ( name ) => `docs/${ name }` ) ];
const imports = guides.flatMap( ( guide ) => [ ...readFileSync( `${ ROOT }/${ guide }`, 'utf8' ).matchAll( /import \{([^}]+)\} from '(@aeco-dev\/bonsaiweb(?:\/[a-z]+)?)'/g ) ]
	.map( ( [ , names, module ] ) => ( { guide, module: module!, names: names!.split( ',' ).map( ( item ) => item.trim() ).filter( ( item ) => item && item !== '…' ) } ) ) );

function exportsOf( modules: string[] ): Map<string, Set<string>> {

	const files = modules.map( entryFile ).filter( ( file ) => existsSync( file ) );
	const config = ts.getParsedCommandLineOfConfigFile( `${ ROOT }/tsconfig.json`, {}, { ...ts.sys, onUnRecoverableConfigFileDiagnostic: () => {} } );
	const program = ts.createProgram( files, config?.options ?? {} );
	const checker = program.getTypeChecker();
	const out = new Map<string, Set<string>>();
	for ( const module of modules ) {

		const source = program.getSourceFile( entryFile( module ) );
		const symbol = source && checker.getSymbolAtLocation( source );
		out.set( module, new Set( symbol ? checker.getExportsOfModule( symbol ).map( ( item ) => item.name ) : [] ) );

	}

	return out;

}

it( 'imports in the guides name exports of the package', () => {

	const exported = exportsOf( [ ...new Set( imports.map( ( item ) => item.module ) ) ] );
	const wrong: string[] = [];
	for ( const { guide, module, names } of imports ) {

		for ( const name of names ) if ( ! exported.get( module )?.has( name ) ) wrong.push( `${ guide }: ${ name } from ${ module }` );

	}

	expect( imports.flatMap( ( item ) => item.names ).length ).toBeGreaterThan( 30 );
	expect( wrong ).toEqual( [] );

}, 60_000 );
