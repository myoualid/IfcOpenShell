// This file was generated with the assistance of an AI coding tool.
//
// The held-back glTF converter: its .ifcview version is the viewer's, and a
// GLB converts end to end in Node.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { initSync } from '../gltf-import/wasm/ifcview_wasm.js';
import { formatVersion, inspect } from '../gltf-import/loader.js';
import { convertGltfBytes } from '../gltf-import/convert.js';
import { SIDECAR_FORMAT_VERSION } from '../../bonsaiweb/src/viewer/load.js';

initSync( { module: await readFile( fileURLToPath( new URL( '../gltf-import/wasm/ifcview_wasm_bg.wasm', import.meta.url ) ) ) } );

test( 'the converter writes the .ifcview version that the viewer reads', () => {
	assert.equal( formatVersion(), SIDECAR_FORMAT_VERSION );
} );

// Minimal GLB: one triangle mesh used by two nodes.
function sampleGlb() {
	const bin = new Uint8Array( 44 );
	new Float32Array( bin.buffer, 0, 9 ).set( [ 0, 0, 0, 1, 0, 0, 0, 1, 0 ] );
	new Uint16Array( bin.buffer, 36, 3 ).set( [ 0, 1, 2 ] );
	const json = JSON.stringify( {
		asset: { version: '2.0' },
		scene: 0,
		scenes: [ { nodes: [ 0, 1 ] } ],
		nodes: [ { name: 'IfcColumn/C1', mesh: 0 }, { name: 'Box', mesh: 0, translation: [ 3, 0, 0 ] } ],
		meshes: [ { primitives: [ { attributes: { POSITION: 0 }, indices: 1 } ] } ],
		accessors: [
			{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [ 0, 0, 0 ], max: [ 1, 1, 0 ] },
			{ bufferView: 1, componentType: 5123, count: 3, type: 'SCALAR' },
		],
		bufferViews: [ { buffer: 0, byteOffset: 0, byteLength: 36 }, { buffer: 0, byteOffset: 36, byteLength: 6 } ],
		buffers: [ { byteLength: 44 } ],
	} );
	const jsonBytes = new TextEncoder().encode( json.padEnd( Math.ceil( json.length / 4 ) * 4, ' ' ) );
	const total = 12 + 8 + jsonBytes.length + 8 + bin.length;
	const out = new Uint8Array( total );
	const view = new DataView( out.buffer );
	view.setUint32( 0, 0x46546c67, true );
	view.setUint32( 4, 2, true );
	view.setUint32( 8, total, true );
	view.setUint32( 12, jsonBytes.length, true );
	view.setUint32( 16, 0x4e4f534a, true );
	out.set( jsonBytes, 20 );
	const binAt = 20 + jsonBytes.length;
	view.setUint32( binAt, bin.length, true );
	view.setUint32( binAt + 4, 0x004e4942, true );
	out.set( bin, binAt + 8 );
	return out;
}

test( 'GLB is converted to one .ifcview', async () => {
	const result = await convertGltfBytes( sampleGlb(), 'export.glb' );
	assert.equal( result.meshCount, 1 );
	assert.equal( result.productCount, 2 );
	const summary = inspect( result.sidecarBytes );
	assert.equal( summary.instanceCount, 2 );
	assert.equal( summary.elementCount, 2 );
} );
