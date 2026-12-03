// This file was generated with the assistance of an AI coding tool.
//
// glTF 2.0 / GLB → one .ifcview:
// { sidecarBytes, meshCount, productCount }.

import { convertGltf, loadConverter } from './loader.js';

export async function convertGltfBytes( bytes, filename = 'model.glb', options = {} ) {

	const started = performance.now();
	options.onProgress?.( { phase: 'parsing', message: `Reading ${ filename }…`, ratio: 0.1 } );
	await loadConverter();
	const result = convertGltf( bytes, null, null, options.modelId ?? 1 );
	const meshCount = result.meshCount;
	const productCount = result.elementCount;
	const sidecarBytes = result.bytes;
	result.free();
	options.onProgress?.( {
		phase: 'complete',
		message: `Sidecar ready (${ meshCount.toLocaleString() } meshes)…`,
		ratio: 1,
		current: meshCount,
	} );
	return {
		sidecarBytes,
		meshCount,
		productCount,
		timings: { totalMs: performance.now() - started },
	};

}
