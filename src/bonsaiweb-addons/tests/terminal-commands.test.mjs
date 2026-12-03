// This file was generated with the assistance of an AI coding tool.

// Command bar parsing: catalog, matching, `command arg` lines, arg context,
// and terminal lines run against a session.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
	argSuggestions,
	commandContext,
	matchCommands,
	resolveCommand,
	tokenize,
	toExpression,
} from '../terminal/commands.js';
import { addonSession } from './session.mjs';

function command( id, label, params = [] ) {

	return { id, label, params };

}

// As bonsai.ops.describe() gives them: sorted by id.
const catalog = [
	command( 'view.setOverlay', 'Set Overlays', [ { name: 'grid', type: 'boolean', optional: true } ] ),
	command( 'view.look', 'Look From Side', [ { name: 'side', type: 'enum', options: [ 'FRONT', 'TOP', 'BOTTOM' ] } ] ),
	command( 'object.setColor', 'Set Color', [ { name: 'ids', type: 'ids' }, { name: 'color', type: 'color' } ] ),
	command( 'view.fit', 'Fit All' ),
	command( 'preferences.set', 'Set Preferences' ),
	command( 'pointer.set', 'Set Pointer Mode' ),
	command( 'dropbox.sync', 'Sync Dropbox' ),
].sort( ( a, b ) => a.id.localeCompare( b.id ) );

test( 'resolveCommand is case-insensitive and needs a unique verb', () => {

	assert.equal( resolveCommand( 'View.SetOverlay', catalog ).id, 'view.setOverlay' );
	assert.equal( resolveCommand( 'setoverlay', catalog ).id, 'view.setOverlay' );
	assert.equal( resolveCommand( 'set', catalog ), null );
	assert.equal( resolveCommand( 'dropbox.sync', catalog ).id, 'dropbox.sync' );

} );

test( 'matchCommands ranks verb prefixes, labels and fuzzy hits', () => {

	assert.equal( matchCommands( 'overlay', catalog )[ 0 ].id, 'view.setOverlay' );
	assert.equal( matchCommands( 'side', catalog )[ 0 ].id, 'view.look' );
	assert.equal( matchCommands( 'view.f', catalog )[ 0 ].id, 'view.fit' );
	assert.equal( matchCommands( 'sovr', catalog )[ 0 ].id, 'view.setOverlay' );
	assert.deepEqual( matchCommands( '', catalog ), [] );

} );

test( 'tokenize keeps quotes and brackets whole', () => {

	const tokens = tokenize( `$sel '#f 40' [1, 2] {a: 'b c'} plain` ).map( ( t ) => t.text );
	assert.deepEqual( tokens, [ '$sel', '\'#f 40\'', '[1, 2]', '{a: \'b c\'}', 'plain' ] );

} );

test( 'toExpression turns command lines into calls', () => {

	assert.equal( toExpression( 'look TOP', catalog ), 'view.look("TOP")' );
	assert.equal( toExpression( 'View.SetOverlay off', catalog ), 'view.setOverlay(false)' );
	assert.equal( toExpression( 'fit', catalog ), 'view.fit()' );
	assert.equal( toExpression( 'setColor $sel #f40', catalog ), 'object.setColor($sel, "#f40")' );
	assert.equal( toExpression( 'setColor walls 0.5', catalog, ( n ) => n === 'walls' ), 'object.setColor(walls, 0.5)' );

} );

test( 'toExpression leaves plain JavaScript alone', () => {

	assert.equal( toExpression( 'view.fit()', catalog ), null );
	assert.equal( toExpression( 'walls.length', catalog ), null );
	assert.equal( toExpression( 'fit = 3', catalog ), null );
	assert.equal( toExpression( 'set', catalog ), null );
	assert.equal( toExpression( 'fit', catalog, ( n ) => n === 'fit' ), null );

} );

test( 'commandContext finds the argument in code and line form', () => {

	const ctx = commandContext( 'object.setColor($sel, \'#f', undefined, catalog );
	assert.equal( ctx.command.id, 'object.setColor' );
	assert.equal( ctx.form, 'code' );
	assert.equal( ctx.argIndex, 1 );
	assert.equal( ctx.partial, '\'#f' );
	const text = 'look to';
	const line = commandContext( text, text.length, catalog );
	assert.equal( line.form, 'line' );
	assert.equal( line.partial, 'to' );
	assert.equal( commandContext( 'setColor $sel ', undefined, catalog ).argIndex, 1 );

} );

test( 'argSuggestions offers enum values, quoted in code form', () => {

	const line = argSuggestions( commandContext( 'look t', undefined, catalog ) );
	assert.deepEqual( line.items.map( ( i ) => i.insert ), [ 'TOP' ] );
	const code = argSuggestions( commandContext( 'view.look(\'b', undefined, catalog ) );
	assert.deepEqual( code.items.map( ( i ) => i.insert ), [ '\'BOTTOM\'' ] );
	const bool = argSuggestions( commandContext( 'setOverlay ', undefined, catalog ) );
	assert.deepEqual( bool.items.map( ( i ) => i.label ), [ 'true', 'false' ] );

} );

test( 'runUserCode runs command lines against a session and keeps variables', async () => {

	const { Operation } = await import( '@aeco-dev/bonsaiweb' );
	const { runUserCode } = await import( '../terminal/run.js' );

	class Echo extends Operation {

		static id = 'test.echo';
		static description = 'Echo the arguments.';
		static params = [ { name: 'value', type: 'string', description: 'anything' }, { name: 'count', type: 'number', description: 'a number', optional: true } ];

		execute( { value, count } ) {

			return [ value, count ].filter( ( item ) => item !== undefined );

		}

	}

	const bonsai = addonSession( [ { id: 'test', operations: [ Echo ] } ] );
	const vars = {};
	assert.deepEqual( ( await runUserCode( bonsai, 'echo hello 2', { asExpression: true, vars } ) ).value, [ 'hello', 2 ] );
	assert.deepEqual( vars.$last, [ 'hello', 2 ] );
	assert.deepEqual( ( await runUserCode( bonsai, 'test.echo({ value: \'x\' })', { asExpression: true, vars } ) ).value, [ 'x' ] );

	await runUserCode( bonsai, 'walls = [1, 2, 3]', { asExpression: true, vars } );
	assert.deepEqual( vars.walls, [ 1, 2, 3 ] );
	assert.equal( ( await runUserCode( bonsai, 'walls.length + $last.length', { asExpression: true, vars } ) ).value, 6 );

	const reserved = await runUserCode( bonsai, 'test = 1', { asExpression: true, vars } );
	assert.equal( reserved.success, false );
	assert.equal( Object.hasOwn( vars, 'test' ), false );
	bonsai.destroy();

} );
