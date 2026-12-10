// This file was generated with the assistance of an AI coding tool.
//
// Autosave: a copy of the context to a storage a while after each change,
// while the context is dirty. The page decides to use it.

import { createLogger } from '../context/log.js';
import { isDirty, subscribe } from '../context/context.js';
import type { Context } from '../context/types.js';
import { copyContextZip } from './save.js';
import type { Storage } from './storages.js';

const log = /* @__PURE__ */ createLogger( 'storage' );

/**
 * Saves the context to `storage` when it has unsaved changes, `delay` ms after
 * the last change (5000 by default). It saves nothing while the context has no
 * model. Returns a function that stops it.
 *
 * @param storage - where the copy goes: opfsStorage() for a recovery copy
 * @param options - `delay`: milliseconds after the last change (5000)
 *
 * @example
 * ```ts
 * import { autosave, createContext, createEngine, loadModel, opfsStorage } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 *
 * const recovery = opfsStorage();
 * const copy = await recovery.read();                    // the copy of the last visit, or null
 * await loadModel( context, copy ?? '/model.ifc' );
 * const stop = autosave( context, recovery, { delay: 3000 } );   // writes 3 s after each change
 * ```
 */
export function autosave( context: Context, storage: Storage, { delay = 5000 }: { delay?: number } = {} ): () => void {

	const state: { timer: ReturnType<typeof setTimeout> | null, running: boolean } = { timer: null, running: false };
	const run = async (): Promise<void> => {

		state.timer = null;
		if ( state.running || ! isDirty( context ) || ! context.models.length ) return;
		state.running = true;
		try {

			const file = copyContextZip( context );
			await storage.write( { filename: file.name, blob: file } );

		} catch ( error ) {

			log.warn( 'autosave failed:', error );

		} finally {

			state.running = false;

		}

	};

	const schedule = (): void => {

		if ( state.timer ) clearTimeout( state.timer );
		state.timer = setTimeout( run, delay );

	};

	const off = subscribe( context, ( p ) => [ p.revision, p.models ], schedule );
	return () => {

		off();
		if ( state.timer ) clearTimeout( state.timer );

	};

}
