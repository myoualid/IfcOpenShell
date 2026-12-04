// This file was generated with the assistance of an AI coding tool.
//
// The convert worker run in the test's own thread: the real handler of
// ifc/worker.ts, so an .ifc streams real shapes in Node.
//
//   const engine = await createEngine( null, { viewerApi: viewer, createWorker: inlineWorker } );

import type { WorkerLike } from '../../src/engine/types.js';
import { createHandler } from '../../src/ifc/worker.js';
import type { WorkerRequest } from '../../src/ifc/worker.js';

export function inlineWorker(): WorkerLike {

	let chain = Promise.resolve();
	const worker: WorkerLike = {
		onmessage: null,
		onerror: null,
		postMessage( message ) {

			chain = chain.then( () => handle( message as WorkerRequest ) );

		},
		terminate() {},
	};
	const handle = createHandler( ( message ) => worker.onmessage?.( { data: message } ) );
	return worker;

}
