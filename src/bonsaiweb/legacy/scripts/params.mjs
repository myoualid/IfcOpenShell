// This file was generated with the assistance of an AI coding tool.
//
// npm run params: the parameters of each operation, from its JSDoc types.
//
// An operation declares its arguments as a type, next to the class:
//
//   /**
//    * @typedef {object} ObjectSetHiddenArgs
//    * @property {Ids} [ids] objectIds, or GlobalIds. Without them, the selection.
//    * @property {boolean} [hidden=true] true hides, false shows
//    */
//   class ObjectSetHidden extends Operation {
//
//       static id = 'object.setHidden';
//       /** @param {ObjectSetHiddenArgs} args */
//       execute( { ids, hidden }, { tool } ) { … }
//
//   }
//
// The type of class X is the typedef XArgs of the same file; a class with
// none takes no arguments. This script reads those types with the
// TypeScript parser and writes params.js next to the file: one entry per
// operation, keyed by its id (or by its class name when the id is not a
// literal). src/modules/index.js or the plugin gives it to the session (typed() in
// src/core/operations.js), which checks the arguments and fills the defaults
// with it, and gives it to an agent as a JSON Schema, to the terminal and to
// the reference. --check fails when a params.js is not up to date.
//
// No one runs this by hand: the build and the tests call writeParams() first
// (scripts/build.mjs, `pretest`), so a params.js is never behind its typedef.
//
// What an operation returns is the @returns type of its execute(), in
// TypeScript. readResults() gives it to scripts/docs.mjs, for the types of
// the package and the reference:
//
//   /** @returns {Promise<{ modelId: string, name: string }>} the new model */
//   async execute( args, { tool } ) { … }
//
// The types: string, number, boolean, a union of string literals (an enum),
// Ids (objectIds or GlobalIds), Color ('#rrggbb'), a union with File or
// Blob (a file), T[] (an array), object, or a nested @property list
// (name.key) for an object with known keys.

import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const ROOT = join( dirname( fileURLToPath( import.meta.url ) ), '..' );

// The files that define operations: those of the library (src/modules/*/ops.js, and the
// operations that its tests define), or those of the plugins in `plugins`
// (a folder with one folder for each plugin: node scripts/params.mjs ../bonsaiweb-addons).
export function operationFiles( plugins = null ) {

	const files = [];
	const scan = ( dir, names ) => {

		if ( ! existsSync( join( ROOT, dir ) ) ) return;
		for ( const entry of readdirSync( join( ROOT, dir ), { withFileTypes: true } ) ) {

			if ( ! entry.isDirectory() || entry.name === 'dist' || entry.name === 'node_modules' ) continue;
			for ( const name of names ) {

				const file = join( dir, entry.name, name );
				if ( existsSync( join( ROOT, file ) ) && /\bextends\s+\w+/.test( readFileSync( join( ROOT, file ), 'utf8' ) ) && /static id\s*=/.test( readFileSync( join( ROOT, file ), 'utf8' ) ) ) files.push( file );

			}

		}

	};

	if ( plugins ) {

		scan( plugins, [ 'operations.js', 'index.js' ] );
		return files.map( ( file ) => file.replaceAll( '\\', '/' ) );

	}

	// The built-in operations: src/modules/<domain>/ops.js.
	for ( const name of readdirSync( join( ROOT, 'src/modules' ) ).sort() ) {

		const file = join( ROOT, 'src/modules', name, 'ops.js' );
		if ( existsSync( file ) && /static id\s*=/.test( readFileSync( file, 'utf8' ) ) ) files.push( `src/modules/${ name }/ops.js` );

	}

	// The operations that the tests define.
	for ( const name of readdirSync( join( ROOT, 'tests' ) ).sort() ) {

		const text = name.endsWith( '.test.mjs' ) ? readFileSync( join( ROOT, 'tests', name ), 'utf8' ) : '';
		if ( /extends Operation\b/.test( text ) && /static id\s*=/.test( text ) ) files.push( `tests/${ name }` );

	}

	return files.map( ( file ) => file.replaceAll( '\\', '/' ) );

}

const fail = ( file, node, message ) => {

	const source = node.getSourceFile();
	const { line } = source.getLineAndCharacterOfPosition( node.getStart( source ) );
	throw new Error( `${ file }:${ line + 1 }: ${ message }` );

};

// The text after the name of a @property tag.
function commentOf( tag ) {

	const text = typeof tag.comment === 'string' ? tag.comment : ( tag.comment ?? [] ).map( ( part ) => part.text ).join( '' );
	return text.replace( /^\s*-\s*/, '' ).trim();

}

// A default value written as [name=value]: JSON, or a single-quoted string.
function defaultOf( tag, file ) {

	const first = tag.getText().split( '\n' )[ 0 ];
	const match = /^@property\s+\{[^}]*\}\s*\[\s*[\w.]+\s*=\s*([^\]]+?)\s*\]/.exec( first );
	if ( ! match ) return undefined;
	const text = match[ 1 ].replace( /^'(.*)'$/, '"$1"' );
	try {

		return JSON.parse( text );

	} catch {

		return fail( file, tag, `the default ${ match[ 1 ] } is not a JSON value` );

	}

}

