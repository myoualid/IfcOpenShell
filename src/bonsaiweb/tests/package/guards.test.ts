// This file was generated with the assistance of an AI coding tool.
//
// The rules of the design, checked on the source:
//
//   1. Pure data and functions: no class, no `this`, no `any`, no
//      module-level mutable state, no code that runs when a module loads.
//      The library is TypeScript only.
//   2. Layers: each folder of src imports only the folders below it. A
//      domain never imports another domain.
//   3. Pay for what you use: the main entry statically reaches no
//      ifcopenshell, no zip, no undo, no storage, no operations, no shell
//      and no gui.

import { describe, expect, it } from 'vitest';
import ts from 'typescript';
import { at, files, imports, nodes, parse, reach, resolveImport, sources } from '../helpers/source.js';

// The domains: one folder each, plain functions over the project.
export const DOMAINS = [ 'model', 'object', 'view' ];

// What each folder of src may import, besides itself.
const BELOW: Record<string, string[]> = {
	project: [],
	ifc: [ 'project' ],
	engine: [ 'project', 'ifc' ],
	undo: [ 'project', 'engine' ],
	storage: [ 'project', 'engine' ],
	operations: [ 'project', 'engine', ...DOMAINS ],
	testing: [ 'project', 'engine' ],
	shell: [ 'project', 'ifc', 'engine', 'undo', 'storage', 'operations', ...DOMAINS ],
	...Object.fromEntries( DOMAINS.map( ( domain ) => [ domain, [ 'project', 'ifc', 'engine' ]] ) ),
};

const folderOf = ( file: string ): string => file.split( '/' )[ 1 ] ?? '';

