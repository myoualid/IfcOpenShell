// This file was generated with the assistance of an AI coding tool.
//
// A plugin's per-session objects come from its api and end with the session;
// library edits are steps of the session's one undo history.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { addonSession } from './session.mjs';
import library from '../library/index.js';
import sequence from '../sequence/index.js';
import cost from '../cost/index.js';
import review from '../review/index.js';
import { LibraryDocument } from '../library/core/index.js';

test( 'each session has its own library and review player, from the plugin api', () => {

	const a = addonSession( [ library, sequence, cost, review ] );
	const b = addonSession( [ library, sequence, cost, review ] );
	assert.ok( a.tool.Library.library() );
	assert.notEqual( a.tool.Library.library(), b.tool.Library.library() );
	assert.notEqual( a.tool.Review.player(), b.tool.Review.player() );
	a.destroy();
	b.destroy();

} );

test( 'a library edit is undone and redone by the session undo', async () => {

	const bonsai = addonSession( [ library ] );
	const lib = bonsai.tool.Library.library();
	lib._adopt( await LibraryDocument.create( { name: 'Test' } ) );
	const names = () => bonsai.ops.run( 'library.materialsList' ).then( ( list ) => list.map( ( m ) => m.name ) );
	await bonsai.ops.run( 'library.materialCreate', { args: { name: 'Oak' } } );
	assert.deepEqual( await names(), [ 'Oak' ] );

	assert.equal( await bonsai.ops.history.undo(), 'library.materialCreate' );
	await lib.settled();
	assert.deepEqual( await names(), [] );
	await bonsai.ops.history.redo();
	await lib.settled();
	assert.deepEqual( await names(), [ 'Oak' ] );
	bonsai.destroy();

} );