const ALIASES = { Ids: 'ids', Color: 'color' };

// The param type of a JSDoc type node: { type, options?, items? }.
function typeOf( node, file ) {

	if ( ts.isParenthesizedTypeNode( node ) ) return typeOf( node.type, file );
	switch ( node.kind ) {

		case ts.SyntaxKind.StringKeyword: return { type: 'string' };
		case ts.SyntaxKind.NumberKeyword: return { type: 'number' };
		case ts.SyntaxKind.BooleanKeyword: return { type: 'boolean' };
		case ts.SyntaxKind.ObjectKeyword: return { type: 'object' };

	}

	if ( ts.isArrayTypeNode( node ) ) return { type: 'array', items: schemaOf( typeOf( node.elementType, file ) ) };
	if ( ts.isTypeReferenceNode( node ) ) {

		const name = node.typeName.getText();
		if ( ALIASES[ name ] ) return { type: ALIASES[ name ] };
		if ( name === 'File' || name === 'Blob' ) return { type: 'file' };
		if ( name === 'Object' ) return { type: 'object' };
		return fail( file, node, `unknown type ${ name }: use string, number, boolean, a union of string literals, Ids, Color, File, T[] or object` );

	}

	if ( ts.isUnionTypeNode( node ) ) {

		const parts = node.types;
		if ( parts.some( ( part ) => ts.isTypeReferenceNode( part ) && [ 'File', 'Blob' ].includes( part.typeName.getText() ) ) ) return { type: 'file' };
		if ( parts.every( ( part ) => ts.isLiteralTypeNode( part ) && ts.isStringLiteral( part.literal ) ) ) return { type: 'enum', options: parts.map( ( part ) => part.literal.text ) };
		return fail( file, node, `a union is of string literals, or has File: ${ node.getText() }` );

	}

	return fail( file, node, `unsupported type ${ node.getText() }` );

}

// The JSON Schema of a nested key: what `properties` of an object param holds.
function schemaOf( param ) {

	const schema = {};
	if ( param.type === 'enum' ) Object.assign( schema, { type: 'string', enum: param.options } );
	else if ( param.type === 'ids' || param.type === 'color' || param.type === 'file' ) schema.type = 'string';
	else schema.type = param.type;
	if ( param.items ) schema.items = param.items;
	if ( param.properties ) schema.properties = param.properties;
	if ( param.description ) schema.description = param.description;
	return schema;

}

// One @property tag: { name, type, description?, … }. A tag followed by
// name.key tags is an object with those keys (a JSDocTypeLiteral).
function tagParam( tag, file ) {

	const path = tag.name.getText();
	if ( ! tag.typeExpression ) fail( file, tag, `@property ${ path } has no type` );
	const node = tag.typeExpression.type;
	const param = { name: path.split( '.' ).at( - 1 ) };
	if ( ts.isJSDocTypeLiteral( node ) ) {

		param.type = 'object';
		param.properties = Object.fromEntries( ( node.jsDocPropertyTags ?? [] ).map( ( inner ) => {

			const child = tagParam( inner, file );
			return [ child.name, schemaOf( child ) ];

		} ) );

	} else {

		Object.assign( param, typeOf( node, file ) );

	}

	const description = commentOf( tag );
	if ( description ) param.description = description;
	return param;

}

// The params of one typedef: its @property tags.
function paramsOf( typedef, file ) {

	const tags = ts.isJSDocTypeLiteral( typedef.typeExpression ?? {} ) ? typedef.typeExpression.jsDocPropertyTags ?? [] : [];
	return tags.map( ( tag ) => {

		const param = tagParam( tag, file );
		if ( tag.isBracketed ) {

			const value = defaultOf( tag, file );
			if ( value === undefined ) param.optional = true;
			else param.default = value;

		}

		return param;

	} );

}

// { key: params } for the operation classes of one file.
export function readFile( file ) {

	const text = readFileSync( join( ROOT, file ), 'utf8' );
	const source = ts.createSourceFile( file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS );
	const typedefs = new Map();
	const classes = [];
	const visit = ( node ) => {

		for ( const doc of node.jsDoc ?? [] ) {

			for ( const tag of doc.tags ?? [] ) {

				if ( ts.isJSDocTypedefTag( tag ) && tag.name ) typedefs.set( tag.name.getText(), tag );

			}

		}

		if ( ( ts.isClassDeclaration( node ) || ts.isClassExpression( node ) ) && node.name ) {

			const id = node.members.find( ( member ) => ts.isPropertyDeclaration( member ) && member.name.getText() === 'id' && member.modifiers?.some( ( mod ) => mod.kind === ts.SyntaxKind.StaticKeyword ) );
			if ( id ) classes.push( { name: node.name.getText(), id: id.initializer && ts.isStringLiteral( id.initializer ) ? id.initializer.text : null, node } );
			if ( node.members.some( ( member ) => ts.isPropertyDeclaration( member ) && member.name.getText() === 'params' ) ) fail( file, node, `${ node.name.getText() }: declare the arguments as the typedef ${ node.name.getText() }Args, not static params` );

		}

		ts.forEachChild( node, visit );

	};

	visit( source );
	const table = {};
	for ( const { name, id } of classes ) {

		const typedef = typedefs.get( `${ name }Args` );
		table[ id ?? name ] = typedef ? paramsOf( typedef, file ) : [];

	}

	return table;

}

