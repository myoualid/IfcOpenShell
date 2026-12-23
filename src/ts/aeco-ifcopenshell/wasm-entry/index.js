// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { withWasm } from './gzip.js';
import { readWasm } from './gzip.node.js';

const WASM_ROOT = join( dirname( fileURLToPath( import.meta.url ) ), 'wasm' );
const REQUIRED_FILES = [ 'ifcopenshell_wasm.mjs', 'ifcopenshell_wasm.node.mjs', 'ifcopenshell_wasm.wasm.gz', 'ifcopenshell_api.mjs', 'ifcopenshell_plugins.json' ];

/** Absolute path to the packaged WASM asset directory. */
export function getWasmRoot() {

	return WASM_ROOT;

}

/** Return whether all required WASM artifacts are present in the package. */
export function wasmArtifactsPresent( root = WASM_ROOT ) {

	return REQUIRED_FILES.every( ( name ) => existsSync( join( root, name ) ) );

}

/** Read and parse `ifcopenshell_plugins.json` from the packaged assets. */
export function loadManifest( root = WASM_ROOT ) {

	return JSON.parse( readFileSync( join( root, 'ifcopenshell_plugins.json' ), 'utf8' ) );

}

/** Filesystem-backed plugin loader for Node. */
export function createNodePluginLoader() {

	return readWasm;

}

/** The assets for init(), read from the filesystem. */
export async function resolveWasmAssets( root = WASM_ROOT ) {

	if ( ! wasmArtifactsPresent( root ) ) throw new Error( `IfcOpenShell WASM artifacts are missing from ${ root }` );
	const wasmUrl = join( root, 'ifcopenshell_wasm.wasm.gz' );
	const apiModuleUrl = pathToFileURL( join( root, 'ifcopenshell_api.mjs' ) ).href;
	const [ wasmModule, apiModule ] = await Promise.all( [
		import( pathToFileURL( join( root, 'ifcopenshell_wasm.node.mjs' ) ).href ),
		import( apiModuleUrl ),
	] );
	return {
		initModule: withWasm( wasmModule.default, wasmUrl, readWasm ),
		wasmUrl,
		pluginBaseUrl: `${ pathToFileURL( root ).href }/`,
		manifest: loadManifest( root ),
		apiModuleUrl,
		createIfcOpenshellModule: apiModule.createIfcOpenshellModule,
		pluginLoader: createNodePluginLoader(),
	};

}

export { resolveUrls } from './urls.js';