describe( 'pure data and functions', () => {

	it( 'the library is TypeScript only', () => {

		expect( files( 'src', ( file ) => /\.(c|m)?jsx?$/.test( file ) ) ).toEqual( [] );

	} );

	it( 'has no class, no this and no any', () => {

		const found: string[] = [];
		for ( const file of sources() ) {

			const source = parse( file );
			for ( const node of nodes( source ) ) {

				if ( ts.isClassDeclaration( node ) || ts.isClassExpression( node ) ) found.push( `${ at( source, node ) } class` );
				else if ( node.kind === ts.SyntaxKind.ThisKeyword ) found.push( `${ at( source, node ) } this` );
				else if ( node.kind === ts.SyntaxKind.AnyKeyword ) found.push( `${ at( source, node ) } any` );

			}

		}

		expect( found ).toEqual( [] );

	} );

	it( 'keeps no state in a module: no top-level let, var, Map or Set', () => {

		const found: string[] = [];
		for ( const file of sources() ) {

			const source = parse( file );
			for ( const statement of source.statements ) {

				if ( ! ts.isVariableStatement( statement ) ) continue;
				if ( ( statement.declarationList.flags & ( ts.NodeFlags.Let | ts.NodeFlags.Const ) ) !== ts.NodeFlags.Const ) found.push( at( source, statement ) );
				// a const that holds a collection is state too
				for ( const declaration of statement.declarationList.declarations ) {

					const value = declaration.initializer;
					if ( value && ts.isNewExpression( value ) && /^(Map|Set|WeakMap|WeakSet)$/.test( value.expression.getText() ) ) found.push( `${ at( source, declaration ) } ${ value.expression.getText() }` );

				}

			}

		}

		expect( found ).toEqual( [] );

	} );

	// A bundler drops a module that a page does not use only if loading it
	// does nothing: each call at the top of a module is marked pure.
	it( 'runs no code when a module loads', () => {

		const found: string[] = [];
		for ( const file of sources() ) {

			const source = parse( file );
			for ( const statement of source.statements ) {

				if ( ts.isExpressionStatement( statement ) ) found.push( `${ at( source, statement ) } statement` );
				if ( ! ts.isVariableStatement( statement ) ) continue;
				const visit = ( node: ts.Node ): void => {

					if ( ts.isFunctionLike( node ) ) return;
					if ( ts.isCallExpression( node ) || ts.isNewExpression( node ) ) {

						if ( ! /\/\*\s*[@#]__PURE__\s*\*\//.test( source.text.slice( node.getFullStart(), node.getStart() ) ) ) found.push( `${ at( source, node ) } ${ node.getText().slice( 0, 40 ) }` );
						return;

					}

					ts.forEachChild( node, visit );

				};

				visit( statement );

			}

		}

		expect( found ).toEqual( [] );

	} );

} );

describe( 'layers', () => {

	it( 'each folder imports only the folders below it', () => {

		const found: string[] = [];
		for ( const file of sources() ) {

			const folder = folderOf( file );
			const allowed = BELOW[ folder ];
			if ( ! allowed ) continue;
			for ( const specifier of imports( file ).static ) {

				const target = resolveImport( file, specifier );
				if ( ! target || ! target.startsWith( 'src/' ) || target.split( '/' ).length < 3 ) continue;
				const other = folderOf( target );
				if ( other !== folder && ! allowed.includes( other ) ) found.push( `${ file } → ${ target }` );

			}

		}

		expect( found ).toEqual( [] );

	} );

	// A folder's index.ts is its public part: what the entries give to the
	// users. The library itself imports the module that declares a name.
	it( 'a folder imports the modules of another folder, never its index', () => {

		const found: string[] = [];
		for ( const file of sources().filter( ( file ) => file !== 'src/index.ts' ) ) {

			const source = parse( file );
			for ( const node of nodes( source ) ) {

				const specifier = ( ts.isImportDeclaration( node ) || ts.isExportDeclaration( node ) ) && node.moduleSpecifier && ts.isStringLiteral( node.moduleSpecifier ) ? node.moduleSpecifier.text
					: ts.isCallExpression( node ) && node.expression.kind === ts.SyntaxKind.ImportKeyword && node.arguments[ 0 ] && ts.isStringLiteral( node.arguments[ 0 ] ) ? node.arguments[ 0 ].text : null;
				const target = specifier ? resolveImport( file, specifier ) : null;
				if ( target && target.endsWith( '/index.ts' ) && folderOf( target ) !== folderOf( file ) ) found.push( `${ file } → ${ target }` );

			}

		}

		expect( found ).toEqual( [] );

	} );

	it( 'every folder of src is a known layer', () => {

		const folders = new Set( sources().filter( ( file ) => file.split( '/' ).length > 2 ).map( folderOf ) );
		expect( [ ...folders ].filter( ( folder ) => ! BELOW[ folder ] ) ).toEqual( [] );

	} );

} );

describe( 'pay for what you use', () => {

	const LAZY = [ /^ifcopenshell/, /^@ifcopenshell\//, /^@aeco-dev\/(gui|layout)/ ];
	// the folders a domain does not need
	const OPT_IN = [ 'undo', 'storage', 'operations', 'shell', 'testing' ];

	// The package has one entry. What a page does not import, the bundler
	// drops (scripts/size.mjs measures the pages); what is heavy loads by
	// dynamic import, so the entry itself never imports it.
	it( 'the entry reaches ifcopenshell, the gui and the layout by dynamic import only', () => {

		const { files: reached, packages } = reach( 'src/index.ts' );
		expect( packages.filter( ( name ) => LAZY.some( ( pattern ) => pattern.test( name ) ) ) ).toEqual( [] );
		expect( reached.filter( ( file ) => folderOf( file ) === 'ifc' && ! file.endsWith( '/helpers.ts' ) && ! file.endsWith( '/index.ts' ) ) ).toEqual( [] );
		expect( reached.filter( ( file ) => /^src\/shell\/(shell|gui|ribbon|progress|drop)\.ts$|^src\/shell\/panels\/(?!index)/.test( file ) ) ).toEqual( [] );

	} );

	it( 'a domain entry reaches no opt-in module', () => {

		const found: string[] = [];
		for ( const domain of DOMAINS ) {

			const entry = `src/${ domain }/index.ts`;
			if ( ! files( 'src', ( file ) => file === entry ).length ) continue;
			for ( const file of reach( entry ).files ) if ( OPT_IN.includes( folderOf( file ) ) ) found.push( `${ entry } → ${ file }` );

		}

		expect( found ).toEqual( [] );

	} );

	it( 'the engine reaches ifc/ by dynamic import only', () => {

		const found: string[] = [];
		for ( const file of sources().filter( ( file ) => folderOf( file ) === 'engine' ) ) {

			for ( const specifier of imports( file ).static ) {

				const target = resolveImport( file, specifier );
				if ( target && folderOf( target ) === 'ifc' ) found.push( `${ file } → ${ target }` );

			}

		}

		expect( found ).toEqual( [] );

	} );

	// The viewer takes shapes; the .ifcview part API it replaced stays out.
	it( 'streams models as shapes, never as .ifcview parts', () => {

		const parts = /\b(appendPart|beginStream|endStream|onPart|streamParts|delivery)\b/;
		const found: string[] = [];
		for ( const file of sources() ) {

			const source = parse( file );
			for ( const node of nodes( source ) ) if ( ts.isIdentifier( node ) && parts.test( node.text ) ) found.push( `${ at( source, node ) } ${ node.text }` );

		}

		expect( found ).toEqual( [] );

	} );

	it( 'ifcopenshell and the gui load only by dynamic import outside ifc/ and shell/', () => {

		const found: string[] = [];
		for ( const file of sources() ) {

			if ( [ 'ifc', 'shell' ].includes( folderOf( file ) ) ) continue;
			for ( const specifier of imports( file ).static ) {

				if ( LAZY.some( ( pattern ) => pattern.test( specifier ) ) ) found.push( `${ file } → ${ specifier }` );

			}

		}

		expect( found ).toEqual( [] );

	} );

} );
