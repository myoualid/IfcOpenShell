// This file was generated with the assistance of an AI coding tool.
//
// The convert workers of an engine: the desktop's GeometryStreamer thread.
// An .ifc streams from them as shapes; the viewer turns them into meshes.
// One worker starts on the first job, is reused, and ends with the engine.
// A large file is split: more workers start for its stream, each one
// converts one part of the shapes, and they end with the stream. A worker
// whose wasm trapped takes no other job: the next one starts a new worker.

import type { ClashDetection } from '../ifc/clash.js';
import type { ClashRule } from '../clash/types.js';
import { createLogger } from '../context/log.js';
import type { Part } from '../ifc/stream.js';
import type { Georef, Shape } from './viewer-api.js';
import type { Engine, Job, WorkerLike } from './types.js';

const log = /* @__PURE__ */ createLogger( 'geometry' );

// A smaller file converts on one worker: each worker more has its start-up
// to pay, and opens the whole file.
const SPLIT_BYTES = 16 * 1024 * 1024;

type Hooks = Pick<Job, 'onShapes' | 'onProgress'>;

export interface GeometryResult {
	georef: Georef;
	shapeCount: number;
	timings: { openMs: number, streamMs: number };
}

export interface GeometryError extends Error {
	/** true when the wasm stopped with a trap */
	fatal?: boolean;
	/** the IFC bytes back, for a retry on a new worker */
	bytes?: Uint8Array;
}

/**
 * The worker module is ifc-worker.js of the assets folder (scripts/build.mjs).
 * It starts from a blob, so it is same-origin even when the assets come
 * from a CDN; the module it imports can come from anywhere with CORS.
 */
