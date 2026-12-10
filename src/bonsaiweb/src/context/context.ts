// This file was generated with the assistance of an AI coding tool.
//
// The context: one record of plain data, and the functions that change it
// and follow it.
//
// Each key of the data is replaced on a change and never changed in place,
// so a reference is a snapshot: undo keeps references. A change copies only
// the parts it touches (./draft.ts).

import { blankData } from './data.js';
import { produce } from './draft.js';
import type { Engine } from '../engine/types.js';
import type { Context, ContextData, PageFact } from './types.js';

/** The keys of the data that this page computes: a save does not write them, and they count no revision. */
export const PAGE_FACTS: readonly PageFact[] = [ 'models', 'undo', 'lastSave' ];

const DATA_KEYS = /* @__PURE__ */ Object.keys( blankData() ) as Array<keyof ContextData>;

/** The data of a context: a snapshot of its keys. */
export const dataOf = ( context: Context ): ContextData => Object.fromEntries( DATA_KEYS.map( ( key ) => [ key, context[ key ] ] ) ) as unknown as ContextData;

/** With an engine, its viewer draws the context and follows it. */
export function createContext( engine: Engine | null = null ): Context {

	const context: Context = {
		...blankData(),
		revision: 0,
		engine,
		watchers: new Set(),
		listeners: new Map(),
		history: null,
	};
	engine?.attach( context );
	return context;

}

function notify( context: Context ): void {

	for ( const fn of [ ...context.watchers ] ) {

		try {

			fn();

		} catch ( error ) {

			console.error( '[bonsai] subscriber:', error );

		}

	}

}

/**
 * The recipe changes the draft. It is not async: the draft lives for that
 * one call. Returns true when the context changed. A change of a key that
 * is not a page fact counts a revision.
 */
export function update( context: Context, recipe: ( draft: ContextData ) => undefined | void ): boolean {

	const base = dataOf( context );
	const next = produce( base, recipe );
	if ( next === base ) return false;
	if ( DATA_KEYS.some( ( key ) => next[ key ] !== base[ key ] && ! PAGE_FACTS.includes( key as PageFact ) ) ) context.revision += 1;
	Object.assign( context, next );
	notify( context );
	return true;

}

/**
 * Replaces the whole data, as open and undo do. Open gives the revision.
 */
export function replaceData( context: Context, data: ContextData, { revision = context.revision + 1 }: { revision?: number } = {} ): void {

	context.revision = revision;
	Object.assign( context, data );
	notify( context );

}

/** Arrays compare item by item, so a selector may return [ a, b ]. */
export function same( a: unknown, b: unknown ): boolean {

	if ( a === b ) return true;
	if ( ! Array.isArray( a ) || ! Array.isArray( b ) || a.length !== b.length ) return false;
	return a.every( ( item, index ) => item === b[ index ] );

}

/** How subscribe() compares and when it first calls. */
export interface SubscribeOptions<T> {
	/**
	 * true when two values are the same; same() by default, which compares
	 * arrays and plain objects by their items
	 */
	equals?: ( a: T, b: T ) => boolean;
	/** call `fn` once now, with no previous value */
	immediate?: boolean;
}

/**
 * `selector( context )` picks a part; `fn( part, previous )` runs when it
 * changes. Returns the function that stops it.
 */
export function subscribe<T>( context: Context, selector: ( context: Context ) => T, fn: ( next: T, previous: T | undefined ) => void, { equals = same, immediate = false }: SubscribeOptions<T> = {} ): () => void {

	let current = selector( context );
	const check = (): void => {

		const next = selector( context );
		if ( equals( next, current ) ) return;
		const previous = current;
		current = next;
		fn( next, previous );

	};

	context.watchers.add( check );
	if ( immediate ) fn( current, undefined );
	return () => {

		context.watchers.delete( check );

	};

}

/**
 * Whether the context changed since the last save or open: its data, or the
 * IFC file of a model.
 */
export function isDirty( context: Context ): boolean {

	const { lastSave, models } = context;
	return context.revision !== lastSave.revision || models.some( ( model ) => model.revision !== ( lastSave.models[ model.id ] ?? 0 ) );

}

/** What isDirty() compares with: the revision now, and each model's. */
export function markSaved( context: Context ): void {

	const models = Object.fromEntries( context.models.map( ( model ) => [ model.id, model.revision ] ) );
	update( context, ( draft ) => {

		draft.lastSave = { revision: context.revision, models };

	} );

}
