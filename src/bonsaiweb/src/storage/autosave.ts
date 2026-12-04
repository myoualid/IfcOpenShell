// This file was generated with the assistance of an AI coding tool.
//
// Autosave: a copy of the project to a storage a while after each change,
// while the project is dirty. The page decides to use it.
//
//   const stop = autosave( project, opfsStorage() );

import { createLogger } from '../project/log.js';
import { isDirty, subscribe } from '../project/project.js';
import type { Project } from '../project/types.js';
import { copyProjectZip } from './save.js';
import type { Storage } from './storages.js';

const log = /* @__PURE__ */ createLogger( 'storage' );

/** Returns the function that stops. */
export function autosave( project: Project, storage: Storage, { delay = 5000 }: { delay?: number } = {} ): () => void {

	const state: { timer: ReturnType<typeof setTimeout> | null, running: boolean } = { timer: null, running: false };
	const run = async (): Promise<void> => {

		state.timer = null;
		if ( state.running || ! isDirty( project ) || ! project.current.models.length ) return;
		state.running = true;
		try {

			const file = copyProjectZip( project );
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

	const off = subscribe( project, ( p ) => [ p.revision, p.current.models ], schedule );
	return () => {

		off();
		if ( state.timer ) clearTimeout( state.timer );

	};

}
