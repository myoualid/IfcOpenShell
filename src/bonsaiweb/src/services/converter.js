// This file was generated with the assistance of an AI coding tool.

// Converter — turning .ifc bytes into an .ifcview sidecar: the conversion
// settings, the worker that does it, and the benchmark. Loader pairs the
// result with a live file; this does not know about sources or the scene.

import { createLogger } from '../util/log.js';
import { resolveThread, THREADS } from '../pipeline/thread.js';
import { createConvertWorker } from '../pipeline/worker-host.js';
import { initIfcOpenShell } from '../runtime.js';

const log = createLogger( 'loader' );

// Startup values come from options.geometry, through configure().
const DELIVERIES = [ 'stream', 'end' ];
// esbuild writes the worker next to the bundle in dist/. The name is split so
// esbuild does not treat it as an asset of this source file.
const CONVERT_WORKER_URL = new URL( './convert-' + 'worker.js', import.meta.url );

export class Converter {

	constructor( bonsai ) {

		this.bonsai = bonsai;
		this.ifcRuntime = null;
		this.convertWorker = null;
		this.convertWorkerPromise = null;
		this.convertWorkerSeq = 0;
		this.convertWorkerPending = new Map();
		this.defaults = { kernel: 'opencascade', thread: 'worker', delivery: 'stream' };

	}

	// Ends the worker. The session calls it from destroy().
	destroy() {

		if ( this.convertWorker ) this._dropConvertWorker( this.convertWorker, 'bonsai was destroyed' );

	}

	configure( options = {} ) {

		const next = { ...this.defaults, ...this._pickConvertOptions( options ) };
		this._validateConvertOptions( next );
		Object.assign( this.defaults, next );
		return this.convertOptions();

	}

	convertOptions( overrides = {} ) {

		const opts = { ...this.defaults, ...this._pickConvertOptions( overrides ) };
		this._validateConvertOptions( opts );
		return opts;

	}

	_pickConvertOptions( options ) {

		const picked = {};
		for ( const key of [ 'kernel', 'thread', 'delivery' ] ) {

			if ( options?.[ key ] != null ) picked[ key ] = options[ key ];

		}

		return picked;

	}

	_validateConvertOptions( { thread, delivery } ) {

		if ( ! THREADS.includes( thread ) ) resolveThread( thread );
		if ( ! DELIVERIES.includes( delivery ) ) {

			throw new Error( `unknown geometry delivery "${ delivery }" (expected ${ DELIVERIES.join( ' | ' ) })` );

		}

	}

	// Pre-load the live-file schemas and spawn the convert worker after
	// appReady, so the first model does not pay those cold starts on the
	// interaction path. One plugin at a time: parallel loads contend.
	warmRuntimes() {

		const idle = globalThis.requestIdleCallback
			?? ( ( callback ) => setTimeout( callback, 1 ) );
		// One runtime at a time: parallel schema plugin loads contend.
		idle( () => {

			void this._warmMainSchema().then( () => this._warmConvertWorker() );

		} );

	}

	async _warmMainSchema() {

		try {

			this.ifcRuntime ??= await initIfcOpenShell();
			for ( const schema of [ 'ifc4', 'ifc2x3' ] ) {

				if ( this.ifcRuntime.loadedPlugins().includes( `schema:${ schema }` ) ) continue;
				log.log( `pre-warming main-thread schema:${ schema }` );
				await this.ifcRuntime.loadPlugin( 'schema', schema );

			}

		} catch ( err ) {

			log.warn( 'main-thread schema warm failed:', err );

		}

	}

	async _warmConvertWorker() {

		if ( typeof Worker === 'undefined' ) return;

		const { kernel } = this.defaults;
		try {

			const worker = await this._getConvertWorker();
			const id = ++ this.convertWorkerSeq;
			await new Promise( ( resolve, reject ) => {

				this.convertWorkerPending.set( id, { worker, resolve, reject } );
				worker.postMessage( { id, type: 'warm', kernel } );

			} );
			log.log( `convert worker warmed (kernel=${ kernel })` );

		} catch ( err ) {

			log.warn( 'convert worker warm failed:', err );

		}

	}

	// ---- Add / remove sources ---------------------------------------

