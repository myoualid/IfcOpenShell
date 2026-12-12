// This file was generated with the assistance of an AI coding tool.
//
// The convert worker: the web form of the desktop's GeometryStreamer thread.
// The page keeps its own ifcopenshell for live files; this one runs the
// geometry iterator and posts the shapes. The engine starts it
// (engine/geometry.ts) and sends it one job at a time. With `part`, it
// converts one part of the shapes of the file: other workers convert the
// other parts.
//
//   { type: 'stream', id, bytes, filename, part?, kernels? }
//        → { type: 'shapes', shapes }*  { type: 'progress', ratio }*
//        → { type: 'result', ok, georef, shapeCount, timings }
//        or { type: 'result', ok: false, fatal?, bytes?, error }
//
//   { type: 'clash', id, models: [ { id, bytes, filename } ], rule }
//        → { type: 'result', ok, hits, elements, ms }   (clash.ts)

import { detectClashes } from './clash.js';
import type { ClashRule } from '../clash/types.js';
import { openIfc } from './runtime.js';
import { streamShapes } from './stream.js';
import type { Part, Shape } from './stream.js';

export interface WorkerRequest {
	id: number;
	/** 'clash' finds the clashes of `rule` in `models` (clash.ts) */
	type: 'stream' | 'clash';
	bytes?: Uint8Array;
	filename?: string;
	part?: Part;
	/** the kernels of the engine option; the default is KERNEL_PLUGINS */
	kernels?: string[];
	models?: Array<{ id: string, bytes: Uint8Array, filename: string }>;
	rule?: ClashRule;
}

type Post = ( message: object, transfer?: Transferable[] ) => void;

// shapes go out in batches: one message per shape costs more than the shape
const BATCH_MS = 30;
const BATCH_BYTES = 8 * 1024 * 1024;

/**
 * A trap inside the wasm (out-of-bounds access, unreachable) leaves its
 * heap in an unknown state, so every later call is suspect too.
 */
export function isFatalWasmError( error: unknown ): boolean {

	for ( let e: unknown = error; e; e = ( e as { cause?: unknown } ).cause ) {

		if ( typeof WebAssembly !== 'undefined' && e instanceof WebAssembly.RuntimeError ) return true;

	}

	return /memory access out of bounds|unreachable|table index is out of bounds/i.test( ( error as Error | null )?.message ?? '' );

}

function batcher( id: number, post: Post ) {

	let shapes: Shape[] = [];
	let transfer: ArrayBuffer[] = [];
	let bytes = 0;
	let last = performance.now();
	const flush = (): void => {

		if ( ! shapes.length ) return;
		post( { id, type: 'shapes', shapes }, transfer );
		shapes = [];
		transfer = [];
		bytes = 0;
		last = performance.now();

	};

	const add = ( shape: Shape ): void => {

		shapes.push( shape );
		for ( const array of [ shape.verts, shape.faces, shape.materialIds, shape.materials, shape.placement ] ) {

			if ( ! array.byteLength ) continue;
			transfer.push( array.buffer as ArrayBuffer );
			bytes += array.byteLength;

		}

		if ( bytes >= BATCH_BYTES || performance.now() - last >= BATCH_MS ) flush();

	};

	return { add, flush };

}

async function stream( id: number, bytes: Uint8Array, filename: string, part: Part | undefined, kernels: string[] | undefined, post: Post ) {

	const started = performance.now();
	const file = await openIfc( bytes, filename );
	const openMs = performance.now() - started;
	try {

		const batch = batcher( id, post );
		const result = await streamShapes( file, {
			part,
			kernels,
			onShape: batch.add,
			onProgress: ( ratio ) => post( { id, type: 'progress', ratio } ),
		} );
		batch.flush();
		return { georef: result.georef, shapeCount: result.shapeCount, timings: { openMs, streamMs: performance.now() - started - openMs } };

	} finally {

		file.dispose();

	}

}

// Opens the models of a clash run, finds the clashes, closes the models.
async function clash( models: NonNullable<WorkerRequest[ 'models' ]>, rule: ClashRule ) {

	const open = [];
	try {

		for ( const model of models ) open.push( { id: model.id, file: await openIfc( model.bytes, model.filename, { lazy: true } ) } );
		return await detectClashes( open, rule );

	} finally {

		for ( const { file } of open ) file.dispose();

	}

}

/**
 * The handler of one worker: a crash poisons it, and it refuses every later
 * job with the bytes back, for a retry on a new worker.
 */
export function createHandler( post: Post ): ( request: WorkerRequest ) => Promise<void> {

	let poisoned = false;
	const refuse = ( id: number, bytes: Uint8Array | undefined, error: string ): void => {

		post( { id, type: 'result', ok: false, fatal: true, bytes, error }, bytes ? [ bytes.buffer as ArrayBuffer ] : [] );

	};

	return async ( { id, type, bytes, filename = 'model.ifc', part, kernels, models, rule } ) => {

		if ( type === 'clash' ) {

			if ( poisoned ) return refuse( id, undefined, 'convert worker runtime crashed earlier' );
			try {

				post( { id, type: 'result', ok: true, ...( await clash( models ?? [], rule! ) ) } );

			} catch ( error ) {

				poisoned = isFatalWasmError( error );
				post( { id, type: 'result', ok: false, fatal: poisoned, error: ( error as Error )?.message ?? String( error ) } );

			}

			return;

		}

		if ( poisoned || ! bytes ) {

			refuse( id, bytes, poisoned ? 'convert worker runtime crashed earlier' : 'no bytes to stream' );
			return;

		}

		try {

			post( { id, type: 'result', ok: true, ...( await stream( id, bytes, filename, part, kernels, post ) ) } );

		} catch ( error ) {

			const message = ( error as Error )?.message ?? String( error );
			if ( isFatalWasmError( error ) ) {

				poisoned = true;
				refuse( id, bytes, message );
				return;

			}

			post( { id, type: 'result', ok: false, error: message } );

		}

	};

}
