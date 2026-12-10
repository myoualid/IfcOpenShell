// This file was generated with the assistance of an AI coding tool.
//
// Signals: what happens and is not data. A load starting or finishing, an
// error nobody awaited. The UI does not follow signals: it subscribes to the
// context. A signal is for a progress line, a log, a toast.

import { createLogger } from './log.js';
import type { Listener, Context } from './types.js';

const log = /* @__PURE__ */ createLogger( 'bonsai' );

/** The payload of each signal, by name. */
export interface Signals {
	/** the engine is attached and ifcopenshell is up */
	ready: undefined;
	/** the engine was destroyed; release what you hold */
	destroyed: undefined;
	/** a model or context started loading, or a conversion progressed */
	modelLoadStarted: { source: 'file' | 'url' | 'federation' | 'convert', name?: string, phase?: string, ratio?: number, message?: string };
	/** the geometry of a model is drawn */
	modelLoaded: { modelId: string };
	/** the IFC file of a model is open */
	liveIfcReady: { modelId: string, name: string };
	/** an opened context replaced the models */
	contextOpened: { name: string, warnings: string[] };
	/** the context was written */
	contextSaved: { name: string, warnings: string[] };
	/** an error occurred in work that no caller waits for */
	error: { source: string, message: string };
	/** something asks the shell, if there is one, to show a panel */
	panelRequested: { panel: string, show?: boolean, [ key: string ]: unknown };
}

/** The name of a signal: a key of Signals. */
export type SignalName = keyof Signals & string;

/**
 * Calls `fn` with the payload of each signal `name`. Returns the function
 * that stops it.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, loadModel, on } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 *
 * const stop = on( context, 'modelLoaded', ( { modelId } ) => console.log( 'drawn:', modelId ) );
 * await loadModel( context, '/model.ifc' );
 * stop();
 * ```
 */
export function on<K extends SignalName>( context: Context, name: K, fn: ( payload: Signals[ K ] ) => void ): () => void {

	let set = context.listeners.get( name );
	if ( ! set ) context.listeners.set( name, set = new Set() );
	set.add( fn as Listener );
	return () => void context.listeners.get( name )?.delete( fn as Listener );

}

/**
 * Calls every listener in order. A listener that throws is logged and the
 * others still run.
 */
export function emit<K extends SignalName>( context: Context, name: K, payload: Signals[ K ] ): void {

	const set = context.listeners.get( name );
	if ( ! set ) return;
	for ( const fn of [ ...set ] ) {

		try {

			( fn as ( value: Signals[ K ] ) => void )( payload );

		} catch ( error ) {

			log.error( `signal ${ name }:`, error );

		}

	}

}