// { id: { type, description } } for the operation classes of one file: the
// @returns of each execute(), with Promise<T> read as T. An operation with
// none returns nothing: it is not in the table.
export function readResults( file ) {

	const text = readFileSync( join( ROOT, file ), 'utf8' );
	const source = ts.createSourceFile( file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS );
	const table = {};
	const visit = ( node ) => {

		if ( ( ts.isClassDeclaration( node ) || ts.isClassExpression( node ) ) && node.name ) {

			const id = node.members.find( ( member ) => ts.isPropertyDeclaration( member ) && member.name.getText() === 'id' && member.initializer && ts.isStringLiteral( member.initializer ) );
			const execute = node.members.find( ( member ) => ts.isMethodDeclaration( member ) && member.name.getText() === 'execute' );
			const tag = ( execute?.jsDoc ?? [] ).flatMap( ( doc ) => doc.tags ?? [] ).find( ( item ) => ts.isJSDocReturnTag( item ) );
			if ( id && tag ) {

				if ( ! tag.typeExpression ) fail( file, tag, '@returns has no type' );
				let type = tag.typeExpression.type;
				if ( ts.isTypeReferenceNode( type ) && type.typeName.getText() === 'Promise' && type.typeArguments?.length === 1 ) type = type.typeArguments[ 0 ];
				table[ id.initializer.text ] = { type: type.getText().replace( /\s+/g, ' ' ), description: commentOf( tag ) };

			}

		}

		ts.forEachChild( node, visit );

	};

	visit( source );
	return table;

}

// The params.js text of one directory.
function render( dir, files, table ) {

	const sources = files.map( ( file ) => relative( dir, file ).replaceAll( '\\', '/' ) ).join( ' and ' );
	const lines = Object.entries( table ).map( ( [ key, params ] ) => `\t${ JSON.stringify( key ) }: ${ JSON.stringify( params ) },` );
	return `// Generated by scripts/params.mjs from the JSDoc types of ${ sources }. Do not edit: run npm run params.\n\nexport default {\n${ lines.join( '\n' ) }\n};\n`;

}

// { path: text } of every params.js.
export function generate( plugins = null ) {

	const byDir = new Map();
	for ( const file of operationFiles( plugins ) ) {

		// The built-in modules share one params.js, src/modules/params.js.
		const dir = file.startsWith( 'src/modules/' ) ? 'src/modules' : dirname( file );
		if ( ! byDir.has( dir ) ) byDir.set( dir, [] );
		byDir.get( dir ).push( file );

	}

	const out = {};
	for ( const [ dir, files ] of byDir ) {

		const table = {};
		for ( const file of files ) Object.assign( table, readFile( file ) );
		out[ `${ dir }/params.js` ] = render( dir, files, table );

	}

	return out;

}

// The params.js files that are not up to date: [ [ path, text ] ].
export function staleParams( plugins = null ) {

	return Object.entries( generate( plugins ) ).filter( ( [ path, text ] ) => ! existsSync( join( ROOT, path ) ) || readFileSync( join( ROOT, path ), 'utf8' ).replaceAll( '\r\n', '\n' ) !== text );

}

// Writes each params.js that is not up to date. Returns their paths.
export function writeParams( plugins = null ) {

	const stale = staleParams( plugins );
	for ( const [ path, text ] of stale ) writeFileSync( join( ROOT, path ), text );
	return stale.map( ( [ path ] ) => path );

}

if ( process.argv[ 1 ] && fileURLToPath( import.meta.url ) === process.argv[ 1 ] ) {

	const plugins = process.argv.slice( 2 ).find( ( arg ) => ! arg.startsWith( '--' ) ) ?? null;
	if ( process.argv.includes( '--check' ) ) {

		const stale = staleParams( plugins ).map( ( [ path ] ) => path );
		if ( stale.length ) {

			console.error( `params.js is not up to date: ${ stale.join( ', ' ) }. Run npm run params.` );
			process.exit( 1 );

		}

	} else {

		const written = writeParams( plugins );
		console.log( `params: ${ written.length } written${ written.length ? `: ${ written.join( ', ' ) }` : '' }` );

	}

}
