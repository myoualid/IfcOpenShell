// This file was generated with the assistance of an AI coding tool.
//
// The declarations a user compiles against: those of the build, where what
// is marked @internal is left out. They must compile alone, and the public
// API must speak of elements by GlobalId, never by the viewer's numbers.

import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import ts from 'typescript';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { ROOT } from '../helpers/source.js';

// inside the package, so the declarations find its dependencies
const out = mkdtempSync( join( ROOT, '.tmp-types-' ) ).replaceAll( '\\', '/' );
const program = (): ts.Program => ts.createProgram( [ `${ out }/index.d.ts` ], { strict: true, skipLibCheck: false, noEmit: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, types: [], lib: [ 'lib.es2022.d.ts', 'lib.dom.d.ts' ], baseUrl: ROOT } );
const ours = ( file: string ): boolean => file.replaceAll( '\\', '/' ).startsWith( out );
let built: ts.Program;

beforeAll( () => {

	const tsc = createRequire( import.meta.url ).resolve( 'typescript/bin/tsc' );
	execFileSync( process.execPath, [ tsc, '-p', 'tsconfig.build.json', '--outDir', out ], { cwd: ROOT } );
	built = program();

}, 120_000 );

afterAll( () => rmSync( out, { recursive: true, force: true } ) );

it( 'compile alone, with what is internal left out', () => {

	const errors = ts.getPreEmitDiagnostics( built ).filter( ( item ) => item.file && ours( item.file.fileName ) );
	expect( errors.map( ( item ) => `${ item.file?.fileName.slice( out.length ) }: ${ ts.flattenDiagnosticMessageText( item.messageText, '\n' ) }` ) ).toEqual( [] );

} );

it( 'name no viewer number: no objectId, no sourceId', () => {

	const checker = built.getTypeChecker();
	const index = built.getSourceFile( `${ out }/index.d.ts` );
	const moduleSymbol = index && checker.getSymbolAtLocation( index );
	expect( moduleSymbol ).toBeDefined();
	const seen = new Set<ts.Type>();
	const found: string[] = [];
	const visit = ( type: ts.Type, path: string ): void => {

		if ( seen.has( type ) ) return;
		seen.add( type );
		const declared = type.getSymbol()?.declarations?.[ 0 ]?.getSourceFile().fileName;
		if ( declared && ! ours( declared ) ) return;
		if ( type.isUnionOrIntersection() ) for ( const member of type.types ) visit( member, path );
		for ( const argument of ( type as ts.TypeReference ).typeArguments ?? [] ) visit( argument, path );
		for ( const signature of [ ...type.getCallSignatures(), ...type.getConstructSignatures() ] ) {

			for ( const parameter of signature.getParameters() ) visit( checker.getTypeOfSymbol( parameter ), `${ path }( ${ parameter.name } )` );
			visit( signature.getReturnType(), `${ path }()` );

		}

		for ( const property of type.getProperties() ) {

			if ( /^(objectId|sourceId)$/.test( property.name ) ) found.push( `${ path }.${ property.name }` );
			visit( checker.getTypeOfSymbol( property ), `${ path }.${ property.name }` );

		}

	};

	for ( const symbol of checker.getExportsOfModule( moduleSymbol! ) ) {

		const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol( symbol ) : symbol;
		visit( target.flags & ts.SymbolFlags.Type ? checker.getDeclaredTypeOfSymbol( target ) : checker.getTypeOfSymbol( target ), symbol.name );

	}

	expect( checker.getExportsOfModule( moduleSymbol! ).length ).toBeGreaterThan( 150 );
	expect( found ).toEqual( [] );

} );
