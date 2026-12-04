// This file was generated with the assistance of an AI coding tool.

// Operations: the only way to change the session, and the catalog that a
// panel, the terminal, a script and an agent read. bonsai.ops runs them.
//
//   /**
//    * @typedef {object} ObjectSetColorArgs
//    * @property {Ids} [ids] objectIds or GlobalIds
//    * @property {Color} color #rrggbb
//    */
//   class ObjectSetColor extends Operation {
//
//       static id = 'object.setColor';             // domain.verb, camelCase
//       static label = 'Set Color';                // unique
//       static description = 'Paint objects with one colour.';
//       static kind = 'action';                    // 'action' changes, 'query' only reads
//       static undoable = true;                    // the state change can be undone
//
//       /** @param {ObjectSetColorArgs} args */
//       poll( args, { tool } ) { return tool.Viewer.api() ? true : 'the viewer is not ready'; }   // the session
//       /** @param {ObjectSetColorArgs} args */
//       execute( { ids, color }, { tool } ) { … }
//
//   }
//
//   operations: typed( [ ObjectSetColor ], params )  // params.js, from npm run params
//
//   await bonsai.ops.object.setColor( { ids: [ 1, 2 ], color: '#ff0000' } );
//   await bonsai.ops.run( 'object.setColor', { ids: [ 1, 2 ], color: '#ff0000' } );   // the same run
//
// The domain is the folder of src/modules or the plugin: a plugin's operations use its id,
// in camelCase. There are no toggles: each group of settings has one `set`
// operation that changes only the keys it gets.
//
// The arguments are the JSDoc typedef <ClassName>Args. scripts/params.mjs
// reads it and writes params.js next to the operations; typed() gives them
// to the classes. A run checks the arguments against them and fills the
// defaults ([name=value] in the typedef).
//
// The operation is the core function: poll() and execute() get the named
// arguments, with the default for one left out, and the session. An
// operation takes the parts it needs: execute( args, { tool, state, context,
// ops, plugins, signals } ). The names are those of every other caller:
// state.get(), ops.run( id ), signals.emit( name ),
// plugins.context( id ), tool.Viewer. An operation reaches IFC data and the
// viewer only through the tools, and keeps nothing on `this`, so a test
// runs it on a fake session (src/testing.js). A run returns a
// promise: it resolves with what execute() returns, or rejects with a
// BonsaiError (./errors.js): UNKNOWN_OPERATION, INVALID_ARGUMENT (an
// argument is wrong), NOT_ALLOWED (poll() said no), or the error execute()
// threw. execute() throws a BonsaiError to fail; any other error becomes
// FAILED, with it as `cause`.
//
// Each run is one step of the undo history (./history.js): bonsai.ops keeps
// the steps, and the operations history.undo and history.redo move along
// them. An operation with `recorded = false` (those two) runs outside it.

import { agentTools, callTool } from './agent.js';
import { BonsaiError } from './errors.js';
import { History } from './history.js';

const ID = /^[a-z][a-zA-Z0-9]*\.[a-z][a-zA-Z0-9]*$/;

const isRequired = ( param ) => ! param.optional && param.default === undefined;
const copy = ( value ) => ( Array.isArray( value ) ? [ ...value ] : value && typeof value === 'object' ? { ...value } : value );

export class Operation {

	static id = '';
	static label = '';
	static description = '';
	static kind = 'action';
	static undoable = false;
	// false: the run is not in the history (history.undo and history.redo).
	static recorded = true;
	// The arguments, from the JSDoc type of the operation (the typedef
	// <ClassName>Args): typed() sets them from the params.js that
	// scripts/params.mjs generates. [ { name, type, description, options?,
	// items?, properties?, optional?, default? } ], type: string | number |
	// boolean | enum | ids | color | array | object | file. null: the
	// arguments are not checked.
	static params = null;

	// true to run. false or a string (the reason) makes the run reject with
	// NOT_ALLOWED.
	/** @returns {boolean | string} */
	poll( args, bonsai ) { // eslint-disable-line no-unused-vars

		return true;

	}

	execute( args, bonsai ) {} // eslint-disable-line no-unused-vars

	// The two steps of a run that need no session. bonsai.ops.run and
	// testOperation (@aeco-dev/bonsaiweb/testing) call them.

	// The arguments this operation gets: `args` checked against its params,
	// with the defaults. Throws INVALID_ARGUMENT.
	static argumentsOf( args, name = this.id ) {

		const invalid = ( message ) => new BonsaiError( 'INVALID_ARGUMENT', message, { operation: name } );
		const params = this.params;
		if ( args === null || typeof args !== 'object' || Array.isArray( args ) ) {

			throw invalid( `${ name } takes named arguments: { ${ ( params ?? [] ).map( ( p ) => p.name ).join( ', ' ) } }` );

		}

		if ( ! params ) return { ...args };
		const unknown = Object.keys( args ).filter( ( key ) => args[ key ] !== undefined && ! params.some( ( param ) => param.name === key ) );
		if ( unknown.length ) throw invalid( `unknown argument: ${ unknown.join( ', ' ) }` );
		const missing = params.filter( ( param ) => isRequired( param ) && args[ param.name ] === undefined );
		if ( missing.length ) throw invalid( `missing argument: ${ missing.map( ( param ) => param.name ).join( ', ' ) }` );
		const values = {};
		for ( const param of params ) {

			const value = args[ param.name ] === undefined ? copy( param.default ) : args[ param.name ];
			if ( value !== undefined ) values[ param.name ] = value;

		}

		return values;

	}

