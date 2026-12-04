// This file was generated with the assistance of an AI coding tool.

// The package types (types/*.d.ts) are written by hand. This test reads them
// with the TypeScript parser and compares each name with the code: the
// exports, the parts of the session, the tools and their methods, the keys of
// the state and of the context, the error codes. A method added to a tool, or
// a key added to the context, fails here until the types have it.
//
// A name that starts with _ is a step of its class: the types leave it out.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import { installDom } from './helpers/fake.mjs';

installDom();
const index = await import( '../src/index.js' );
const testing = await import( '../src/testing.js' );
const { blankContext } = await import( '../src/core/context.js' );
const { blankState } = await import( '../src/core/state.js' );

const parse = ( file ) => ts.createSourceFile( file, readFileSync( new URL( `../${ file }`, import.meta.url ), 'utf8' ), ts.ScriptTarget.Latest, true );
const sources = { index: parse( 'types/index.d.ts' ), tool: parse( 'types/tool.d.ts' ), testing: parse( 'types/testing.d.ts' ), full: parse( 'types/full.d.ts' ) };

const isExported = ( node ) => Boolean( node.modifiers?.some( ( mod ) => mod.kind === ts.SyntaxKind.ExportKeyword ) );
const isStatic = ( node ) => Boolean( node.modifiers?.some( ( mod ) => mod.kind === ts.SyntaxKind.StaticKeyword ) );

// The declaration of a class, an interface or a namespace by name, at the
// top of a file or of a namespace.
function find( parent, name ) {

	const statements = parent.statements ?? parent.body?.statements ?? [];
	const found = statements.find( ( node ) => node.name?.getText() === name );
	assert.ok( found, `no declaration of ${ name }` );
	return found;

}

// The names of the members of a class or an interface: { own, static }.
function members( declaration ) {

	const names = { own: [], static: [] };
	for ( const member of declaration.members ) {

		if ( ! member.name || ts.isConstructorDeclaration( member ) ) continue;
		names[ isStatic( member ) ? 'static' : 'own' ].push( member.name.getText() );

	}

	return { own: [ ...new Set( names.own ) ].sort(), static: [ ...new Set( names.static ) ].sort() };

}

// The values that a declaration file exports: classes, functions, constants
// and namespaces. Types and interfaces are not values.
function exportedValues( source ) {

	const names = [];
	for ( const node of source.statements ) {

		if ( ! isExported( node ) ) continue;
		if ( ts.isClassDeclaration( node ) || ts.isFunctionDeclaration( node ) || ts.isModuleDeclaration( node ) ) names.push( node.name.getText() );
		if ( ts.isVariableStatement( node ) ) for ( const declaration of node.declarationList.declarations ) names.push( declaration.name.getText() );

	}

	return [ ...new Set( names ) ].sort();

}

const isPublic = ( name ) => ! name.startsWith( '_' ) && name !== 'constructor';

// The public methods of a tool class and of its bases, up to `stop`, and its
// constants (a static field in capitals, such as Ifc.KERNEL). Its other
// static fields are resources of the session, such as the viewer adapter.
function methodsOf( object, stop ) {

	const names = new Set();
	for ( let current = object; current && current !== stop; current = Object.getPrototypeOf( current ) ) {

		for ( const name of Object.getOwnPropertyNames( current ) ) {

			if ( ! isPublic( name ) ) continue;
			if ( typeof Object.getOwnPropertyDescriptor( current, name ).value === 'function' || /^[A-Z][A-Z_]*$/.test( name ) ) names.add( name );

		}

	}

	return [ ...names ].sort();

}

// The public names of an instance: its fields, and the methods and accessors
// of its class.
function namesOf( instance ) {

	const names = new Set( Object.keys( instance ).filter( isPublic ) );
	for ( let current = Object.getPrototypeOf( instance ); current && current !== Object.prototype; current = Object.getPrototypeOf( current ) ) {

		for ( const name of Object.getOwnPropertyNames( current ) ) if ( isPublic( name ) ) names.add( name );

	}

	return [ ...names ].sort();

}

