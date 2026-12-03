// This file was generated with the assistance of an AI coding tool.
//
// @aeco-dev/bonsaiweb/testing: an operation runs on fake tools, with no
// session. These are also the examples of how to test an operation.

import { test } from 'node:test';
import assert from 'node:assert/strict';

const { BonsaiError, Operation, typed } = await import( '../src/index.js' );
const { default: params } = await import( './params.js' );
const { anything, fakeTools, testOperation } = await import( '../src/testing.js' );
const { operations } = await import( '../src/modules/index.js' );

const SetHidden = operations.find( ( C ) => C.id === 'object.setHidden' );

/**
 * @typedef {object} GreetArgs
 * @property {string} [name='world'] who
 */
class Greet extends Operation {

	static id = 'test.greet';
	poll( { name } ) {

		return name !== 'nobody' || 'nobody to greet';

	}

	execute( { name }, { plugins } ) {

		plugins.setSession( 'test', { message: `Hello ${ name }` } );
		return `Hello ${ name }`;

	}

}
typed( [ Greet ], params );

test( 'testOperation applies the defaults, runs poll and execute, and gives the result', async () => {

	const written = [];
	const plugins = { setSession: ( ...args ) => written.push( args ) };
	assert.equal( await testOperation( Greet, {}, { plugins } ), 'Hello world' );
	assert.deepEqual( written, [ [ 'test', { message: 'Hello world' } ] ] );

} );

test( 'testOperation rejects with a BonsaiError: a refused poll, a bad argument', async () => {

	await assert.rejects( testOperation( Greet, { name: 'nobody' } ), ( error ) => error instanceof BonsaiError && error.code === 'NOT_ALLOWED' && error.message === 'nobody to greet' );
	await assert.rejects( testOperation( Greet, { who: 'x' } ), ( error ) => error.code === 'INVALID_ARGUMENT' && error.operation === 'test.greet' );

} );

test( 'fakeTools: an override gives its result, another method gives the fallback', () => {

	const tool = fakeTools( { Ifc: { get: ( key ) => `file ${ key }`, ready: true } } );
	assert.equal( tool.Ifc.get( 3 ), 'file 3' );
	assert.equal( tool.Ifc.ready, true );
	assert.equal( tool.Ifc.byId( 3, 1 ), undefined );
	assert.equal( tool.calls.length, 2 );
	const loose = fakeTools( {}, { fallback: anything } );
	assert.deepEqual( [ ...loose.Models.list() ], [] );
	assert.equal( `${ loose.Element.displayName( {} ) }`, '' );

} );

test( 'object.setHidden: refused without a viewer, an error without targets, the document change with them', async () => {

	await assert.rejects( testOperation( SetHidden, {}, { tool: fakeTools( { Viewer: { api: () => null } } ) } ), { code: 'NOT_ALLOWED' } );

	const empty = fakeTools( { Viewer: { api: () => ( { getSelection: () => [] } ) } } );
	await assert.rejects( testOperation( SetHidden, {}, { tool: empty } ), { code: 'INVALID_ARGUMENT' } );

	const guids = new Map( [ [ 1, [ 'A' ] ] ] );
	const doc = { name: 'doc' };
	const tool = fakeTools( {
		Viewer: { api: () => ( {} ), guidsByModel: async () => guids },
	} );
	const state = { updateDoc: ( recipe ) => recipe( doc ) };
	await testOperation( SetHidden, { ids: [ 7 ] }, { tool, state } );
	const calls = tool.calls.map( ( call ) => `${ call.tool }.${ call.method }` );
	assert.deepEqual( calls, [ 'Viewer.api', 'Viewer.guidsByModel', 'Doc.setObjectsVisible', 'Viewer.settled' ] );
	assert.deepEqual( tool.calls[ 2 ].args, [ doc, guids, false ] );

} );

test( 'an operation that reads this.bonsai, not its second argument, fails with a TypeError', async () => {

	class Sneaky extends Operation {

		static id = 'test.sneaky';
		execute() {

			return this.bonsai.state.get();

		}

	}

	await assert.rejects( testOperation( Sneaky, {}, { tool: fakeTools( {}, { fallback: anything } ) } ), ( error ) => error.code === 'FAILED' && error.cause instanceof TypeError );

} );
