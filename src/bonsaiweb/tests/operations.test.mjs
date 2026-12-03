// This file was generated with the assistance of an AI coding tool.

// The operation contract (named arguments and the tools, a result or a
// BonsaiError, poll reasons, undo of the document) and the catalog every operation in the repository
// must keep: built-in modules, built-in plugins and the add-ons.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { fakeElement, fakeViewer, installDom } from './helpers/fake.mjs';

installDom();
const { Bonsai, BonsaiError, Operation, argumentsOf, typed } = await import( '../src/index.js' );
const { default: params } = await import( './params.js' );
const { anything, fakeTools, testOperation } = await import( '../src/testing.js' );

/**
 * @typedef {object} PaintArgs
 * @property {Color} color #rrggbb
 * @property {number} [delay=0] ms to wait first
 */
class Paint extends Operation {

	static id = 'test.paint';
	static label = 'Paint';
	static description = 'Set the background, undoably.';
	static undoable = true;

	poll( { color } ) {

		return /^#[0-9a-f]{6}$/i.test( color ) || `not a colour: ${ color }`;

	}

	async execute( { color, delay }, { state } ) {

		if ( delay ) await new Promise( ( resolve ) => setTimeout( resolve, delay ) );
		state.updateDoc( ( doc ) => {

			doc.render.background = color;

		} );

	}

}

/**
 * @typedef {object} ShapesArgs
 * @property {'nothing'|'value'|'refuse'|'throw'|'reject'} what which result
 */
class Shapes extends Operation {

	static id = 'test.shapes';
	static description = 'Returns what it is told to.';

	execute( { what } ) {

		if ( what === 'value' ) return 42;
		if ( what === 'refuse' ) throw new BonsaiError( 'NOT_ALLOWED', 'no' );
		if ( what === 'throw' ) throw new Error( 'boom' );
		if ( what === 'reject' ) return Promise.reject( new Error( 'later' ) );

	}

}

function session( options = {} ) {

	return new Bonsai( { container: fakeElement(), viewerApi: fakeViewer(), plugins: [ { id: 'test', operations: typed( [ Paint, Shapes ], params ) } ], ...options } );

}

test( 'execute gets the named arguments with their defaults, and the tools of the session', async () => {

	let seen = null;
	/**
	 * @typedef {object} LookArgs
	 * @property {number} a given
	 * @property {number} [b=7] left out
	 */
	class Look extends Operation {

		static id = 'test.look';
		execute( args, context ) {

			seen = { args, context };

		}

	}

	const bonsai = new Bonsai( { container: fakeElement(), viewerApi: fakeViewer(), plugins: [ { id: 'test', operations: typed( [ Look ], params ) } ] } );
	await bonsai.ops.run( 'test.look', { a: 1 } );
	assert.deepEqual( seen.args, { a: 1, b: 7 } );
	assert.equal( seen.context.tool, bonsai.tool );
	assert.equal( seen.context.tool.Ifc.bonsai, bonsai, 'a session tool is bound to its session' );
	assert.equal( Object.keys( new Look() ).length, 0, 'an operation keeps nothing on this' );
	bonsai.destroy();

} );

test( 'a run resolves with the result, or rejects with a BonsaiError', async () => {

	const bonsai = session();
	assert.ok( bonsai.ops.run( 'test.shapes', { what: 'value' } ) instanceof Promise, 'always a promise' );
	assert.equal( await bonsai.ops.run( 'test.shapes', { what: 'nothing' } ), undefined );
	assert.equal( await bonsai.ops.run( 'test.shapes', { what: 'value' } ), 42 );
	await assert.rejects( bonsai.ops.run( 'test.shapes', { what: 'refuse' } ), { name: 'BonsaiError', code: 'NOT_ALLOWED', message: 'no', operation: 'test.shapes' } );
	await assert.rejects( bonsai.ops.run( 'test.shapes', { what: 'throw' } ), ( error ) => error instanceof BonsaiError && error.code === 'FAILED' && error.message === 'boom' && error.cause.message === 'boom' );
	await assert.rejects( bonsai.ops.run( 'test.shapes', { what: 'reject' } ), { code: 'FAILED', message: 'later' } );
	await assert.rejects( bonsai.ops.run( 'test.nothing' ), { code: 'UNKNOWN_OPERATION' } );
	bonsai.destroy();

} );

