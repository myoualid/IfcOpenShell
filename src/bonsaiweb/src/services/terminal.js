// This file was generated with the assistance of an AI coding tool.

// bonsai.terminal: in-memory JavaScript REPL sessions. The terminal.*
// commands create, run and clear them; the panel lists them.

function newGuid() {

	if ( typeof crypto !== 'undefined' && crypto.randomUUID ) return crypto.randomUUID();
	return `term-${ Date.now() }-${ Math.random().toString( 16 ).slice( 2 ) }`;

}

export class Terminal {

	constructor( bonsai ) {

		this.bonsai = bonsai;
		this.sessions = new Map();
		this.nextIndex = 1;
		this.activeGuid = null;

	}

	// The session commands run in when none is named: the one set with
	// setActive, else the first.
	active() {

		if ( this.activeGuid && this.sessions.has( this.activeGuid ) ) return this.activeGuid;
		return [ ...this.sessions.keys() ][ 0 ] ?? null;

	}

	setActive( guid ) {

		if ( this.sessions.has( guid ) ) this.activeGuid = guid;

	}

	create( name ) {

		const session = {
			guid: newGuid(),
			name: name || `Terminal ${ this.nextIndex ++ }`,
			history: [],
			commandHistory: [],
			vars: {},
		};
		this.sessions.set( session.guid, session );
		return session;

	}

	list() {

		return [ ...this.sessions.values() ];

	}

	get( guid ) {

		return this.sessions.get( guid ) ?? null;

	}

	append( guid, command, output, success ) {

		const session = this.sessions.get( guid );
		if ( ! session ) return;
		session.history.push( { command, output, success } );
		if ( command.trim() ) session.commandHistory.push( command );

	}

	clear( guid ) {

		const session = this.sessions.get( guid );
		if ( session ) session.history = [];

	}

	remove( guid ) {

		const removed = this.sessions.delete( guid );
		if ( this.activeGuid === guid ) this.activeGuid = null;
		return removed;

	}

}