	// Spawned on first use and reused afterwards.
	_getConvertWorker() {

		this.convertWorkerPromise ??= this._spawnConvertWorker();
		return this.convertWorkerPromise;

	}

	async _spawnConvertWorker() {

		log.log( 'spawning convert worker:', CONVERT_WORKER_URL.href );
		// The worker imports ifcopenshell from the same URLs as the page,
		// so the browser reuses the cached modules and wasm.
		try {

			const worker = createConvertWorker( CONVERT_WORKER_URL.href );
			this.convertWorker = worker;
			worker.onmessage = ( ev ) => {

				const { id, type } = ev.data;
				const pending = this.convertWorkerPending.get( id );
				if ( ! pending ) return;
				if ( type === 'progress' ) {

					pending.onConvertProgress?.( ev.data.progress );

				} else if ( type === 'part' ) {

					pending.partChain = ( pending.partChain ?? Promise.resolve() )
						.then( () => pending.onPart?.( ev.data.bytes ) )
						.catch( ( err ) => log.error( 'onPart failed:', err ) );

				} else if ( type === 'warmed' ) {

					this.convertWorkerPending.delete( id );
					if ( ev.data.ok ) pending.resolve?.( ev.data );
					else pending.reject?.( new Error( ev.data.error || 'Convert worker warm failed' ) );

				} else if ( type === 'result' ) {

					this.convertWorkerPending.delete( id );
					const finish = () => {

						if ( ev.data.ok ) {

							pending.resolve( ev.data );

						} else if ( ev.data.fatal ) {

							// The wasm trapped: its heap is suspect, so this worker
							// must not take another job.
							const err = new Error( ev.data.error || 'Conversion crashed' );
							err.fatal = true;
							err.bytes = ev.data.bytes;
							pending.reject( err );
							this._dropConvertWorker( worker, `convert worker crashed: ${ err.message }` );

						} else {

							pending.reject( new Error( ev.data.error || 'Conversion failed' ) );

						}

					};

					if ( pending.partChain ) pending.partChain.then( finish, finish );
					else finish();

				}

			};

			// A worker that fails to load its module graph fires 'error'
			// once and never answers postMessage — reject pending promises.
			worker.onerror = ( ev ) => {

				const detail = ev?.error?.stack || ev?.error?.message || ev?.message || 'worker failed';
				const msg = `convert worker error: ${ detail }`;
				log.error( msg, ev );
				this._dropConvertWorker( worker, msg );

			};

			worker.onmessageerror = ( ev ) => {

				log.error( 'convert worker messageerror:', ev );

			};

			return worker;

		} catch ( err ) {

			this.convertWorkerPromise = null;
			throw err;

		}

	}

	// A faulted worker will not answer the next postMessage. Reject what it
	// still owes, terminate it, and let the following load spawn a new one.
	_dropConvertWorker( worker, reason ) {

		for ( const [ id, pending ] of this.convertWorkerPending ) {

			if ( pending.worker !== worker ) continue;
			this.convertWorkerPending.delete( id );
			pending.reject( new Error( reason ) );

		}

		if ( this.convertWorker === worker ) {

			this.convertWorker = null;
			this.convertWorkerPromise = null;

		}

		worker.terminate();

	}

	// Resolves to .ifcview bytes. `bytes` is transferred to the worker, so
	// callers that still need the IFC must keep their own copy.
	async _convert( bytes, filename, hooks ) {

		const result = await this._convertDetailed( bytes, filename, hooks );
		return result.sidecarBytes;

	}

	// Time one IFC → .ifcview conversion without streaming it. Headless:
	// `await bonsai.tool.this.benchmark(file, { kernel: 'manifold' })`.
	// `input` is a File, a URL string, or IFC bytes. The caller's buffer is not transferred.
	async benchmark( input, options = {} ) {

		const { bytes, filename } = await this._benchmarkInput( input, options );
		const wallStart = performance.now();
		const result = await this._convertDetailed( bytes.slice(), filename, options );
		const wallMs = performance.now() - wallStart;
		const report = {
			filename,
			kernel: result.kernel,
			thread: result.thread,
			numThreads: result.numThreads,
			ifcBytes: bytes.byteLength,
			sidecarBytes: result.sidecarBytes?.byteLength ?? 0,
			meshCount: result.meshCount ?? 0,
			productCount: result.productCount ?? 0,
			timings: result.timings ?? null,
			wallMs,
		};
		if ( options.keepSidecar ) report.sidecar = result.sidecarBytes;
		const phases = report.timings
			? ` init ${ report.timings.initMs.toFixed( 0 ) }ms tessellate ${ report.timings.tessellateMs.toFixed( 0 ) }ms serialize ${ report.timings.serializeMs.toFixed( 0 ) }ms`
			: '';
		log.log(
			`benchmark ${ filename } ${ report.kernel } ${ report.thread } ×${ report.numThreads ?? 1 }: wall ${ wallMs.toFixed( 0 ) }ms${ phases }, sidecar ${ report.sidecarBytes } bytes`,
		);
		return report;

	}

