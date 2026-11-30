// This file was generated with the assistance of an AI coding tool.

// The command contract (named arguments, one result shape, poll reasons,
// undo of the document) and the catalog every command in the repository
// must keep: built-in modules, built-in plugins and the add-ons.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { fakeElement, fakeViewer, installDom } from './helpers/fake.mjs';

installDom();
const { Bonsai, Command } = await import( '../src/index.js' );

class Paint extends Command {

	static id = 'test.paint';
	static label = 'Paint';
	static description = 'Set the background, undoably.';
	static undoable = true;
	static params = [
		{ name: 'color', type: 'color', description: '#rrggbb' },
		{ name: 'delay', type: 'number', default: 0, description: 'ms to wait first' },
	];

	poll() {

		return /^#[0-9a-f]{6}$/i.test( this.color ) || `not a colour: ${ this.color }`;

	}

	async execute() {

		if ( this.delay ) await new Promise( ( resolve ) => setTimeout( resolve, this.delay ) );
		this.bonsai.state.updateDoc( ( doc ) => {

			doc.render.background = this.color;

		} );

	}

}

class Shapes extends Command {

	static id = 'test.shapes';
	static description = 'Returns what it is told to.';
	static params = [ { name: 'what', type: 'enum', options: [ 'nothing', 'value', 'cancel', 'throw' ], description: 'which result' } ];

	execute() {

		if ( this.what === 'value' ) return 42;
		if ( this.what === 'cancel' ) return { status: 'CANCELLED', message: 'no' };
		if ( this.what === 'throw' ) throw new Error( 'boom' );

	}

}

function session( options = {} ) {

	return new Bonsai( { container: fakeElement(), viewerApi: fakeViewer(), plugins: [ { id: 'test', commands: [ Paint, Shapes ] } ], ...options } );

}

test( 'named arguments become properties, defaults apply', () => {

	const bonsai = session();
	const command = new Paint( bonsai, { color: '#ffffff' } );
	assert.equal( command.color, '#ffffff' );
	assert.equal( command.delay, 0 );
	bonsai.destroy();

} );

test( 'one result shape', async () => {

	const bonsai = session();
	assert.deepEqual( bonsai.run( 'test.shapes', { what: 'nothing' } ), { status: 'FINISHED' } );
	assert.deepEqual( bonsai.run( 'test.shapes', { what: 'value' } ), { status: 'FINISHED', result: 42 } );
	assert.deepEqual( bonsai.run( 'test.shapes', { what: 'cancel' } ), { status: 'CANCELLED', message: 'no' } );
	const error = bonsai.run( 'test.shapes', { what: 'throw' } );
	assert.equal( error.status, 'ERROR' );
	assert.equal( error.message, 'boom' );
	assert.throws( () => bonsai.run( 'test.nothing' ), /unknown command/ );
	bonsai.destroy();

} );

test( 'a poll string, a missing or an unknown argument cancel with the reason', () => {

	const bonsai = session();
	assert.deepEqual( bonsai.run( 'test.paint', { color: 'red' } ), { status: 'CANCELLED', message: 'not a colour: red' } );
	assert.match( bonsai.run( 'test.paint', {} ).message, /missing argument: color/ );
	assert.match( bonsai.run( 'test.paint', { color: '#000000', alpha: 1 } ).message, /unknown argument: alpha/ );
	assert.equal( bonsai.commands.poll( 'test.paint', { color: '#000000' } ), true );
	assert.equal( bonsai.commands.poll( 'test.paint', { color: 'x' } ), false );
	bonsai.destroy();

} );

