// This file was generated with the assistance of an AI coding tool.
//
// Signals: what happens and is not data. A load starting or finishing, an
// error nobody awaited. The UI does not follow signals: it subscribes to the
// project. A signal is for a progress line, a log, a toast.
//
//   const off = on( project, 'modelLoaded', ( { modelId } ) => … );
//   off();
//
// A plugin adds its own by augmenting the interface:
//
//   declare module '@aeco-dev/bonsaiweb' {
//       interface Signals { reviewExported: { name: string } }
//   }

import { createLogger } from './log.js';
import type { Listener, Project } from './types.js';

const log = /* @__PURE__ */ createLogger( 'bonsai' );

/** The payload of each signal, by name. */
export interface Signals {
	/** the engine is attached and ifcopenshell is up */
	ready: undefined;
	/** the engine was destroyed; release what you hold */
	destroyed: undefined;
	/** a model or project started loading, or a conversion progressed */
	modelLoadStarted: { source: 'file' | 'url' | 'project' | 'convert', name?: string, phase?: string, ratio?: number, message?: string };
	/** the geometry of a model is drawn */
	modelLoaded: { modelId: string };
	/** the IFC file of a model is open */
	liveIfcReady: { modelId: string, name: string };
	/** a project replaced the models */
	projectOpened: { name: string, warnings: string[] };
	/** the project was written */
	projectSaved: { name: string, warnings: string[] };
	/** something failed with no caller to throw to */
	error: { source: string, message: string };
	/** something asks the shell, if there is one, to show a panel */
	panelRequested: { panel: string, show?: boolean, [ key: string ]: unknown };
}

/** The name of a signal: a key of Signals. */
export type SignalName = keyof Signals & string;

/** What each signal means, for a log and the reference. */
export const SIGNALS: Record<SignalName, string> = {
	ready: 'the engine is attached and ifcopenshell is up',
	destroyed: 'the engine was destroyed; release what you hold',
	modelLoadStarted: 'a model or project started loading, or a conversion progressed',
	modelLoaded: 'the geometry of a model is drawn',
	liveIfcReady: 'the IFC file of a model is open',
	projectOpened: 'a project replaced the models',
	projectSaved: 'the project was written',
	error: 'something failed with no caller to throw to',
	panelRequested: 'something asks the shell, if there is one, to show a panel',
};

/**
 * Calls `fn` with the payload of each signal `name`. Returns the function
 * that stops it.
 */
export function on<K extends SignalName>( project: Project, name: K, fn: ( payload: Signals[ K ] ) => void ): () => void {

	let set = project.listeners.get( name );
	if ( ! set ) project.listeners.set( name, set = new Set() );
	set.add( fn as Listener );
	return () => off( project, name, fn );

}

/** Calls `fn` at the next signal `name` only. Returns what removes it before. */
export function once<K extends SignalName>( project: Project, name: K, fn: ( payload: Signals[ K ] ) => void ): () => void {

	const stop = on( project, name, ( payload ) => {

		stop();
		fn( payload );

	} );
	return stop;

}

/** Removes a function that on() added. */
export function off<K extends SignalName>( project: Project, name: K, fn: ( payload: Signals[ K ] ) => void ): void {

	project.listeners.get( name )?.delete( fn as Listener );

}

/**
 * Calls every listener in order. A listener that throws is logged and the
 * others still run.
 */
export function emit<K extends SignalName>( project: Project, name: K, payload: Signals[ K ] ): void {

	const set = project.listeners.get( name );
	if ( ! set ) return;
	for ( const fn of [ ...set ] ) {

		try {

			( fn as ( value: Signals[ K ] ) => void )( payload );

		} catch ( error ) {

			log.error( `signal ${ name }:`, error );

		}

	}

}

/** Whether something listens to this signal. */
export function listens( project: Project, name: SignalName ): boolean {

	return Boolean( project.listeners.get( name )?.size );

}
