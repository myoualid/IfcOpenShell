// This file was generated with the assistance of an AI coding tool.
//
// The reference (TypeDoc) shows an example for each value that the package
// exports. Each export has an @example with one ```ts block: a complete
// module that imports each name it uses. All examples compile. An operation
// (defineOperation) has @function, so that TypeDoc shows it as a function.

import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { expect, it } from 'vitest';

const ROOT = resolve( dirname( fileURLToPath( import.meta.url ) ), '../..' );
const base = ROOT.replaceAll( '\\', '/' );
const options: ts.CompilerOptions = {
	strict: true,
	noEmit: true,
	skipLibCheck: true,
	target: ts.ScriptTarget.ES2022,
	module: ts.ModuleKind.ESNext,
	moduleResolution: ts.ModuleResolutionKind.Bundler,
	lib: [ 'lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts' ],
	types: [ 'node' ],
	baseUrl: ROOT,
	paths: { '@aeco-dev/bonsaiweb': [ 'src/index.ts' ] },
};

interface Example {
	name: string;
	where: string;
	code: string;
}

// the value exports of the package, each with its @example and @function tags
function exportsOf(): { examples: Example[], problems: string[] } {

	const program = ts.createProgram( [ `${ base }/src/index.ts` ], options );
	const checker = program.getTypeChecker();
	const entry = checker.getSymbolAtLocation( program.getSourceFile( `${ base }/src/index.ts` )! )!;
	const examples: Example[] = [];
	const problems: string[] = [];
	for ( const symbol of checker.getExportsOfModule( entry ) ) {

		const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol( symbol ) : symbol;
		if ( ! ( target.flags & ts.SymbolFlags.Value ) ) continue;
		const declaration = target.declarations![ 0 ]!;
		const file = declaration.getSourceFile();
		const where = `${ file.fileName.slice( base.length + 1 ) }:${ file.getLineAndCharacterOfPosition( declaration.getStart() ).line + 1 }`;
		const tags = ts.getJSDocTags( declaration );
		const blocks = tags.filter( ( tag ) => tag.tagName.text === 'example' ).map( ( tag ) => /```ts\r?\n([\s\S]*?)\r?\n```/.exec( ts.getTextOfJSDocComment( tag.comment ) ?? '' )?.[ 1 ] );
		if ( blocks.length !== 1 || ! blocks[ 0 ] ) problems.push( `${ where }: ${ symbol.name } needs one @example with a \`\`\`ts block` );
		else examples.push( { name: symbol.name, where, code: blocks[ 0 ].replaceAll( '\r', '' ) } );
		const operation = ts.isVariableDeclaration( declaration ) && declaration.initializer && ts.isCallExpression( declaration.initializer ) && declaration.initializer.expression.getText() === 'defineOperation';
		if ( operation && ! tags.some( ( tag ) => tag.tagName.text === 'function' ) ) problems.push( `${ where }: ${ symbol.name } is an operation: add @function` );

	}

	return { examples, problems };

}

it( 'each export has an example, and each operation shows as a function', () => {

	const { examples, problems } = exportsOf();
	expect( problems ).toEqual( [] );
	expect( examples.length ).toBeGreaterThan( 100 );

}, 120_000 );

it( 'the examples of the reference compile', () => {

	const { examples } = exportsOf();
	const virtual = new Map( examples.map( ( example, index ): [ string, string ] => [ `${ base }/.reference-examples/example-${ index }.ts`, `${ example.code }\nexport {};\n` ] ) );
	const host = ts.createCompilerHost( options );
	const getSourceFile = host.getSourceFile;
	host.getSourceFile = ( name, version, ...rest ) => virtual.has( name ) ? ts.createSourceFile( name, virtual.get( name )!, version ) : getSourceFile( name, version, ...rest );
	const fileExists = host.fileExists;
	host.fileExists = ( name ) => virtual.has( name ) || fileExists( name );
	const program = ts.createProgram( [ ...virtual.keys() ], options, host );
	const errors = ts.getPreEmitDiagnostics( program ).filter( ( item ) => item.file && virtual.has( item.file.fileName ) ).map( ( item ) => {

		const example = examples[ Number( /example-(\d+)\.ts$/.exec( item.file!.fileName )![ 1 ] ) ]!;
		const line = item.file!.getLineAndCharacterOfPosition( item.start ?? 0 ).line + 1;
		return `${ example.where } (${ example.name }, line ${ line } of the example): ${ ts.flattenDiagnosticMessageText( item.messageText, '\n' ) }`;

	} );
	expect( errors ).toEqual( [] );

}, 120_000 );
