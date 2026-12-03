// This file was generated with the assistance of an AI coding tool.
//
// @aeco-dev/bonsaiweb/testing: test an operation without a session. An
// operation gets the session as its second argument, so a test gives it a
// fake one: fake tools, and the other parts it reads.
//
//   import { fakeTools, testOperation } from '@aeco-dev/bonsaiweb/testing';
//
//   const tool = fakeTools( { Viewer: { api: () => null } } );
//   await assert.rejects( testOperation( ViewerShowAll, {}, { tool } ), { code: 'NOT_ALLOWED' } );
//   assert.equal( tool.calls[ 0 ].method, 'api' );
//
//   const state = { get: () => ( { session: { selection: [ 1 ] } } ) };
//   await testOperation( SelectionCount, {}, { tool, state } );
//
// testOperation does what bonsai.ops.run does for one operation (the arguments
// with their defaults, poll, execute, a BonsaiError on failure), but with no
// undo step and no session.
//
// The build points './index.js' at the headless bundle (dist/bonsai.js), so
// a BonsaiError of an operation and of testOperation is one class.

import { argumentsOf, refusal, toBonsaiError } from './index.js';

// Runs OperationClass with args on the fake session given: { tool, state,
// ops, history, plugins, events }, with fake tools when `tool` is left out. Resolves with
// its result, or rejects with a BonsaiError (NOT_ALLOWED when its poll refuses).
export async function testOperation( OperationClass, args = {}, session = {} ) {

	const name = OperationClass.id;
	const bonsai = { tool: fakeTools(), ...session };
	try {

		const values = argumentsOf( OperationClass, args, name );
		const operation = new OperationClass();
		const refused = refusal( operation.poll( values, bonsai ), name );
		if ( refused ) throw refused;
		return await operation.execute( values, bonsai );

	} catch ( error ) {

		throw toBonsaiError( error, name );

	}

}

// Tools that record each call in tool.calls: { tool, method, args }. A
// method given in overrides ( { Ifc: { get: () => file } } ) gives its
// result; another method gives what fallback() gives (undefined by default).
// A value in overrides that is not a function is read as it is.
export function fakeTools( overrides = {}, { fallback = () => undefined } = {} ) {

	const calls = [];
	const tools = {};
	const toolOf = ( name ) => new Proxy( {}, {
		get( target, key ) {

			if ( typeof key === 'symbol' || key === 'then' ) return undefined;
			const given = overrides[ name ]?.[ key ];
			if ( given !== undefined && typeof given !== 'function' ) return given;
			return ( ...args ) => {

				calls.push( { tool: name, method: key, args } );
				return given ? given( ...args ) : fallback();

			};

		},
	} );
	return new Proxy( { calls }, {
		get( target, key ) {

			if ( key in target ) return target[ key ];
			if ( typeof key === 'symbol' || key === 'then' ) return undefined;
			tools[ key ] ??= toolOf( key );
			return tools[ key ];

		},
	} );

}

// A value that stands for any result: each property and each call gives
// another one, it converts to 0 or '', it iterates as empty, and it is not a
// promise. With fakeTools( {}, { fallback: anything } ) an operation runs
// to its end on tools that answer everything.
export function anything() {

	return new Proxy( () => {}, {
		get( target, key ) {

			if ( key === Symbol.toPrimitive ) return ( hint ) => ( hint === 'number' ? 0 : '' );
			if ( key === Symbol.iterator ) return function* () {};

			if ( typeof key === 'symbol' || key === 'then' ) return undefined;
			if ( key === 'length' ) return 0;
			return anything();

		},
		apply() {

			return anything();

		},
		has() {

			return false;

		},
		ownKeys() {

			return [];

		},
	} );

}
