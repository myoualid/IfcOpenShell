// This file was generated with the assistance of an AI coding tool.
//
// The declarations a user compiles against: those of the build, where what
// is marked @internal is left out. They must compile alone.

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { afterAll, beforeAll, expect, it } from 'vitest';
// @ts-expect-error: a script with no types
import { guiDeclarations } from '../../scripts/build.mjs';

const ROOT = resolve( dirname( fileURLToPath( import.meta.url ) ), '../..' );
// inside the package, so the declarations find its dependencies
const out = mkdtempSync( join( ROOT, '.tmp-types-' ) ).replaceAll( '\\', '/' );
const program = (): ts.Program => ts.createProgram( [ `${ out }/index.d.ts`, `${ out }/shell/gui.d.ts` ], { strict: true, skipLibCheck: false, noEmit: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, types: [], lib: [ 'lib.es2022.d.ts', 'lib.dom.d.ts' ], baseUrl: ROOT } );

const ours = ( file: string ): boolean => file.replaceAll( '\\', '/' ).startsWith( out );
let built: ts.Program;

beforeAll( async () => {

	const tsc = createRequire( import.meta.url ).resolve( 'typescript/bin/tsc' );
	execFileSync( process.execPath, [ tsc, '-p', 'tsconfig.build.json', '--outDir', out ], { cwd: ROOT } );
	await guiDeclarations( out );
	built = program();

}, 120_000 );

afterAll( () => rmSync( out, { recursive: true, force: true } ) );

it( 'compile alone, with what is internal left out', () => {

	const errors = ts.getPreEmitDiagnostics( built ).filter( ( item ) => item.file && ours( item.file.fileName ) );
	expect( errors.map( ( item ) => `${ item.file?.fileName.slice( out.length ) }: ${ ts.flattenDiagnosticMessageText( item.messageText, '\n' ) }` ) ).toEqual( [] );

} );

it( 'carry the declarations of the gui: an app does not install @aeco-dev/gui', () => {

	const files = readdirSync( out, { recursive: true, encoding: 'utf8' } ).filter( ( file ) => file.endsWith( '.d.ts' ) );
	expect( files.filter( ( file ) => readFileSync( join( out, file ), 'utf8' ).includes( 'from \'@aeco-dev/gui\'' ) ) ).toEqual( [] );

} );