test( 'an abort rejects with an AbortError', async () => {

	class Cancel extends Operation {

		static id = 'test.cancel';
		execute() {

			throw new DOMException( 'the user closed the dialog', 'AbortError' );

		}

	}

	const bonsai = new Bonsai( { container: fakeElement(), viewerApi: fakeViewer(), plugins: [ { id: 'test', operations: typed( [ Cancel ], params ) } ] } );
	await assert.rejects( bonsai.ops.run( 'test.cancel' ), { name: 'AbortError', code: 'ABORTED' } );
	bonsai.destroy();

} );

test( 'a poll string, a missing or an unknown argument reject with the reason', async () => {

	const bonsai = session();
	await assert.rejects( bonsai.ops.run( 'test.paint', { color: 'red' } ), { code: 'NOT_ALLOWED', message: 'not a colour: red' } );
	await assert.rejects( bonsai.ops.run( 'test.paint', {} ), { code: 'INVALID_ARGUMENT', message: /missing argument: color/ } );
	await assert.rejects( bonsai.ops.run( 'test.paint', { color: '#000000', alpha: 1 } ), { code: 'INVALID_ARGUMENT', message: /unknown argument: alpha/ } );
	await assert.rejects( bonsai.ops.run( 'test.paint', [ '#000000' ] ), { code: 'INVALID_ARGUMENT' } );
	assert.equal( bonsai.ops.poll( 'test.paint', { color: '#000000' } ), true );
	assert.equal( bonsai.ops.poll( 'test.paint', { color: 'x' } ), false );
	bonsai.destroy();

} );

test( 'an undoable operation that changed the document is recorded once it has finished', async () => {

	const bonsai = session();
	const running = bonsai.ops.run( 'test.paint', { color: '#112233', delay: 5 } );
	assert.equal( bonsai.state.get().session.history.undo, 0, 'not while it runs' );
	await running;
	assert.equal( bonsai.state.get().session.history.undo, 1 );
	assert.deepEqual( bonsai.state.get().session.history, { undo: 1, redo: 0 } );

	await bonsai.ops.run( 'test.paint', { color: '#112233' } );
	assert.equal( bonsai.state.get().session.history.undo, 1, 'no change, no step' );
	await assert.rejects( bonsai.ops.run( 'test.paint', { color: 'bad' } ) );
	assert.equal( bonsai.state.get().session.history.undo, 1, 'a refused run is no step' );

	assert.equal( await bonsai.ops.history.undo(), 'test.paint' );
	assert.equal( bonsai.state.get().doc.render.background, null );
	assert.equal( await bonsai.ops.history.redo(), 'test.paint' );
	assert.equal( bonsai.state.get().doc.render.background, '#112233' );
	bonsai.history.clear();
	await assert.rejects( bonsai.ops.history.undo(), { code: 'NOT_ALLOWED', message: 'there is nothing to undo' } );
	bonsai.destroy();

} );

test( 'the history keeps at most `limit` steps', async () => {

	const bonsai = session();
	bonsai.history.limit = 3;
	for ( const color of [ '#000001', '#000002', '#000003', '#000004' ] ) await bonsai.ops.run( 'test.paint', { color } );
	assert.equal( bonsai.state.get().session.history.undo, 3 );
	bonsai.destroy();

} );

test( 'tools give JSON Schema, leave out file operations, and resolve tool names', async () => {

	const bonsai = session();
	const tools = bonsai.ops.agentTools();
	const paint = tools.find( ( tool ) => tool.name === 'test_paint' );
	assert.deepEqual( paint.inputSchema.required, [ 'color' ] );
	assert.equal( paint.inputSchema.properties.delay.default, 0 );
	assert.equal( tools.some( ( tool ) => tool.command === 'model.load' ), false, 'needs a File' );
	assert.equal( await bonsai.ops.run( 'test.shapes', { what: 'value' } ), 42 );
	// The agent tool name is for callTool only.
	await assert.rejects( bonsai.ops.run( 'test_shapes', { what: 'value' } ), { code: 'UNKNOWN_OPERATION' } );
	bonsai.destroy();

} );

test( 'callTool gives an agent JSON, never a throw', async () => {

	const bonsai = session();
	assert.deepEqual( await bonsai.ops.callTool( 'test_shapes', { what: 'value' } ), { ok: true, result: 42 } );
	assert.deepEqual( await bonsai.ops.callTool( 'test_shapes', { what: 'refuse' } ), { ok: false, error: { code: 'NOT_ALLOWED', message: 'no', operation: 'test.shapes' } } );
	assert.equal( ( await bonsai.ops.callTool( 'made_up' ) ).error.code, 'UNKNOWN_OPERATION' );
	bonsai.destroy();

} );

