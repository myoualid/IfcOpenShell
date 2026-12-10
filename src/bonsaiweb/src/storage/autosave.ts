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

/** Returns the function that stops. */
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