test( 'an undoable command that changed the document is recorded once it has finished', async () => {

	const bonsai = session();
	const events = [];
	bonsai.on( 'historyChanged', ( payload ) => events.push( payload ) );
	const running = bonsai.run( 'test.paint', { color: '#112233', delay: 5 } );
	assert.equal( bonsai.commands.undos.length, 0, 'not while it runs' );
	await running;
	assert.equal( bonsai.commands.undos.length, 1 );
	assert.deepEqual( events.at( - 1 ), { undo: 1, redo: 0 } );

	await bonsai.run( 'test.paint', { color: '#112233' } );
	assert.equal( bonsai.commands.undos.length, 1, 'no change, no step' );
	bonsai.run( 'test.paint', { color: 'bad' } );
	assert.equal( bonsai.commands.undos.length, 1, 'a cancelled run is no step' );

	assert.equal( bonsai.undo(), 'test.paint' );
	assert.equal( bonsai.state.get().doc.render.background, null );
	assert.equal( bonsai.redo(), 'test.paint' );
	assert.equal( bonsai.state.get().doc.render.background, '#112233' );
	bonsai.commands.clearHistory();
	assert.equal( bonsai.undo(), null );
	bonsai.destroy();

} );

test( 'the history keeps at most `limit` steps', async () => {

	const bonsai = session();
	bonsai.commands.limit = 3;
	for ( const color of [ '#000001', '#000002', '#000003', '#000004' ] ) await bonsai.run( 'test.paint', { color } );
	assert.equal( bonsai.commands.undos.length, 3 );
	bonsai.destroy();

} );

test( 'tools give JSON Schema, leave out file commands, and resolve tool names', () => {

	const bonsai = session();
	const tools = bonsai.commands.tools();
	const paint = tools.find( ( tool ) => tool.name === 'test_paint' );
	assert.deepEqual( paint.inputSchema.required, [ 'color' ] );
	assert.equal( paint.inputSchema.properties.delay.default, 0 );
	assert.equal( tools.some( ( tool ) => tool.command === 'project.load' ), false, 'needs a File' );
	assert.equal( bonsai.run( 'test_shapes', { what: 'value' } ).result, 42 );
	bonsai.destroy();

} );

// THE CATALOG

const addons = await Promise.all( [ 'planning', 'costing', 'review', 'library' ].map( async ( name ) => ( await import( `../addons/${ name }/index.js` ) ).default ) );
const { default: dropbox } = await import( '../addons/dropbox/index.js' );
const { default: profiler } = await import( '../addons/profiler/index.js' );
const everything = () => session( { plugins: [ dropbox(), profiler, ...addons ] } );

const sample = ( param ) => ( {
	string: 'x', number: 1, boolean: true, enum: param.options?.[ 0 ], ids: [ 1 ], color: '#ffffff', object: {}, file: 'x',
} )[ param.type ] ?? 'x';

test( 'every command describes itself and each parameter, and labels are unique', () => {

	const bonsai = everything();
	const catalog = bonsai.commands.describe();
	assert.ok( catalog.length > 150, `${ catalog.length } commands` );
	const problems = [];
	const labels = new Map();
	for ( const entry of catalog ) {

		if ( ! entry.description ) problems.push( `${ entry.id }: no description` );
		for ( const param of entry.params ) if ( ! param.description ) problems.push( `${ entry.id }.${ param.name }: no description` );
		if ( ! [ 'action', 'query' ].includes( entry.kind ) ) problems.push( `${ entry.id }: kind ${ entry.kind }` );
		if ( labels.has( entry.label ) ) problems.push( `${ entry.id }: label "${ entry.label }" also on ${ labels.get( entry.label ) }` );
		labels.set( entry.label, entry.id );

	}

	assert.deepEqual( problems, [] );
	bonsai.destroy();

} );

test( 'every command can be built with all its arguments', () => {

	const bonsai = everything();
	const problems = [];
	for ( const [ id, CommandClass ] of bonsai.commands.registry ) {

		const args = Object.fromEntries( CommandClass.params.map( ( param ) => [ param.name, sample( param ) ] ) );
		try {

			new CommandClass( bonsai, args );

		} catch ( error ) {

			problems.push( `${ id }: ${ error.message }` );

		}

	}

	assert.deepEqual( problems, [] );
	bonsai.destroy();

} );
