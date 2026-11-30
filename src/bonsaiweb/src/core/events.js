// This file was generated with the assistance of an AI coding tool.

// The session's events: things that happen and are not state. Model loads,
// picks, progress, errors. State changes are read with bonsai.state.subscribe.
//
//   const off = bonsai.on( 'modelLoaded', ( { sourceId } ) => … );
//   off();
//
// Every event carries one payload. `describe()` lists the events with what
// they carry, for docs and agents. A plugin adds its own with define().

import { createLogger } from '../util/log.js';

const log = createLogger( 'bonsai' );

/** The core events and their payloads. A test keeps this list complete. */
export const EVENTS = {
	viewerReady: '( viewer ): the viewer is created',
	ready: '(): the viewer and ifcopenshell are up',
	destroyed: '(): bonsai.destroy() ran; release what you hold',
	modelLoadStarted: '{ source: file | url | project | convert, name?, phase?, ratio?, message? }',
	modelLoaded: '{ sourceId }: the geometry of a model is drawn',
	modelCleared: '(): every model was removed',
	liveIfcReady: '{ sourceId, name, file }: the live IFC of a model is open',
	modelEdited: '{ sourceId, revision }: the live IFC of a model was changed',
	objectPicked: '{ objectId, guid, sourceId, name?, type? } or null: the active object changed',
	viewerToolsChanged: '{ section, fly, ortho, grid, axes, fog, xray, outline }: a viewer tool flag changed',
	measureChanged: '{ mode, points, lines, segments, placement }',
	terminalChanged: '{ action: created | activated | cleared | closed | output, guid, command?, output?, success? }',
	projectOpened: '{ name, warnings }: a project replaced the scene',
	projectSaved: '{ name, warnings }',
	historyChanged: '{ undo, redo }: the number of steps on each stack',
	error: '{ source, message }: something failed that the caller did not await',
};

export class Events {

	constructor( docs = EVENTS ) {

		this.docs = { ...docs };
		this.listeners = new Map();

	}

	// Subscribe. Returns the function that unsubscribes.
	on( name, fn ) {

		let set = this.listeners.get( name );
		if ( ! set ) this.listeners.set( name, set = new Set() );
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

		this.listeners.get( name )?.delete( fn );

	}

	// Calls every listener in order. A listener that throws is logged and the
	// others still run.
	emit( name, payload ) {

		const set = this.listeners.get( name );
		if ( ! set ) return;
		for ( const fn of [ ...set ] ) {

			try {

				fn( payload );

			} catch ( error ) {

				log.error( `event ${ name }:`, error );

			}

		}

	}

	// Documents an event that a plugin emits.
	define( name, payload = '' ) {

		if ( payload || ! ( name in this.docs ) ) this.docs[ name ] = payload;
		return name;

	}

	describe() {

		return Object.keys( this.docs ).sort().map( ( name ) => ( { name, payload: this.docs[ name ] } ) );

	}

	clear() {

		this.listeners.clear();

	}

}
