// This file was generated with the assistance of an AI coding tool.

// Command bar parsing: catalog, matching, `command arg` lines, arg context,
// and terminal lines run against a session.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
	argSuggestions,
	commandCatalog,
	commandContext,
	matchCommands,
	resolveCommand,
	tokenize,
	toExpression,
} from '../src/script/commands.js';
import { fakeElement, fakeViewer, installDom } from './helpers/fake.mjs';

function command( id, label, params = [] ) {

	return [ id, { id, label, params } ];

}

const registry = new Map( [
	command( 'viewer.toggleGrid', 'Toggle Grid', [ { name: 'on', type: 'boolean', optional: true } ] ),
	command( 'viewer.setStandardView', 'Standard View', [ { name: 'view', type: 'enum', options: [ 'FRONT', 'TOP', 'BOTTOM' ] } ] ),
	command( 'viewer.setColor', 'Set Color', [ { name: 'ids', type: 'ids' }, { name: 'color', type: 'color' } ] ),
	command( 'viewer.viewAll', 'View All' ),
	command( 'settings.setSnapshot', 'Snapshot Settings' ),
	command( 'dropbox.sync', 'Sync Dropbox' ),
] );
const catalog = commandCatalog( registry );

test( 'resolveCommand is case-insensitive and needs a unique verb', () => {

	assert.equal( resolveCommand( 'Viewer.ToggleGrid', catalog ).name, 'viewer.toggleGrid' );
	assert.equal( resolveCommand( 'togglegrid', catalog ).name, 'viewer.toggleGrid' );
	assert.equal( resolveCommand( 'set', catalog ), null );
	assert.equal( resolveCommand( 'dropbox.sync', catalog ).name, 'dropbox.sync' );

} );

test( 'matchCommands ranks verb prefixes, labels and fuzzy hits', () => {

	assert.equal( matchCommands( 'grid', catalog )[ 0 ].name, 'viewer.toggleGrid' );
	assert.equal( matchCommands( 'standard', catalog )[ 0 ].name, 'viewer.setStandardView' );
	assert.equal( matchCommands( 'viewer.view', catalog )[ 0 ].name, 'viewer.viewAll' );
	assert.equal( matchCommands( 'tgrid', catalog )[ 0 ].name, 'viewer.toggleGrid' );
	assert.deepEqual( matchCommands( '', catalog ), [] );

} );

test( 'tokenize keeps quotes and brackets whole', () => {

	const tokens = tokenize( `$sel '#f 40' [1, 2] {a: 'b c'} plain` ).map( ( t ) => t.text );
	assert.deepEqual( tokens, [ '$sel', '\'#f 40\'', '[1, 2]', '{a: \'b c\'}', 'plain' ] );

} );

test( 'toExpression turns command lines into calls', () => {

	assert.equal( toExpression( 'setStandardView TOP', catalog ), 'viewer.setStandardView("TOP")' );
	assert.equal( toExpression( 'Viewer.ToggleGrid off', catalog ), 'viewer.toggleGrid(false)' );
	assert.equal( toExpression( 'viewAll', catalog ), 'viewer.viewAll()' );
	assert.equal( toExpression( 'setColor $sel #f40', catalog ), 'viewer.setColor($sel, "#f40")' );
	assert.equal( toExpression( 'setColor walls 0.5', catalog, ( n ) => n === 'walls' ), 'viewer.setColor(walls, 0.5)' );

} );

test( 'toExpression leaves plain JavaScript alone', () => {

	assert.equal( toExpression( 'viewer.viewAll()', catalog ), null );
	assert.equal( toExpression( 'walls.length', catalog ), null );
	assert.equal( toExpression( 'viewAll = 3', catalog ), null );
	assert.equal( toExpression( 'set', catalog ), null );
	assert.equal( toExpression( 'viewAll', catalog, ( n ) => n === 'viewAll' ), null );

} );

test( 'commandContext finds the argument in code and line form', () => {

	const ctx = commandContext( 'viewer.setColor($sel, \'#f', undefined, catalog );
	assert.equal( ctx.command.name, 'viewer.setColor' );
	assert.equal( ctx.form, 'code' );
	assert.equal( ctx.argIndex, 1 );
	assert.equal( ctx.partial, '\'#f' );
	const text = 'setStandardView to';
	const line = commandContext( text, text.length, catalog );
	assert.equal( line.form, 'line' );
	assert.equal( line.partial, 'to' );
	assert.equal( commandContext( 'setColor $sel ', undefined, catalog ).argIndex, 1 );

} );

test( 'argSuggestions offers enum values, quoted in code form', () => {

	const line = argSuggestions( commandContext( 'setStandardView t', undefined, catalog ) );
	assert.deepEqual( line.items.map( ( i ) => i.insert ), [ 'TOP' ] );
	const code = argSuggestions( commandContext( 'viewer.setStandardView(\'b', undefined, catalog ) );
	assert.deepEqual( code.items.map( ( i ) => i.insert ), [ '\'BOTTOM\'' ] );
	const bool = argSuggestions( commandContext( 'toggleGrid ', undefined, catalog ) );
	assert.deepEqual( bool.items.map( ( i ) => i.label ), [ 'true', 'false' ] );

} );

test( 'runUserCode runs command lines against a session and keeps variables', async () => {

	installDom();
	const { Bonsai, Command } = await import( '../src/index.js' );
	const { runUserCode } = await import( '../src/script/core.js' );

	class Echo extends Command {

		static id = 'test.echo';
		static description = 'Echo the arguments.';
		static params = [ { name: 'value', type: 'string', description: 'anything' }, { name: 'count', type: 'number', optional: true, description: 'a number' } ];

		execute() {

			return [ this.value, this.count ].filter( ( value ) => value !== undefined );

		}

	}

	const bonsai = new Bonsai( { container: fakeElement(), viewerApi: fakeViewer(), modules: [ 'viewer' ], plugins: [ { id: 'test', commands: [ Echo ] } ] } );
	const vars = {};
	assert.deepEqual( ( await runUserCode( bonsai, 'echo hello 2', { asExpression: true, vars } ) ).value.result, [ 'hello', 2 ] );
	assert.deepEqual( vars.$last.result, [ 'hello', 2 ] );
	assert.deepEqual( ( await runUserCode( bonsai, 'test.echo({ value: \'x\' })', { asExpression: true, vars } ) ).value.result, [ 'x' ] );

	await runUserCode( bonsai, 'walls = [1, 2, 3]', { asExpression: true, vars } );
	assert.deepEqual( vars.walls, [ 1, 2, 3 ] );
	assert.equal( ( await runUserCode( bonsai, 'walls.length + $last.length', { asExpression: true, vars } ) ).value, 6 );

	const reserved = await runUserCode( bonsai, 'test = 1', { asExpression: true, vars } );
	assert.equal( reserved.success, false );
	assert.equal( Object.hasOwn( vars, 'test' ), false );
	bonsai.destroy();

} );
