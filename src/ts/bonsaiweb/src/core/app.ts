// This file was generated with the assistance of an AI coding tool.

import type { File } from 'ifcopenshell/core';
import { createFederation, type Federation, type FederationModel } from 'ifcopenshell/toolkit/federation';
import type { Action, App, Feature, Host, Place } from './feature.js';
import { check } from './input.js';
import { createSession, type Session } from './session.js';
import { batch, signal } from './signal.js';

// a test and a script have no person to ask, and no view
const nobody: Host = {
	ask: async () => null, folder: async () => null, choose: async ( _, [ first ] ) => first, give() {}, agree: async () => true,
	eye: async () => ( { from: [ 10, - 10, 10 ], to: [ 0, 0, 0 ] } ), picture: async () => undefined, look() {}, frame() {}, only() {},
};
/** The name of the file of a model. One in the cloud has none. */
export const fileNameOf = ( { source, display_name }: FederationModel ) => source.path?.split( '/' ).at( - 1 ) ?? `${ display_name }.ifc`;

/** A project of one file, for `open`. */
export function projectOf( file: File, name: string ): [ Federation, ReadonlyMap<string, Session> ] {

	const id = crypto.randomUUID();
	return [ { ...createFederation(), models: [ { id, display_name: name.replace( /\.ifc$/i, '' ), source: { connector: 'local', path: name } } ] }, new Map( [ [ id, createSession( file, name ) ] ] ) ];

}

/** Puts the features together. It has no page, so a test can press every button and make every click. */
export function createApp( file: File, features: readonly Feature[], { name = 'Untitled.ifc', host = {} }: { name?: string, host?: Partial<Host> } = {} ): App {

	const [ federation, sessions ] = projectOf( file, name ).map( signal ) as [ App[ 'federation' ], App[ 'sessions' ] ];
	const active = signal( federation.value.models[ 0 ].id );
	const lists = features.flatMap( ( { panel } ) => panel?.icon ? panel : [] ).map( ( { id, title, icon } ): Action => ( {
		id: `show-${ id }`, label: title, icon, bar: 'lists', text: true,
		run: ( { panel } ) => { panel.value = panel.value === id ? '' : id; },
		isOn: ( { panel } ) => panel.value === id,
	} ) );
	const app: App = {
		host: { ...nobody, ...host },
		federation, sessions, active,
		get session() { return sessions.value.get( active.value )!; },
		get storey() { return app.session.storey; },
		place: signal<Place | null>( null ),
		get unsaved() {

			const changed = [ ...sessions.value.values() ].filter( ( { unsaved } ) => unsaved ).length > 0;
			return app.place.value !== null && app.place.value.saved !== federation.value || changed;

		},
		look: signal( '3D' ),
		colours: signal( new Map() ),
		tool: signal( null ),
		panel: signal( '' ),
		busy: signal( '' ),
		actions: [ ...features.flatMap( ( { actions = [] } ) => actions ), ...lists ],
		open( next, opened, place = null ) {

			batch( () => {

				app.tool.value = null;
				app.colours.value = new Map();
				app.place.value = place;
				federation.value = next;
				sessions.value = opened;
				active.value = next.models.find( ( { id } ) => opened.has( id ) )!.id;

			} );

		},
		join( model, file ) {

			batch( () => {

				const { models } = federation.value;
				if ( ! models.some( ( { id } ) => id === model.id ) ) federation.value = { ...federation.value, models: [ ...models, model ] };
				sessions.value = new Map( sessions.value ).set( model.id, createSession( file, fileNameOf( model ) ) );

			} );

		},
		use( id ) {

			batch( () => {

				app.tool.value = null;
				active.value = id;

			} );

		},
		run( id, input = {} ) {

			const action = app.actions.find( ( action ) => action.id === id );
			if ( ! action ) throw new Error( `there is no action "${ id }"` );
			if ( action.isEnabled?.( app ) === false ) throw new Error( `"${ id }" is not possible now` );
			check( action.input ?? {}, input );
			return action.run( app, input );

		},
		press( key ) {

			const action = app.actions.find( ( action ) => action.key === key );
			if ( ! action || action.isEnabled?.( app ) === false ) return false;
			app.run( action.id );
			return true;

		},
		point( event ) {

			if ( ! app.tool.value ) return;
			const { tool, state } = app.tool.value;
			const next = tool.next( state, event );
			app.tool.value = { tool, state: next.state };
			if ( next.done ) tool.finish( app, next.done );

		},
		async work( name, run ) {

			app.busy.value = name;
			try {

				await new Promise( ( done ) => setTimeout( done, 20 ) ); // the page shows the name first
				return await run();

			} finally {

				app.busy.value = '';

			}

		},
	};
	return app;

}