	async _benchmarkInput( input, options ) {

		if ( typeof input === 'string' ) {

			const res = await fetch( input );
			if ( ! res.ok ) throw new Error( `fetch ${ input } failed: ${ res.status }` );
			return {
				bytes: new Uint8Array( await res.arrayBuffer() ),
				filename: options.filename ?? input.split( '/' ).pop() ?? 'model.ifc',
			};

		}

		if ( typeof File !== 'undefined' && input instanceof File ) {

			return {
				bytes: new Uint8Array( await input.arrayBuffer() ),
				filename: input.name,
			};

		}

		const bytes = input instanceof Uint8Array ? input : new Uint8Array( input );
		return { bytes, filename: options.filename ?? 'model.ifc' };

	}

	async _convertDetailed( bytes, filename, hooks ) {

		const { kernel, thread: requested } = this.convertOptions( hooks );
		const thread = resolveThread( requested );
		// The converter clamps this against the runtime's thread support.
		const numThreads = hooks?.numThreads;
		log.log( `convert ${ filename } kernel=${ kernel } thread=${ thread } (${ bytes.byteLength } bytes)` );

		if ( thread === 'main' ) {

			const { convertBytes } = await import( '../pipeline/main-thread.js' );
			const result = await convertBytes( bytes, filename, {
				kernel,
				numThreads,
				settings: hooks?.settings,
				exclude: hooks?.exclude,
				onProgress: hooks?.onConvertProgress,
				onPart: hooks?.onPart,
			} );
			return {
				sidecarBytes: result.sidecarBytes,
				meshCount: result.meshCount ?? 0,
				productCount: result.productCount ?? 0,
				timings: result.timings ?? null,
				numThreads: result.numThreads ?? numThreads,
				kernel,
				thread,
			};

		}

		let usedKernel = kernel;
		let message;
		try {

			message = await this._convertInWorker( kernel, bytes, filename, numThreads, hooks );

		} catch ( err ) {

			// A crashing kernel (manifold on some files) gets one retry with
			// OpenCASCADE on a fresh worker. Callers can opt out.
			const fallback = 'opencascade';
			if ( ! err.fatal || ! err.bytes || kernel === fallback || hooks?.retryKernel === false ) throw err;
			log.warn( `kernel ${ kernel } crashed on ${ filename } (${ err.message }); retrying with ${ fallback }` );
			usedKernel = fallback;
			hooks?.onConvertRetry?.( { kernel: fallback, reason: err.message } );
			message = await this._convertInWorker( fallback, err.bytes, filename, numThreads, hooks );

		}

		return {
			sidecarBytes: message.sidecarBytes,
			meshCount: message.meshCount ?? 0,
			productCount: message.productCount ?? 0,
			timings: message.timings ?? null,
			numThreads: message.numThreads ?? numThreads,
			kernel: usedKernel,
			thread,
		};

	}

	async _convertInWorker( kernel, bytes, filename, numThreads, hooks ) {

		const worker = await this._getConvertWorker();
		const id = ++ this.convertWorkerSeq;
		return new Promise( ( resolve, reject ) => {

			this.convertWorkerPending.set( id, {
				worker,
				resolve,
				reject,
				onConvertProgress: hooks?.onConvertProgress,
				onPart: hooks?.onPart,
			} );
			const payload = {
				id,
				bytes,
				filename,
				kernel,
				numThreads,
				settings: hooks?.settings,
				exclude: hooks?.exclude,
				streamParts: typeof hooks?.onPart === 'function',
			};
			worker.postMessage( payload, [ bytes.buffer ] );

		} );

	}

}

