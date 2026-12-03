// This file was generated with the assistance of an AI coding tool.

// bonsai.tool.Terminal: the terminal sessions, in-memory JavaScript REPLs.
// They are the working state of the plugin, bonsai.plugins.session( 'terminal' )
// = { active, count, list: [ session ] }, with
// session = { guid, name, history, commandHistory, vars }. Each change
// writes a new list; `vars` is the one live object, the variables of the REPL.

import { formatRunOutput, runUserCode } from './run.js';

const INITIAL = Object.freeze( { active: null, count: 0, list: [] } );

function newGuid() {

	if ( typeof crypto !== 'undefined' && crypto.randomUUID ) return crypto.randomUUID();
	return `term-${ Date.now() }-${ Math.random().toString( 16 ).slice( 2 ) }`;

}

export class Terminal {

	// What the panel watches.
	static state() {

		const state = this.bonsai.plugins.session( 'terminal' );
		return state.list ? state : INITIAL;

	}

	static _write( changes ) {

		this.bonsai.plugins.setSession( 'terminal', { ...this.state(), ...changes } );

	}

	static list() {

		return this.state().list;

	}

	static get( guid ) {

		return this.list().find( ( session ) => session.guid === guid ) ?? null;

	}

	// The session operations run in when none is named: the one set with
	// setActive, else the first.
	static active() {

		const { active } = this.state();
		return this.get( active ) ? active : this.list()[ 0 ]?.guid ?? null;

	}

	static setActive( guid ) {

		if ( this.get( guid ) ) this._write( { active: guid } );

	}

	static create( name ) {

		const count = this.state().count + 1;
		const session = { guid: newGuid(), name: name || `Terminal ${ count }`, history: [], commandHistory: [], vars: {} };
		this._write( { count, list: [ ...this.list(), session ] } );
		return session;

	}

	static _update( guid, change ) {

		this._write( { list: this.list().map( ( session ) => session.guid === guid ? { ...session, ...change( session ) } : session ) } );

	}

	static append( guid, command, output, success ) {

		this._update( guid, ( session ) => ( {
			history: [ ...session.history, { command, output, success } ],
			commandHistory: command.trim() ? [ ...session.commandHistory, command ] : session.commandHistory,
		} ) );

	}

	static clear( guid ) {

		this._update( guid, () => ( { history: [] } ) );

	}

	// False when there is no such session.
	static remove( guid ) {

		if ( ! this.get( guid ) ) return false;
		const { active } = this.state();
		this._write( { active: active === guid ? null : active, list: this.list().filter( ( session ) => session.guid !== guid ) } );
		return true;

	}

	// Runs JavaScript or a command line; resolves { success, value, … }.
	static runCode( code, vars ) {

		return runUserCode( this.bonsai, code, { asExpression: true, vars } );

	}

	static format( result ) {

		return formatRunOutput( result );

	}

}
