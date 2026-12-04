// This file was generated with the assistance of an AI coding tool.

// bonsai.signals: what happens and is not state. A load starting or
// finishing, the session starting or ending, an error nobody awaited. The UI
// does not follow signals: it watches the state (bonsai.state.subscribe,
// Panel.watch). A signal is for a progress line, a log, a toast.
//
//   const off = bonsai.signals.on( 'modelLoaded', ( { modelId } ) => … );
//   off();
//
// Every signal carries one payload. Each entry is [ payload type, what it
// means ]: the type is TypeScript, and `npm run docs` writes it into the
// package types. A plugin adds its own with `signals` in definePlugin.

import { createLogger } from './log.js';

const log = createLogger( 'bonsai' );

/** The core signals: [ payload type, what it means ]. A test keeps this list complete. */
export const SIGNALS = {
	viewerReady: [ 'object', 'the viewer is created; the payload is its api' ],
	ready: [ 'void', 'the viewer and ifcopenshell are up' ],
	destroyed: [ 'void', 'bonsai.destroy() ran; release what you hold' ],
	modelLoadStarted: [ '{ source: \'file\' | \'url\' | \'project\' | \'convert\'; name?: string; phase?: string; ratio?: number; message?: string }', 'a model or project started loading, or conversion progressed' ],
	modelLoaded: [ '{ modelId: string }', 'the geometry of a model is drawn' ],
	liveIfcReady: [ '{ modelId: string; name: string; file: object }', 'the live IFC of a model is open' ],
	projectOpened: [ '{ name: string; warnings: string[] }', 'a project replaced the scene' ],
	projectSaved: [ '{ name: string; warnings: string[] }', 'the project was written' ],
	error: [ '{ source: string; message: string }', 'something failed with no caller to throw to: an operation that the GUI or a drop started, the viewer that could not show a document change, a live IFC that did not open' ],
	panelRequested: [ '{ panel: string; show?: boolean; [ key: string ]: unknown }', 'an operation asks the shell, if there is one, to show a panel: shell.panels.request( panel, data )' ],
};

// [ type, about ] from an entry: a string is a description with no type.
const entry = ( spec ) => ( Array.isArray( spec ) ? spec : [ 'unknown', String( spec ?? '' ) ] );

export class Signals {

	constructor( docs = SIGNALS ) {

		this._docs = Object.fromEntries( Object.entries( docs ).map( ( [ name, spec ] ) => [ name, entry( spec ) ] ) );
		this._listeners = new Map();

	}

	// Subscribe. Returns the function that unsubscribes.
	on( name, fn ) {

		let set = this._listeners.get( name );
		if ( ! set ) this._listeners.set( name, set = new Set() );
		set.add( fn );
		return () => this.off( name, fn );

	}

	once( name, fn ) {

		const off = this.on( name, ( payload ) => {

			off();
			fn( payload );

		} );
		return off;

	}

	off( name, fn ) {

		this._listeners.get( name )?.delete( fn );

	}

	// Calls every listener in order. A listener that throws is logged and the
	// others still run.
	emit( name, payload ) {

		const set = this._listeners.get( name );
		if ( ! set ) return;
		for ( const fn of [ ...set ] ) {

			try {

				fn( payload );

			} catch ( error ) {

				log.error( `signal ${ name }:`, error );

			}

		}

	}

	// Whether something listens to this signal.
	listens( name ) {

		return Boolean( this._listeners.get( name )?.size );

	}

	// Documents a signal that a plugin emits: [ payload type, what it means ].
	define( name, spec ) {

		if ( spec || ! ( name in this._docs ) ) this._docs[ name ] = entry( spec );
		return name;

	}

	// [ { name, type, payload } ]: payload is what the signal means.
	describe() {

		return Object.keys( this._docs ).sort().map( ( name ) => ( { name, type: this._docs[ name ][ 0 ], payload: this._docs[ name ][ 1 ] } ) );

	}

	clear() {

		this._listeners.clear();

	}

}
