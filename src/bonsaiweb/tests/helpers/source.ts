// This file was generated with the assistance of an AI coding tool.
//
// The source of the library, read with the TypeScript parser: its files,
// their imports, and the nodes the guard tests forbid.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

export const ROOT = resolve( dirname( fileURLToPath( import.meta.url ) ), '../..' );

// A path relative to the package, with forward slashes.
export const rel = ( path: string ): string => relative( ROOT, path ).replaceAll( '\\', '/' );

// Every file under a folder of the package, relative to it.
export function files( folder: string, keep: ( file: string ) => boolean = () => true ): string[] {

	const out: string[] = [];
	const scan = ( dir: string ): void => {

		if ( ! existsSync( dir ) ) return;
		for ( const entry of readdirSync( dir, { withFileTypes: true } ) ) {

			const path = join( dir, entry.name );
			if ( entry.isDirectory() ) scan( path );
			else if ( keep( rel( path ) ) ) out.push( rel( path ) );

		}

	};

	scan( join( ROOT, folder ) );
	return out.sort();

}

export const sources = (): string[] => files( 'src', ( file ) => file.endsWith( '.ts' ) );

export function parse( file: string ): ts.SourceFile {

	return ts.createSourceFile( file, readFileSync( join( ROOT, file ), 'utf8' ), ts.ScriptTarget.ES2022, true );

}

// Every node of a file, depth first.
export function nodes( source: ts.SourceFile ): ts.Node[] {

	const out: ts.Node[] = [];
	const visit = ( node: ts.Node ): void => {

		out.push( node );
		ts.forEachChild( node, visit );

	};

	visit( source );
	return out;

}

// Where a node is: file:line.
export function at( source: ts.SourceFile, node: ts.Node ): string {

	return `${ source.fileName }:${ source.getLineAndCharacterOfPosition( node.getStart() ).line + 1 }`;

}

export interface Imports {
	// Specifiers of `import … from` and `export … from`, not `import type`.
	static: string[];
	// Specifiers of `import( '…' )` with a literal.
	dynamic: string[];
}

export function imports( file: string ): Imports {

	const source = parse( file );
	const found: Imports = { static: [], dynamic: [] };
	for ( const node of nodes( source ) ) {

		if ( ( ts.isImportDeclaration( node ) || ts.isExportDeclaration( node ) ) && node.moduleSpecifier && ts.isStringLiteral( node.moduleSpecifier ) ) {

			const typeOnly = ts.isImportDeclaration( node ) ? node.importClause?.isTypeOnly === true : node.isTypeOnly;
			if ( ! typeOnly ) found.static.push( node.moduleSpecifier.text );

		} else if ( ts.isCallExpression( node ) && node.expression.kind === ts.SyntaxKind.ImportKeyword ) {

			const [ argument ] = node.arguments;
			if ( argument && ts.isStringLiteral( argument ) ) found.dynamic.push( argument.text );

		}

	}

	return found;

}

// The file a relative specifier names: './x.js' is './x.ts' in the source.
export function resolveImport( from: string, specifier: string ): string | null {

	if ( ! specifier.startsWith( '.' ) ) return null;
	const base = join( dirname( join( ROOT, from ) ), specifier );
	for ( const candidate of [ base.replace( /\.js$/, '.ts' ), `${ base }.ts`, join( base, 'index.ts' ) ] ) {

		if ( existsSync( candidate ) ) return rel( candidate );

	}

	return null;

}

// What a file reaches through static imports: the files, and the bare
// specifiers (the packages).
export function reach( entry: string ): { files: string[], packages: string[] } {

	const seen = new Set<string>();
	const packages = new Set<string>();
	const visit = ( file: string ): void => {

		if ( seen.has( file ) ) return;
		seen.add( file );
		for ( const specifier of imports( file ).static ) {

			const target = resolveImport( file, specifier );
			if ( target ) visit( target );
			else if ( ! specifier.startsWith( '.' ) ) packages.add( specifier );

		}

	};

	visit( entry );
	return { files: [ ...seen ].sort(), packages: [ ...packages ].sort() };

}
