// This file was generated with the assistance of an AI coding tool.
//
// The convert worker: spawned on first use, reused, dropped when its wasm
// traps, ended with the engine. A fake worker stands in for the real one.

import { describe, expect, it, vi } from 'vitest';
import { createEngine, destroyEngine } from '../../src/engine/index.js';
import { streamGeometry } from '../../src/engine/geometry.js';
import type { WorkerLike } from '../../src/engine/types.js';

interface Posted { id: number, type: string, filename?: string }

function fakeWorkers() {

	const made: Array<WorkerLike & { posted: Posted[], terminated: boolean, reply( data: object ): void }> = [];
	const createWorker = (): WorkerLike => {

		const worker = {
			posted: [] as Posted[],
			terminated: false,
			onmessage: null as ( ( event: { data: unknown } ) => void ) | null,
			onerror: null as ( ( event: unknown ) => void ) | null,
			postMessage( message: Posted ) {

				worker.posted.push( message );

			},
			terminate() {

				worker.terminated = true;

			},
			reply( data: object ) {

				worker.onmessage?.( { data } );

			},
		};
		made.push( worker );
		return worker;

	};

	return { made, createWorker };

}

describe( 'streamGeometry', () => {

	it( 'passes the shapes and the progress, and resolves with the result', async () => {

		const { made, createWorker } = fakeWorkers();
		const engine = await createEngine( null, { createWorker } );
		const onShapes = vi.fn();
		const onProgress = vi.fn();
		const job = streamGeometry( engine, new Uint8Array( [ 1 ] ), 'a.ifc', { onShapes, onProgress } );
		await vi.waitFor( () => expect( made[ 0 ]?.posted ).toHaveLength( 1 ) );
		const worker = made[ 0 ]!;
		const { id } = worker.posted[ 0 ]!;
		expect( worker.posted[ 0 ] ).toMatchObject( { type: 'stream', filename: 'a.ifc' } );
		worker.reply( { id, type: 'shapes', shapes: [ { id: 7 } ] } );
		worker.reply( { id, type: 'progress', ratio: 0.5 } );
		worker.reply( { id, type: 'result', ok: true, georef: null, shapeCount: 1, timings: { openMs: 1, streamMs: 2 } } );
		expect( await job ).toEqual( { georef: null, shapeCount: 1, timings: { openMs: 1, streamMs: 2 } } );
		expect( onShapes ).toHaveBeenCalledWith( [ { id: 7 } ] );
		expect( onProgress ).toHaveBeenCalledWith( 0.5 );

		// the next job reuses the worker
		const next = streamGeometry( engine, new Uint8Array( [ 2 ] ), 'b.ifc' );
		await vi.waitFor( () => expect( worker.posted ).toHaveLength( 2 ) );
		worker.reply( { id: worker.posted[ 1 ]!.id, type: 'result', ok: false, error: 'bad file' } );
		await expect( next ).rejects.toThrow( 'bad file' );
		expect( made ).toHaveLength( 1 );
		destroyEngine( engine );

	} );

	it( 'drops a worker whose wasm trapped, and spawns a new one for the next job', async () => {

		const { made, createWorker } = fakeWorkers();
		const engine = await createEngine( null, { createWorker } );
		const job = streamGeometry( engine, new Uint8Array( [ 1 ] ), 'a.ifc' );
		await vi.waitFor( () => expect( made[ 0 ]?.posted ).toHaveLength( 1 ) );
		made[ 0 ]!.reply( { id: made[ 0 ]!.posted[ 0 ]!.id, type: 'result', ok: false, fatal: true, error: 'unreachable' } );
		await expect( job ).rejects.toMatchObject( { fatal: true } );
		expect( made[ 0 ]!.terminated ).toBe( true );
		const next = streamGeometry( engine, new Uint8Array( [ 1 ] ), 'a.ifc' );
		await vi.waitFor( () => expect( made ).toHaveLength( 2 ) );
		destroyEngine( engine );
		await expect( next ).rejects.toThrow( /destroyed/ );
		expect( made[ 1 ]!.terminated ).toBe( true );

	} );

} );