	// What poll() gave, as a BonsaiError (NOT_ALLOWED), or null when the
	// operation may run.
	static refusal( ready, name = this.id ) {

		return ready === true ? null : new BonsaiError( 'NOT_ALLOWED', typeof ready === 'string' ? ready : `${ name } cannot run now`, { operation: name } );

	}

}

// Gives each operation its params, from the table that scripts/params.mjs
// generates from the JSDoc types (params.js, keyed by id, or by class name
// when the id is not a literal). src/modules/index.js or a plugin calls it on its
// operations: operations: typed( operations, params ). Returns the operations.
export function typed( operations, params ) {

	for ( const OperationClass of operations ) {

		const entry = params[ OperationClass.id ] ?? params[ OperationClass.name ];
		if ( ! entry ) throw new Error( `ops: no params for "${ OperationClass.id }": run npm run params` );
		OperationClass.params = entry;

	}

	return operations;

}

export class Ops {

	// The undo steps (./history.js). A private field: the domain `history`
	// (bonsai.ops.history.undo) is the operations, not this.
	#steps;

	constructor( bonsai ) {

		this.bonsai = bonsai;
		this.#steps = new History( bonsai );
		this.registry = new Map();
		this.pluginOf = new Map();
		// The domains: bonsai.ops.object.setColor( args ) is
		// bonsai.ops.run( 'object.setColor', args ). register() adds each one.
		this.domains = new Set();

	}

	// pluginId: the plugin that gives the operation; null for a built-in one.
	register( OperationClass, pluginId = null ) {

		const id = OperationClass.id;
		if ( ! ID.test( id ?? '' ) ) throw new Error( `ops: "${ id }" is not domain.verb in camelCase` );
		const [ domain, verb ] = id.split( '.' );
		if ( domain in this && ! this.domains.has( domain ) ) throw new Error( `ops: "${ id }" uses a name of bonsai.ops as its domain` );
		if ( this.registry.has( id ) && this.registry.get( id ) !== OperationClass ) {

			throw new Error( `ops: "${ id }" is registered twice` );

		}

		this.registry.set( id, OperationClass );
		if ( pluginId ) this.pluginOf.set( id, pluginId );
		this.domains.add( domain );
		this[ domain ] ??= {};
		this[ domain ][ verb ] = ( args ) => this.run( id, args );
		return this;

	}

	has( id ) {

		return this.registry.has( id );

	}

	get( id ) {

		return this.registry.get( id ) ?? null;

	}

	// Runs an operation. Returns a promise of what execute() returns, or a
	// promise that rejects with a BonsaiError. A synchronous execute() records
	// its undo step before run() returns.
	run( id, args = {} ) {

		try {

			return this._run( id, args );

		} catch ( error ) {

			return Promise.reject( BonsaiError.from( error, String( id ) ) );

		}

	}

	_run( id, args ) {

		const name = String( id );
		const OperationClass = this.registry.get( name );
		if ( ! OperationClass ) throw new BonsaiError( 'UNKNOWN_OPERATION', `no operation "${ id }"`, { operation: String( id ) } );
		const values = OperationClass.argumentsOf( args, name );
		const operation = new OperationClass();
		const refused = OperationClass.refusal( operation.poll( values, this.bonsai ), name );
		if ( refused ) throw refused;
		// A run with `recorded = false` is outside the history: no step.
		const step = OperationClass.recorded === false ? null : this.#steps.begin( name, OperationClass.undoable );
		const finish = ( value ) => {

			step?.commit();
			return value;

		};

		const fail = ( error ) => {

			step?.discard();
			throw BonsaiError.from( error, name );

		};

		let value;
		try {

			value = operation.execute( values, this.bonsai );

		} catch ( error ) {

			fail( error );

		}

		return typeof value?.then === 'function' ? value.then( finish, fail ) : Promise.resolve( finish( value ) );

	}

	// Would the operation run now, with these arguments?
	poll( id, args = {} ) {

		const OperationClass = this.get( id );
		if ( ! OperationClass ) return false;
		try {

			return new OperationClass().poll( OperationClass.argumentsOf( args ), this.bonsai ) === true;

		} catch ( error ) {

			// A poll that throws is a bug in the operation: the answer is no,
			// and the console says why.
			console.error( `[bonsai] ${ id }: poll failed:`, error );
			return false;

		}

	}

	// UNDO

	// Undoes the last step. Returns the id of its operation, or null when
	// there is none or an operation runs.
	undo() {

		return this.#steps.undo();

	}

	redo() {

		return this.#steps.redo();

	}

	// Adds { undo, redo } to the step of the operation that is running: a
	// change made outside the state and the IFC files.
	addUndo( change ) {

		this.#steps.addUndo( change );

	}

	// Forgets every step.
	clearUndo() {

		this.#steps.clear();

	}

	// The most steps kept.
	get limit() {

		return this.#steps.limit;

	}

	set limit( value ) {

		this.#steps.limit = value;

	}

	// One entry per operation, sorted by id.
	describe() {

		const catalog = [];
		for ( const [ id, OperationClass ] of this.registry ) {

			catalog.push( {
				id,
				plugin: this.pluginOf.get( id ) ?? null,
				label: OperationClass.label || id.split( '.' )[ 1 ],
				description: OperationClass.description ?? '',
				kind: OperationClass.kind ?? 'action',
				undoable: Boolean( OperationClass.undoable ),
				params: OperationClass.params ?? [],
			} );

		}

		return catalog.sort( ( a, b ) => a.id.localeCompare( b.id ) );

	}

	// The operations as tools for an agent, and a run by tool name (./agent.js).
	agentTools() {

		return agentTools( this.describe() );

	}

	callTool( name, args = {} ) {

		return callTool( this, name, args );

	}

}
