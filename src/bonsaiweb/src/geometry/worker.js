// Module loaded inside the convert worker (see worker-host.js): the web form
// of the desktop's GeometryStreamer thread. The main thread keeps its own
// ifcopenshell instance for live files; this one runs the geometry iterator
// and posts the shapes.
//
//   { type: 'warm' }                            → { type: 'warmed' }
//   { type: 'stream', id, bytes, filename }
//        → { type: 'shapes', shapes }*  { type: 'progress', ratio }*
//        → { type: 'result', georef, shapeCount, timings }

import { createLogger } from '../core/log.js';
import { openIfc, streamGeometry, warmRuntime } from './ifcopenshell/streamer.js';

const log = createLogger( 'convert-worker' );

// Shapes go out in batches: one message per shape costs more than the shape.
const BATCH_MS = 30;
const BATCH_BYTES = 8 * 1024 * 1024;

self.addEventListener( 'unhandledrejection', ( ev ) => {

	log.error( 'unhandled rejection:', ev.reason );

} );

// A trap inside the wasm (out-of-bounds access, unreachable) leaves the
// runtime's heap in an unknown state, so every later call is suspect too.
function isFatalWasmError( err ) {

	for ( let e = err; e; e = e.cause ) {

		if ( typeof WebAssembly !== 'undefined' && e instanceof WebAssembly.RuntimeError ) return true;

	}

	return /memory access out of bounds|unreachable|table index is out of bounds/i.test( err?.message ?? '' );

}

let poisoned = false;

function batcher( id ) {

	let shapes = [];
	let transfer = [];
	let bytes = 0;
	let last = performance.now();
	const flush = () => {

		if ( ! shapes.length ) return;
		self.postMessage( { id, type: 'shapes', shapes }, transfer );
		shapes = [];
		transfer = [];
		bytes = 0;
		last = performance.now();

	};

	const add = ( shape ) => {

		shapes.push( shape );
		for ( const array of [ shape.verts, shape.faces, shape.materialIds, shape.materials, shape.placement ] ) {

			if ( array.byteLength ) {

				transfer.push( array.buffer );
				bytes += array.byteLength;

			}

		}

		if ( bytes >= BATCH_BYTES || performance.now() - last >= BATCH_MS ) flush();

	};

	return { add, flush };

}

async function stream( { id, bytes, filename } ) {

	const started = performance.now();
	const file = await openIfc( bytes, filename );
	const openMs = performance.now() - started;
	try {

		const batch = batcher( id );
		const result = await streamGeometry( file, {
			onShape: batch.add,
			onProgress: ( ratio ) => self.postMessage( { id, type: 'progress', ratio } ),
		} );
		batch.flush();
		return {
			georef: result.georef,
			shapeCount: result.shapeCount,
			timings: { openMs, streamMs: performance.now() - started - openMs },
		};

	} finally {

		file.dispose();

	}

}

export async function handleMessage( e ) {

	const { id, type, bytes, filename } = e.data;
	if ( type === 'warm' ) {

		try {

			await warmRuntime();
			self.postMessage( { id, type: 'warmed', ok: true } );

		} catch ( err ) {

			log.error( 'warm failed:', err );
			self.postMessage( { id, type: 'warmed', ok: false, error: err?.message ?? String( err ) } );

		}

		return;

	}

	if ( poisoned ) {

		const transfer = bytes?.buffer ? [ bytes.buffer ] : [];
		self.postMessage( { id, type: 'result', ok: false, fatal: true, bytes, error: 'convert worker runtime crashed earlier' }, transfer );
		return;

	}

	try {

		// Keep the IFC: a crash hands it back for a retry on a fresh worker.
		const result = await stream( { id, bytes, filename } );
		self.postMessage( { id, type: 'result', ok: true, ...result } );

	} catch ( err ) {

		const fatal = isFatalWasmError( err );
		log.error( `msg #${ id } failed${ fatal ? ' (fatal wasm error)' : '' }:`, err );
		if ( fatal ) {

			poisoned = true;
			const transfer = bytes?.buffer ? [ bytes.buffer ] : [];
			self.postMessage( { id, type: 'result', ok: false, fatal: true, bytes, error: err?.message ?? String( err ) }, transfer );
			return;

		}

		self.postMessage( { id, type: 'result', ok: false, error: err?.message ?? String( err ) } );

	}

}