test( 'a synchronous operation records its undo step before run() returns', () => {

	class Sync extends Operation {

		static id = 'test.sync';
		static undoable = true;
		execute( args, { state } ) {

			state.updateDoc( ( doc ) => {

				doc.render.background = '#010203';

			} );

		}

	}

	const bonsai = new Bonsai( { container: fakeElement(), viewerApi: fakeViewer(), plugins: [ { id: 'test', operations: typed( [ Sync ], params ) } ] } );
	bonsai.ops.run( 'test.sync' );
	assert.equal( bonsai.state.get().session.history.undo, 1 );
	bonsai.destroy();

} );

// THE CATALOG

const sample = ( param ) => ( {
	string: 'x', number: 1, boolean: true, enum: param.options?.[ 0 ], ids: [ 1 ], color: '#ffffff', object: {}, file: 'x',
} )[ param.type ] ?? 'x';

test( 'every operation describes itself and each parameter, and labels are unique', () => {

	const bonsai = session();
	const catalog = bonsai.ops.describe();
	assert.ok( catalog.length > 40, `${ catalog.length } operations` );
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

// An operation reaches the session only through its tools: each one runs on
// fake tools that answer everything, with no session. It resolves, or
// rejects with a BonsaiError of its own (a poll, an argument); a TypeError
// is a read of something it was not given, such as this.bonsai.
// A session that answers everything: fake tools, and the other parts.
const fakeSession = () => ( { tool: fakeTools( {}, { fallback: anything } ), state: anything(), ops: anything(), history: anything(), plugins: anything(), events: anything() } );

test( 'every operation runs on a fake session', async () => {

	const bonsai = session();
	const problems = [];
	for ( const [ id, OperationClass ] of bonsai.ops.registry ) {

		const args = Object.fromEntries( OperationClass.params.map( ( param ) => [ param.name, sample( param ) ] ) );
		const misread = ( error ) => error instanceof TypeError || error instanceof ReferenceError;
		try {

			await testOperation( OperationClass, args, fakeSession() );

		} catch ( error ) {

			if ( misread( error.cause ) ) problems.push( `${ id }: ${ error.message }` );

		}

		// execute too when poll refuses on the fakes: a refusal must not hide it.
		try {

			await new OperationClass().execute( argumentsOf( OperationClass, args ), fakeSession() );

		} catch ( error ) {

			if ( misread( error ) ) problems.push( `${ id } execute: ${ error.message }` );

		}

	}

	assert.deepEqual( problems, [] );
	bonsai.destroy();

} );

test( 'a reversible change joins the undo step of its operation, nested runs included', async () => {

	const log = [];
	/**
	 * @typedef {object} OutsideArgs
	 * @property {boolean} [fail=false] true makes it throw after its change
	 */
	class Outside extends Operation {

		static id = 'test.outside';
		execute( { fail }, { history } ) {

			history.add( { undo: () => log.push( 'undo outside' ), redo: () => log.push( 'redo outside' ) } );
			if ( fail ) throw new BonsaiError( 'NOT_ALLOWED', 'no' );

		}

	}

	class Twice extends Operation {

		static id = 'test.twice';
		async execute( args, { ops, history } ) {

			await ops.run( 'test.outside' );
			history.add( { undo: () => log.push( 'undo twice' ), redo: () => log.push( 'redo twice' ) } );

		}

	}

	const bonsai = new Bonsai( { container: fakeElement(), viewerApi: fakeViewer(), plugins: [ { id: 'test', operations: typed( [ Outside, Twice ], params ) } ] } );
	await assert.rejects( bonsai.ops.run( 'test.outside', { fail: true } ) );
	assert.equal( bonsai.state.get().session.history.undo, 0, 'a failed run leaves no step' );
	await bonsai.ops.run( 'test.twice' );
	assert.equal( bonsai.state.get().session.history.undo, 1, 'the nested run joins the outer step' );
	assert.equal( await bonsai.ops.history.undo(), 'test.twice' );
	assert.equal( await bonsai.ops.history.redo(), 'test.twice' );
	assert.deepEqual( log, [ 'undo twice', 'undo outside', 'redo outside', 'redo twice' ] );
	bonsai.destroy();

} );
