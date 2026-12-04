// This file was generated with the assistance of an AI coding tool.

// The names of the package. Each one is a promise to its users, so a name
// is added or removed here on purpose, with the types and the changelog.

import assert from 'node:assert/strict';
import test from 'node:test';
import { fakeElement, installDom } from './helpers/fake.mjs';

installDom();
const index = await import( '../src/index.js' );
const testing = await import( '../src/testing.js' );

test( 'the headless entry exports these names and no other', () => {

	assert.deepEqual( Object.keys( index ).sort(), [
		'Bonsai', 'BonsaiError', 'ERROR_CODES', 'Operation',
		'autosave', 'basename', 'createBonsai', 'definePlugin', 'download', 'downloadStorage',
		'fileSystemStorage', 'isProjectPath', 'loadPlugins', 'opfsStorage', 'parseIfcfed', 'pickFile',
		'sidecarPath', 'textOf', 'tool', 'typed',
	].sort() );

} );

test( 'the testing entry exports these names and no other', () => {

	assert.deepEqual( Object.keys( testing ).sort(), [ 'anything', 'fakeTools', 'testOperation' ] );

} );

test( 'the steps of a run are on the classes', () => {

	const { Bonsai, BonsaiError } = index;
	const bonsai = new Bonsai( { viewport: false } );
	const SetHidden = bonsai.ops.get( 'object.setHidden' );
	bonsai.destroy();
	assert.deepEqual( SetHidden.argumentsOf( {} ), { hidden: true } );
	assert.throws( () => SetHidden.argumentsOf( { other: 1 } ), { code: 'INVALID_ARGUMENT', operation: 'object.setHidden' } );
	assert.equal( SetHidden.refusal( true ), null );
	assert.equal( SetHidden.refusal( 'not now' ).code, 'NOT_ALLOWED' );
	const own = new BonsaiError( 'NOT_FOUND', 'no such model' );
	assert.equal( BonsaiError.from( own, 'object.setHidden' ), own );
	assert.equal( own.operation, 'object.setHidden' );
	const cause = new Error( 'boom' );
	assert.deepEqual( BonsaiError.from( cause ).toJSON(), { code: 'FAILED', message: 'boom', operation: null } );
	assert.equal( BonsaiError.from( cause ).cause, cause );
	assert.equal( BonsaiError.from( Object.assign( new Error( 'closed' ), { name: 'AbortError' } ) ).code, 'ABORTED' );

} );

test( 'a browser with no WebGPU gets NOT_SUPPORTED from start()', async () => {

	assert.equal( globalThis.navigator?.gpu, undefined, 'this test runs with no WebGPU' );
	const bonsai = new index.Bonsai( { container: fakeElement() } );
	try {

		await assert.rejects( bonsai.start(), { name: 'BonsaiError', code: 'NOT_SUPPORTED', message: /WebGPU/ } );

	} finally {

		bonsai.destroy();

	}

} );
