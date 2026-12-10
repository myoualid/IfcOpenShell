// This file was generated with the assistance of an AI coding tool.
//
// The code samples of the guides compile. Each ```ts block of README.md,
// apps/README.md and docs/ (not docs/reference, which TypeDoc writes) is a
// module that imports from @aeco-dev/bonsaiweb, type-checked strict against
// the source. A sample may use the names of CONTEXT without declaring them:
// a context, an engine, a shell… as the text around it has made them.
//
// A block the line before marks <!-- docs-check:skip --> is not compiled:
// a fragment, or code for another package.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { expect, it } from 'vitest';

const ROOT = resolve( dirname( fileURLToPath( import.meta.url ) ), '../..' );

const CONTEXT = `
type Lib = typeof import( '@aeco-dev/bonsaiweb' );
declare const container: HTMLElement;
declare const engine: import( '@aeco-dev/bonsaiweb' ).Engine;
declare const context: import( '@aeco-dev/bonsaiweb' ).Context;
declare const shell: import( '@aeco-dev/bonsaiweb' ).Shell;
declare const file: File;
declare const guid: string;
declare const modelId: string;
declare const ifcFile: import( '@aeco-dev/ifcopenshell' ).File;
declare const entity: import( '@aeco-dev/ifcopenshell' ).EntityInstance;
declare const lib: Lib;
declare const configuration: import( '@aeco-dev/bonsaiweb' ).ShellOptions;
`;

const markdown = ( dir: string ): string[] => readdirSync( `${ ROOT }/${ dir }` ).flatMap( ( name ) => {

	const path = `${ dir }/${ name }`;
	if ( statSync( `${ ROOT }/${ path }` ).isDirectory() ) return path === 'docs/reference' ? [] : markdown( path );
	return name.endsWith( '.md' ) ? [ path ] : [];

} );

const guides = [ 'README.md', 'apps/README.md', ...markdown( 'docs' ) ].filter( ( path ) => existsSync( `${ ROOT }/${ path }` ) );

interface Sample {
	guide: string;
	line: number;
	code: string;
}

function samplesOf( guide: string ): Sample[] {

	const lines = readFileSync( `${ ROOT }/${ guide }`, 'utf8' ).split( /\r?\n/ );
	const samples: Sample[] = [];
	for ( let index = 0; index < lines.length; index ++ ) {

		if ( lines[ index ]!.trim() !== '```ts' ) continue;
		const start = index + 1;
		let end = start;
		while ( end < lines.length && lines[ end ]!.trim() !== '```' ) end ++;
		if ( ! lines[ index - 1 ]?.includes( 'docs-check:skip' ) ) samples.push( { guide, line: start + 1, code: lines.slice( start, end ).join( '\n' ) } );
		index = end;

	}

	return samples;

}

const samples = guides.flatMap( samplesOf );
// TypeScript names files with forward slashes
const base = ROOT.replaceAll( '\\', '/' );
const virtual = new Map<string, string>( [
	[ `${ base }/.docs-samples/context.d.ts`, CONTEXT ],
	...samples.map( ( sample, index ): [ string, string ] => [ `${ base }/.docs-samples/sample-${ index }.ts`, `${ sample.code }\nexport {};\n` ] ),
] );

it( 'the code samples of the guides compile', () => {

	const options: ts.CompilerOptions = {
		strict: true,
		noEmit: true,
		skipLibCheck: true,
		target: ts.ScriptTarget.ES2022,
		module: ts.ModuleKind.ESNext,
		moduleResolution: ts.ModuleResolutionKind.Bundler,
		lib: [ 'lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts' ],
		types: [],
		baseUrl: ROOT,
		paths: { '@aeco-dev/bonsaiweb': [ 'src/index.ts' ], '@aeco-dev/bonsaiweb/gui': [ 'src/shell/gui.ts' ] },
	};
	const host = ts.createCompilerHost( options );
	const getSourceFile = host.getSourceFile;
	host.getSourceFile = ( name, version, ...rest ) => virtual.has( name ) ? ts.createSourceFile( name, virtual.get( name )!, version ) : getSourceFile( name, version, ...rest );
	const fileExists = host.fileExists;
	host.fileExists = ( name ) => virtual.has( name ) || fileExists( name );
	const program = ts.createProgram( [ ...virtual.keys() ], options, host );
	const errors = ts.getPreEmitDiagnostics( program ).filter( ( item ) => item.file && virtual.has( item.file.fileName ) ).map( ( item ) => {

		const index = Number( /sample-(\d+)\.ts$/.exec( item.file!.fileName )?.[ 1 ] );
		const sample = samples[ index ];
		const line = item.file!.getLineAndCharacterOfPosition( item.start ?? 0 ).line;
		return `${ sample ? `${ sample.guide }:${ sample.line + line }` : item.file!.fileName }: ${ ts.flattenDiagnosticMessageText( item.messageText, '\n' ) }`;

	} );

	// every sample is in the program, so an error in one cannot hide
	expect( program.getSourceFiles().filter( ( item ) => virtual.has( item.fileName ) ).length ).toBe( virtual.size );
	expect( samples.length ).toBeGreaterThan( 10 );
	expect( errors ).toEqual( [] );

}, 120_000 );