export function createConvertWorker( moduleUrl: string ): WorkerLike {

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

// Starts a worker and listens to it.
function start( engine: Engine ): WorkerLike {

	const worker = engine.createWorker();
	worker.onmessage = ( event ) => receive( engine, worker, event.data as Record<string, unknown> );
	// a worker that fails to load its modules fires 'error' once and never answers
	worker.onerror = ( event ) => {

		const failure = event as { error?: Error, message?: string } | null;
		drop( engine, worker, `convert worker error: ${ failure?.error?.stack || failure?.error?.message || failure?.message || 'worker failed' }` );

	};

	return worker;

}

// The worker that stays: it starts on first use.
function spawn( engine: Engine ): Promise<WorkerLike> {

	if ( ! engine.alive ) return Promise.reject( new Error( 'the engine was destroyed' ) );
	engine.spawning ??= Promise.resolve().then( () => {

		engine.worker = start( engine );
		return engine.worker;

	} ).catch( ( error: unknown ) => {

		engine.spawning = null;
		throw error;

	} );
	return engine.spawning;

}

// Gives a job to a worker. The bytes of the message are transferred.
function send( engine: Engine, worker: WorkerLike, message: { type: string, bytes?: Uint8Array, filename?: string, part?: Part }, hooks: Hooks = {} ): Promise<Record<string, unknown>> {

	const id = ++ engine.lastJob;
	return new Promise( ( resolve, reject ) => {

		engine.jobs.set( id, { worker, resolve, reject, ...hooks } );
		worker.postMessage( { ...message, id, kernels: engine.kernels }, message.bytes ? [ message.bytes.buffer as ArrayBuffer ] : [] );

	} );

}

// One stream. A large file goes to `count` workers: the one that stays, and
// workers that live as long as the stream. Each one takes one part of the
// shapes (ifc/stream.ts).
async function convert( engine: Engine, bytes: Uint8Array, filename: string, { onShapes, onProgress }: { onShapes?: ( shapes: Shape[] ) => void, onProgress?: ( ratio: number ) => void } ): Promise<GeometryResult> {

	const first = await spawn( engine );
	const count = bytes.byteLength < SPLIT_BYTES ? 1 : engine.workerCount;
	log.log( `stream ${ filename } (${ bytes.byteLength } bytes, ${ count } ${ count === 1 ? 'worker' : 'workers' })` );
	// each worker more gets a copy, made before the bytes go to the first one
	const copies = Array.from( { length: count - 1 }, () => bytes.slice() );
	const ratios = new Array<number>( count ).fill( 0 );
	const extras: WorkerLike[] = [];
	try {

		while ( extras.length < copies.length ) extras.push( start( engine ) );
		const results = await Promise.all( [ first, ...extras ].map( ( worker, index ) => send( engine, worker, {
			type: 'stream',
			bytes: index ? copies[ index - 1 ]! : bytes,
			filename,
			...( count > 1 && { part: { index, count } } ),
		}, {
			onShapes: onShapes as Job[ 'onShapes' ],
			// the progress of the file is the mean of its parts
			onProgress: onProgress && ( ( ratio ) => {

				ratios[ index ] = ratio;
				onProgress( ratios.reduce( ( sum, value ) => sum + value ) / count );

			} ),
		} ) ) );
		const timings = results.map( ( result ) => result.timings as GeometryResult[ 'timings' ] );
		return {
			georef: results[ 0 ]!.georef as Georef,
			shapeCount: results.reduce( ( sum, result ) => sum + Number( result.shapeCount ), 0 ),
			// the parts run at the same time
			timings: { openMs: Math.max( ...timings.map( ( part ) => part.openMs ) ), streamMs: Math.max( ...timings.map( ( part ) => part.streamMs ) ) },
		};

	} catch ( error ) {

		// the other parts are of no use: their workers end, the one that stays too
		if ( count > 1 ) drop( engine, first, 'a part of the stream failed' );
		throw error;

	} finally {

		for ( const worker of extras ) drop( engine, worker, 'the stream ended' );

	}

}

/**
 * Streams the geometry of IFC bytes from the workers. onShapes( shapes ) gets
 * each batch in the form viewer.streamShapes takes. `bytes` is transferred:
 * a caller that still needs them keeps a copy. A crash rejects with
 * error.fatal and the bytes back in error.bytes. One file converts at a
 * time: each worker of a stream holds the whole file.
 */
export function streamGeometry( engine: Engine, bytes: Uint8Array, filename: string, hooks: { onShapes?: ( shapes: Shape[] ) => void, onProgress?: ( ratio: number ) => void } = {} ): Promise<GeometryResult> {

	const stream = engine.streaming.then( () => convert( engine, bytes, filename, hooks ) );
	// the next stream starts when this one ends, also when it fails
	engine.streaming = stream.then( () => {}, () => {} );
	return stream;

}

/**
 * Finds the clashes of a rule in the convert worker (ifc/clash.ts). The
 * worker opens a copy of the bytes of each model: the caller keeps its own.
 * It runs after the streams that are already queued.
 */
export function clashInWorker( engine: Engine, models: Array<{ id: string, bytes: Uint8Array, filename: string }>, rule: ClashRule ): Promise<ClashDetection> {

	const job = engine.streaming.then( async () => {

		const worker = await spawn( engine );
		const copies = models.map( ( model ) => ( { ...model, bytes: model.bytes.slice() } ) );
		const id = ++ engine.lastJob;
		return new Promise<Record<string, unknown>>( ( resolve, reject ) => {

			engine.jobs.set( id, { worker, resolve, reject } );
			worker.postMessage( { type: 'clash', id, models: copies, rule }, copies.map( ( model ) => model.bytes.buffer as ArrayBuffer ) );

		} );

	} );
	engine.streaming = job.then( () => {}, () => {} );
	return job as unknown as Promise<ClashDetection>;

}

/** Ends the workers; what they still owe rejects. */
export function stopGeometry( engine: Engine ): void {

	for ( const { worker } of [ ...engine.jobs.values() ] ) drop( engine, worker, 'the engine was destroyed' );
	if ( engine.worker ) drop( engine, engine.worker, 'the engine was destroyed' );

}