test( 'the types export the values of each entry', async () => {

	assert.deepEqual( exportedValues( sources.index ), Object.keys( index ).sort(), 'types/index.d.ts' );
	assert.deepEqual( exportedValues( sources.testing ), Object.keys( testing ).sort(), 'types/testing.d.ts' );
	// The full entry is read as text: importing it needs the gui.
	const full = ts.createSourceFile( 'full.js', readFileSync( new URL( '../src/full.js', import.meta.url ), 'utf8' ), ts.ScriptTarget.Latest, true );
	const own = full.statements.filter( ( node ) => ts.isExportDeclaration( node ) && node.exportClause ).flatMap( ( node ) => ( ts.isNamedExports( node.exportClause ) ? node.exportClause.elements.map( ( element ) => element.name.getText() ) : [ node.exportClause.name.getText() ] ) );
	assert.deepEqual( exportedValues( sources.full ), own.sort(), 'types/full.d.ts' );

} );

test( 'the types name each error code', () => {

	const union = find( sources.index, 'ErrorCode' ).type.types.map( ( node ) => node.literal.text );
	assert.deepEqual( union.sort(), [ ...index.ERROR_CODES ].sort() );

} );

test( 'the types have each key of the state and of the context', () => {

	assert.deepEqual( members( find( sources.index, 'StateValue' ) ).own, Object.keys( blankState() ).sort() );
	assert.deepEqual( members( find( sources.index, 'ContextValue' ) ).own, Object.keys( blankContext() ).sort() );

} );

test( 'the types have each part of the session and each of its methods', () => {

	const bonsai = new index.Bonsai( { viewport: false } );
	try {

		assert.deepEqual( members( find( sources.index, 'Bonsai' ) ).own, namesOf( bonsai ), 'Bonsai' );
		// The domains of bonsai.ops are the type OperationCalls.
		const domains = [ ...bonsai.ops.domains ];
		assert.deepEqual( members( find( sources.index, 'OpsMembers' ) ).own, namesOf( bonsai.ops ).filter( ( name ) => ! domains.includes( name ) ), 'bonsai.ops' );
		assert.deepEqual( members( find( sources.index, 'State' ) ).own, namesOf( bonsai.state ), 'bonsai.state' );
		assert.deepEqual( members( find( sources.index, 'Context' ) ).own, namesOf( bonsai.context ), 'bonsai.context' );
		assert.deepEqual( members( find( sources.index, 'SignalHost' ) ).own, namesOf( bonsai.signals ), 'bonsai.signals' );
		assert.deepEqual( members( find( sources.index, 'PluginHost' ) ).own, namesOf( bonsai.plugins ), 'bonsai.plugins' );
		assert.deepEqual( members( find( sources.index, 'Tools' ) ).own, Object.keys( bonsai.tool ).sort(), 'bonsai.tool' );

	} finally {

		bonsai.destroy();

	}

} );

test( 'the types have each method of each tool', () => {

	const namespace = find( sources.index, 'tool' );
	const stop = Object.getPrototypeOf( index.tool.Element );
	for ( const [ name, ToolClass ] of Object.entries( index.tool ) ) {

		// A tool that needs no session is a class of the namespace `tool`;
		// one of the session is the interface <Name>Tool of types/tool.d.ts.
		const inNamespace = namespace.body.statements.some( ( node ) => node.name?.getText() === name );
		const declared = inNamespace ? members( find( namespace, name ) ).static : members( find( sources.tool, `${ name }Tool` ) ).own;
		assert.deepEqual( declared, methodsOf( ToolClass, stop ), `tool.${ name }` );

	}

} );

test( 'the steps of a run are on the classes of the types', () => {

	assert.deepEqual( members( find( sources.index, 'Operation' ) ).static.filter( ( name ) => typeof index.Operation[ name ] === 'function' ), [ 'argumentsOf', 'refusal' ] );
	assert.deepEqual( members( find( sources.index, 'BonsaiError' ) ).static, [ 'from' ] );

} );
