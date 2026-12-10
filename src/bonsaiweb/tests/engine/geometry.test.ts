// This file was generated with the assistance of an AI coding tool.
//
// The convert workers: one spawned on first use, reused, dropped when its
// wasm traps, ended with the engine; more for a large file, ended with its
// stream. A fake worker stands in for the real one.

import { readFile } from 'node:fs/promises';
import { describe, expect, it, vi } from 'vitest';
import { createEngine, destroyEngine } from '../../src/engine/index.js';
import { streamGeometry } from '../../src/engine/geometry.js';
import type { WorkerLike } from '../../src/engine/types.js';
import { inlineWorker } from '../helpers/inline-worker.js';

interface Posted { id: number, type: string, filename?: string, bytes?: Uint8Array, part?: { index: number, count: number }, kernels?: string[] }

const WINDOW_WALL = new URL( '../../apps/files/ifc/window_wall.ifc', import.meta.url );
// over the size from which a file is split
const LARGE = 24 * 1024 * 1024;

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

	it( 'gives the kernels option of the engine to the worker with each job', async () => {

		const { made, createWorker } = fakeWorkers();
		const engine = await createEngine( null, { createWorker, kernels: [ 'opencascade' ] } );
		void streamGeometry( engine, new Uint8Array( [ 1 ] ), 'a.ifc' );
		await vi.waitFor( () => expect( made[ 0 ]?.posted ).toHaveLength( 1 ) );
		expect( made[ 0 ]!.posted[ 0 ] ).toMatchObject( { type: 'stream', kernels: [ 'opencascade' ] } );
		destroyEngine( engine );

	} );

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

	it( 'splits a large file over the workers, and merges what they give', async () => {

		const { made, createWorker } = fakeWorkers();
		const engine = await createEngine( null, { createWorker, workerCount: 3 } );
		const onShapes = vi.fn();
		const onProgress = vi.fn();
		const job = streamGeometry( engine, new Uint8Array( LARGE ), 'big.ifc', { onShapes, onProgress } );
		await vi.waitFor( () => expect( made.map( ( worker ) => worker.posted.length ) ).toEqual( [ 1, 1, 1 ] ) );
		const sent = made.map( ( worker ) => worker.posted[ 0 ]! );
		expect( sent.map( ( message ) => message.part ) ).toEqual( [ { index: 0, count: 3 }, { index: 1, count: 3 }, { index: 2, count: 3 } ] );
		// each worker has the whole file, in bytes of its own
		expect( sent.map( ( message ) => message.bytes!.byteLength ) ).toEqual( [ LARGE, LARGE, LARGE ] );
		expect( new Set( sent.map( ( message ) => message.bytes!.buffer ) ).size ).toBe( 3 );

		made[ 1 ]!.reply( { id: sent[ 1 ]!.id, type: 'shapes', shapes: [ { id: 7 } ] } );
		made[ 0 ]!.reply( { id: sent[ 0 ]!.id, type: 'progress', ratio: 0.6 } );
		expect( onShapes ).toHaveBeenCalledWith( [ { id: 7 } ] );
		// the progress of the file is the mean of its parts
		expect( onProgress.mock.lastCall![ 0 ] ).toBeCloseTo( 0.2 );
		made.forEach( ( worker, index ) => worker.reply( { id: sent[ index ]!.id, type: 'result', ok: true, georef: 'georef', shapeCount: index + 1, timings: { openMs: 10 * ( index + 1 ), streamMs: 30 - 10 * index } } ) );
		expect( await job ).toEqual( { georef: 'georef', shapeCount: 6, timings: { openMs: 30, streamMs: 30 } } );
		// the workers that the stream started end with it
		expect( made.map( ( worker ) => worker.terminated ) ).toEqual( [ false, true, true ] );

		// a small file goes whole to the worker that stays
		const next = streamGeometry( engine, new Uint8Array( [ 1 ] ), 'small.ifc' );
		await vi.waitFor( () => expect( made[ 0 ]!.posted ).toHaveLength( 2 ) );
		expect( made[ 0 ]!.posted[ 1 ]!.part ).toBeUndefined();
		expect( made ).toHaveLength( 3 );
		destroyEngine( engine );
		await expect( next ).rejects.toThrow( /destroyed/ );

	} );

	it( 'ends every worker of a split stream when one part fails', async () => {

		const { made, createWorker } = fakeWorkers();
		const engine = await createEngine( null, { createWorker, workerCount: 3 } );
		const onShapes = vi.fn();
		const job = streamGeometry( engine, new Uint8Array( LARGE ), 'big.ifc', { onShapes } );
		await vi.waitFor( () => expect( made.map( ( worker ) => worker.posted.length ) ).toEqual( [ 1, 1, 1 ] ) );
		made[ 2 ]!.reply( { id: made[ 2 ]!.posted[ 0 ]!.id, type: 'result', ok: false, error: 'bad element' } );
		await expect( job ).rejects.toThrow( 'bad element' );
		expect( made.map( ( worker ) => worker.terminated ) ).toEqual( [ true, true, true ] );
		// what a part still sends does not reach the viewer
		made[ 0 ]!.reply( { id: made[ 0 ]!.posted[ 0 ]!.id, type: 'shapes', shapes: [ { id: 7 } ] } );
		expect( onShapes ).not.toHaveBeenCalled();

		// the next job starts a new worker
		const next = streamGeometry( engine, new Uint8Array( [ 1 ] ), 'small.ifc' );
		await vi.waitFor( () => expect( made ).toHaveLength( 4 ) );
		destroyEngine( engine );
		await expect( next ).rejects.toThrow( /destroyed/ );

	} );

	it( 'converts one file at a time, so only one file is open in every worker', async () => {

		const { made, createWorker } = fakeWorkers();
		const engine = await createEngine( null, { createWorker, workerCount: 2 } );
		const first = streamGeometry( engine, new Uint8Array( LARGE ), 'a.ifc' );
		const second = streamGeometry( engine, new Uint8Array( LARGE ), 'b.ifc' );
		await vi.waitFor( () => expect( made.map( ( worker ) => worker.posted.length ) ).toEqual( [ 1, 1 ] ) );
		// the second file waits: no worker has it
		await new Promise( ( resolve ) => setTimeout( resolve, 20 ) );
		expect( made.flatMap( ( worker ) => worker.posted.map( ( message ) => message.filename ) ) ).toEqual( [ 'a.ifc', 'a.ifc' ] );

		// it starts when the first one ends, also when that one fails
		made[ 0 ]!.reply( { id: made[ 0 ]!.posted[ 0 ]!.id, type: 'result', ok: false, error: 'bad file' } );
		await expect( first ).rejects.toThrow( 'bad file' );
		await vi.waitFor( () => expect( made.flatMap( ( worker ) => worker.posted.map( ( message ) => message.filename ) ) ).toEqual( [ 'a.ifc', 'a.ifc', 'b.ifc', 'b.ifc' ] ) );
		destroyEngine( engine );
		await expect( second ).rejects.toThrow( /destroyed/ );
		expect( made.map( ( worker ) => worker.terminated ) ).toEqual( [ true, true, true, true ] );

	} );

	it( 'streams the same shapes from three workers as from one', async () => {

		// window_wall, with blanks after it up to the size that is split
		const bytes = new Uint8Array( LARGE ).fill( 0x20 );
		bytes.set( await readFile( WINDOW_WALL ) );
		const streamed = async ( workerCount: number ) => {

			let started = 0;
			const engine = await createEngine( null, { createWorker: () => ( started ++, inlineWorker() ), workerCount } );
			const ids: number[] = [];
			const progress: number[] = [];
			const result = await streamGeometry( engine, bytes.slice(), 'window_wall.ifc', { onShapes: ( shapes ) => ids.push( ...shapes.map( ( shape ) => shape.id ) ), onProgress: ( ratio ) => progress.push( ratio ) } );
			destroyEngine( engine );
			expect( started ).toBe( workerCount );
			expect( progress.at( - 1 ) ).toBe( 1 );
			return { ids: ids.sort( ( a, b ) => a - b ), shapeCount: result.shapeCount };

		};

		const one = await streamed( 1 );
		expect( one.ids.length ).toBeGreaterThan( 3 );
		expect( await streamed( 3 ) ).toEqual( one );

	} );

} );
