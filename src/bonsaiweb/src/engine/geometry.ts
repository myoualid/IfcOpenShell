// This file was generated with the assistance of an AI coding tool.
//
// The convert worker of an engine: the desktop's GeometryStreamer thread.
// An .ifc streams from it as shapes; the viewer turns them into meshes. The
// worker starts on the first job, is reused, and ends with the engine. A
// worker whose wasm trapped takes no other job: the next one starts a new
// worker.

import { createLogger } from '../project/log.js';
import type { Georef, Shape } from './viewer-api.js';
import type { Engine, Job, WorkerLike } from './types.js';

const log = /* @__PURE__ */ createLogger( 'geometry' );

export interface GeometryResult {
	georef: Georef;
	shapeCount: number;
	timings: { openMs: number, streamMs: number };
}

export interface GeometryError extends Error {
	/** the wasm trapped */
	fatal?: boolean;
	/** the IFC bytes back, for a retry on a new worker */
	bytes?: Uint8Array;
}

/**
 * The worker module is ifc-worker.js beside the library in the build
 * (scripts/build.mjs writes every file flat in dist/). It
 * starts from a blob, so it is same-origin even when the library comes from
 * a CDN; the module it imports can come from anywhere with CORS.
 */
export function createConvertWorker( moduleUrl = new URL( './ifc-worker.js', import.meta.url ).href ): WorkerLike {

	const source = `
		import { createHandler } from ${ JSON.stringify( moduleUrl ) };
		const handle = createHandler( ( message, transfer ) => self.postMessage( message, transfer ?? [] ) );
		let chain = Promise.resolve();
		self.onmessage = ( event ) => { chain = chain.then( () => handle( event.data ) ); };
	`;
	const url = URL.createObjectURL( new Blob( [ source ], { type: 'text/javascript' } ) );
	return new Worker( url, { type: 'module' } ) as unknown as WorkerLike;

}

// Rejects what a worker still owes and ends it.
function drop( engine: Engine, worker: WorkerLike, reason: string ): void {

	for ( const [ id, job ] of engine.jobs ) {

		if ( job.worker !== worker ) continue;
		engine.jobs.delete( id );
		job.reject( new Error( reason ) );

	}

	if ( engine.worker === worker ) {

		engine.worker = null;
		engine.spawning = null;

	}

	worker.terminate();

}

function receive( engine: Engine, worker: WorkerLike, data: Record<string, unknown> ): void {

	const id = Number( data.id );
	const job = engine.jobs.get( id );
	if ( ! job ) return;
	if ( data.type === 'shapes' ) {

		// a viewer that refuses a batch fails the job
		try {

			job.onShapes?.( data.shapes as never[] );

		} catch ( error ) {

			engine.jobs.delete( id );
			job.reject( error as Error );

		}

		return;

	}

	if ( data.type === 'progress' ) {

		job.onProgress?.( Number( data.ratio ) );
		return;

	}

	engine.jobs.delete( id );
	if ( data.ok ) {

		job.resolve( data );
		return;

	}

	const error: GeometryError = new Error( String( data.error || 'Conversion failed' ) );
	if ( data.fatal ) {

		error.fatal = true;
		error.bytes = data.bytes as Uint8Array | undefined;
		job.reject( error );
		drop( engine, worker, `convert worker crashed: ${ error.message }` );
		return;

	}

	job.reject( error );

}

function spawn( engine: Engine ): Promise<WorkerLike> {

	engine.spawning ??= Promise.resolve().then( () => {

		const worker = engine.createWorker();
		engine.worker = worker;
		worker.onmessage = ( event ) => receive( engine, worker, event.data as Record<string, unknown> );
		// a worker that fails to load its modules fires 'error' once and never answers
		worker.onerror = ( event ) => {

			const failure = event as { error?: Error, message?: string } | null;
			drop( engine, worker, `convert worker error: ${ failure?.error?.stack || failure?.error?.message || failure?.message || 'worker failed' }` );

		};

		return worker;

	} ).catch( ( error: unknown ) => {

		engine.spawning = null;
		throw error;

	} );
	return engine.spawning;

}

async function post( engine: Engine, message: { type: string, bytes?: Uint8Array, filename?: string }, hooks: Pick<Job, 'onShapes' | 'onProgress'> = {} ): Promise<Record<string, unknown>> {

	if ( ! engine.alive ) throw new Error( 'the engine was destroyed' );
	const worker = await spawn( engine );
	const id = ++ engine.lastJob;
	return new Promise( ( resolve, reject ) => {

		engine.jobs.set( id, { worker, resolve, reject, ...hooks } );
		worker.postMessage( { ...message, id }, message.bytes ? [ message.bytes.buffer as ArrayBuffer ] : [] );

	} );

}

/**
 * Streams the geometry of IFC bytes from the worker. onShapes( shapes ) gets
 * each batch in the form viewer.streamShapes takes. `bytes` is transferred:
 * a caller that still needs them keeps a copy. A crash rejects with
 * error.fatal and the bytes back in error.bytes.
 */
export async function streamGeometry( engine: Engine, bytes: Uint8Array, filename: string, { onShapes, onProgress }: { onShapes?: ( shapes: Shape[] ) => void, onProgress?: ( ratio: number ) => void } = {} ): Promise<GeometryResult> {

	log.log( `stream ${ filename } (${ bytes.byteLength } bytes)` );
	const result = await post( engine, { type: 'stream', bytes, filename }, { onShapes: onShapes as Job[ 'onShapes' ], onProgress } );
	return { georef: result.georef as Georef, shapeCount: Number( result.shapeCount ), timings: result.timings as GeometryResult[ 'timings' ] };

}

/**
 * Starts the worker and loads its plugins when the page is idle, so the
 * first model does not pay for them. A warm-up that fails changes nothing:
 * the first load does the same work and reports its own error.
 */
export function warmGeometry( engine: Engine ): void {

	const idle = globalThis.requestIdleCallback ?? ( ( callback: () => void ) => setTimeout( callback, 1 ) );
	idle( () => {

		post( engine, { type: 'warm' } ).catch( ( error ) => log.warn( 'warm-up failed:', error ) );

	} );

}

/** Ends the worker; what it still owes rejects. */
export function stopGeometry( engine: Engine ): void {

	if ( engine.worker ) drop( engine, engine.worker, 'the engine was destroyed' );

}
