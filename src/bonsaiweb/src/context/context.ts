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

/**
 * The keys of ContextData that the page sets itself. A save does not write
 * them, and a change of them does not increase `revision`.
 */
export const PAGE_FACTS: readonly PageFact[] = [ 'models', 'undo', 'lastSave' ];

const DATA_KEYS = /* @__PURE__ */ Object.keys( blankData() ) as Array<keyof ContextData>;

/**
 * Returns the data keys of a context in a new object, without `revision`,
 * `engine` and the internal fields.
 */
export const dataOf = ( context: Context ): ContextData => Object.fromEntries( DATA_KEYS.map( ( key ) => [ key, context[ key ] ] ) ) as unknown as ContextData;

/**
 * Makes an empty context. With an engine, the viewer of the engine draws the
 * context, and draws each change of it.
 *
 * @example
 * ```ts
 * import { createContext, createEngine } from '@aeco-dev/bonsaiweb';
 *
 * // with an engine: the viewer draws the context
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 *
 * // with no engine: data only, for a test or a worker
 * const data = createContext();
 * console.log( context.selection, data.federation.models );
 * ```
 */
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
 * Changes the data of a context. `recipe( draft )` changes a draft copy of the
 * data, then update() applies the changes. The recipe must not be async: the
 * draft is valid only during the call. Returns true when the data changed. Each
 * change of a key that is not a page fact increases `revision` by 1.
 *
 * @example
 * ```ts
 * import { createContext, update } from '@aeco-dev/bonsaiweb';
 *
 * const context = createContext();
 * update( context, ( draft ) => {
 *
 * 	draft.render.background = '#202830';
 *
 * } );
 * console.log( context.render.background, context.revision );   // '#202830' 1
 * ```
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
 * Replaces all the data of a context. Open and undo use it. Open also sets
 * `revision`.
 */
export function replaceData( context: Context, data: ContextData, { revision = context.revision + 1 }: { revision?: number } = {} ): void {

	context.revision = revision;
	Object.assign( context, data );
	notify( context );

}

/**
 * Returns true when two values are equal: the same value, or two arrays with
 * the same items in the same order. Thus a selector can return a new array,
 * such as [ a, b ], at each call: when the items are the same, subscribe() does
 * not call `fn`.
 *
 * @example
 * ```ts
 * import { same } from '@aeco-dev/bonsaiweb';
 *
 * console.log( same( [ 'a', 'b' ], [ 'a', 'b' ] ) );   // true: arrays compare item by item
 * console.log( same( { a: 1 }, { a: 1 } ) );           // false: two different objects
 * ```
 */
export function same( a: unknown, b: unknown ): boolean {

	if ( a === b ) return true;
	if ( ! Array.isArray( a ) || ! Array.isArray( b ) || a.length !== b.length ) return false;
	return a.every( ( item, index ) => item === b[ index ] );

}

/**
 * The options of subscribe(): how it compares two values, and if it calls `fn`
 * at once.
 */
export interface SubscribeOptions<T> {
	/**
	 * returns true when two values are equal. The default is same(), which also
	 * compares arrays item by item.
	 */
	equals?: ( a: T, b: T ) => boolean;
	/** true calls `fn` one time at once, with `previous` undefined */
	immediate?: boolean;
}

/**
 * Calls `fn( next, previous )` each time `selector( context )` returns a value
 * that is not equal to the last one. Returns a function that stops the calls.
 *
 * @param selector - picks the part of the context to watch
 * @param fn - runs with the new part and the part before
 * @param options - `equals` compares two parts (same() when not given); `immediate` also calls fn now
 *
 * @example
 * ```ts
 * import { createContext, select, subscribe } from '@aeco-dev/bonsaiweb';
 *
 * const context = createContext();
 * const stop = subscribe( context, ( c ) => c.selection, ( next, previous ) => {
 *
 * 	console.log( 'the selection was', previous, 'and is', next );
 *
 * } );
 * select( context, [ '2O2Fr$t4X7Zf8NOew3FLOH' ] );   // the function runs
 * stop();
 * ```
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
 *
 * @example
 * ```ts
 * import { createContext, isDirty, update } from '@aeco-dev/bonsaiweb';
 *
 * const context = createContext();
 * console.log( isDirty( context ) );   // false
 * update( context, ( draft ) => {
 *
 * 	draft.render.background = '#ffffff';
 *
 * } );
 * console.log( isDirty( context ) );   // true, until the next save
 * ```
 */
export function isDirty( context: Context ): boolean {

	const { lastSave, models } = context;
	return context.revision !== lastSave.revision || models.some( ( model ) => model.revision !== ( lastSave.models[ model.id ] ?? 0 ) );

}

/**
 * Records the revision of the context and of each model now. isDirty() compares
 * with these values. A page that opens a start model calls it, so that the
 * start model alone is no unsaved work.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, isDirty, loadModel, markSaved } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 * markSaved( context );
 * console.log( isDirty( context ) );   // false
 * ```
 */
export function markSaved( context: Context ): void {

	const models = Object.fromEntries( context.models.map( ( model ) => [ model.id, model.revision ] ) );
	update( context, ( draft ) => {

		draft.lastSave = { revision: context.revision, models };

	} );

}
