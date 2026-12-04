// This file was generated with the assistance of an AI coding tool.

// The geometry of a model, as the desktop viewer makes it. An .ifc streams
// from the convert worker (the desktop's GeometryStreamer thread) as shapes;
// the viewer turns them into meshes and instances. The products an edit
// changed stream from the live file on the main thread.
//
// The iterator is tool.Ifc.stream, which the worker (src/convert-worker.js)
// and this tool both call. The worker is a resource of the bound class:
// spawned on first use, reused, and ended by destroy().

import { createLogger } from '../core/log.js';
import { Tool } from '../core/tool.js';

const log = createLogger( 'geometry' );

// esbuild writes the worker next to the bundle in dist/. The name is split so
// esbuild does not treat it as an asset of this source file.
const CONVERT_WORKER_URL = new URL( './convert-' + 'worker.js', import.meta.url );

// Starts the convert worker, dist/convert-worker.js, a sibling of the bundle.
// The build imports every dependency by URL, so the worker needs no import
// map. It starts from a blob so it is same-origin even when the bundle comes
// from a CDN; the module the blob imports can come from anywhere with CORS.
// The browser holds messages until the module has run, so none are lost.

function createConvertWorker( moduleUrl ) {

	const source = `
		import { handleMessage } from ${ JSON.stringify( moduleUrl ) };
		let chain = Promise.resolve();
		self.onmessage = ( event ) => {
			const data = event.data;
			chain = chain.then( () => handleMessage( { data } ) );
		};
	`;
	const blob = new Blob( [ source ], { type: 'text/javascript' } );
	return new Worker( URL.createObjectURL( blob ), { type: 'module' } );

}

export class Geometry extends Tool {

	static worker = null;
	static spawning = null;
	static jobs = null;
	static lastJob = 0;

	// Ends the worker. The session calls it from destroy().
	static destroy() {

		if ( this.worker ) this._drop( this.worker, 'bonsai was destroyed' );

	}

	// Loads the main-thread schemas and spawns the worker when the page is
	// idle, so the first model does not pay those cold starts. One plugin at
	// a time: parallel loads contend. A warm-up that fails changes nothing:
	// the first load does the same work and reports its own error.
	static warm() {

		const idle = globalThis.requestIdleCallback ?? ( ( callback ) => setTimeout( callback, 1 ) );
		idle( async () => {

			try {

				for ( const schema of [ 'ifc4', 'ifc2x3' ] ) await this.bonsai.tool.Ifc.loadSchema( schema );

				if ( typeof Worker !== 'undefined' ) await this._post( { type: 'warm' } );

			} catch ( error ) {

				log.warn( 'warm-up failed:', error );

			}

		} );

	}

	// THE WORKER

	static _spawn() {

		this.spawning ??= Promise.resolve().then( () => {

			// The worker imports ifcopenshell from the same URLs as the page,
			// so the browser reuses the cached modules and wasm.
			const worker = createConvertWorker( CONVERT_WORKER_URL.href );
			this.worker = worker;
			worker.onmessage = ( ev ) => this._receive( worker, ev.data );
			// A worker that fails to load its module graph fires 'error' once
			// and never answers postMessage: reject what it owes.
			worker.onerror = ( ev ) => {

				const detail = ev?.error?.stack || ev?.error?.message || ev?.message || 'worker failed';
				this._drop( worker, `convert worker error: ${ detail }` );

			};

			worker.onmessageerror = ( ev ) => log.error( 'convert worker messageerror:', ev );
			return worker;

		} ).catch( ( error ) => {

			this.spawning = null;
			throw error;

		} );
		return this.spawning;

	}

	static _receive( worker, data ) {

		const job = this.jobs?.get( data.id );
		if ( ! job ) return;
		if ( data.type === 'shapes' ) {

			// A viewer that refuses a batch fails the job; the worker ends it.
			try {

				job.onShapes?.( data.shapes );

			} catch ( error ) {

				this.jobs.delete( data.id );
				job.reject( error );

			}

			return;

		}

		if ( data.type === 'progress' ) {

			job.onProgress?.( data.ratio );
			return;

		}

		this.jobs.delete( data.id );
		if ( data.ok ) {

			job.resolve( data );

		} else if ( data.fatal ) {

			// The wasm trapped: its heap is suspect, so this worker takes no
			// other job.
			const error = new Error( data.error || 'Conversion crashed' );
			error.fatal = true;
			error.bytes = data.bytes;
			job.reject( error );
			this._drop( worker, `convert worker crashed: ${ error.message }` );

		} else {

			job.reject( new Error( data.error || 'Conversion failed' ) );

		}

	}

	// A faulted worker does not answer the next message. Rejects what it
	// still owes and ends it; the next job spawns a new one.
	static _drop( worker, reason ) {

		for ( const [ id, job ] of this.jobs ?? [] ) {

			if ( job.worker !== worker ) continue;
			this.jobs.delete( id );
			job.reject( new Error( reason ) );

		}

		if ( this.worker === worker ) {

			this.worker = null;
			this.spawning = null;

		}

		worker.terminate();

	}

	// One job; `bytes` is transferred.
	static async _post( message, { onShapes, onProgress } = {} ) {

		const worker = await this._spawn();
		const id = ++ this.lastJob;
		this.jobs ??= new Map();
		return new Promise( ( resolve, reject ) => {

			this.jobs.set( id, { worker, resolve, reject, onShapes, onProgress } );
			worker.postMessage( { ...message, id }, message.bytes ? [ message.bytes.buffer ] : [] );

		} );

	}

	// JOBS

	// Streams the geometry of IFC bytes from the worker. onShapes( shapes )
	// gets each batch in the form viewer.streamShapes takes. Resolves with
	// { georef, shapeCount, timings }. `bytes` is transferred, so a
	// caller that still needs the IFC keeps its own copy. A crash rejects
	// with error.fatal and the bytes back in error.bytes.
	static async stream( bytes, filename, { onShapes, onProgress } = {} ) {

		log.log( `stream ${ filename } (${ bytes.byteLength } bytes)` );
		const result = await this._post( { type: 'stream', bytes, filename }, { onShapes, onProgress } );
		return { georef: result.georef, shapeCount: result.shapeCount, timings: result.timings };

	}

	// Streams some products of a live file, by entity id: the part of a model
	// that an edit changed. On the main thread, where the live file is.
	// Resolves with { georef, shapeCount }.
	static async streamProducts( file, ids, onShapes ) {

		const shapes = [];
		const result = await this.bonsai.tool.Ifc.stream( file, { only: ids, onShape: ( shape ) => shapes.push( shape ) } );
		if ( shapes.length ) onShapes( shapes );
		return result;

	}

}
