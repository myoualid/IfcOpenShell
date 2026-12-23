// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later

import { createIfcOpenshellModule, initModule, manifest, pluginBaseUrl, wasmUrl } from './asset-manifest.js';
import { fetchWasm } from './gzip.js';

function nodeOnly( name ) {

	throw new Error( `${ name } is only available in Node. Browser apps should serve the wasm/ directory and call resolveUrls(baseUrl).` );

}

export function getWasmRoot() {

	nodeOnly( 'getWasmRoot()' );

}

export function wasmArtifactsPresent() {

	return false;

}

export function loadManifest() {

	nodeOnly( 'loadManifest()' );

}

export function createNodePluginLoader() {

	nodeOnly( 'createNodePluginLoader()' );

}

export async function resolveWasmAssets() {

	return { initModule, wasmUrl, pluginBaseUrl, manifest, createIfcOpenshellModule, pluginLoader: fetchWasm };

}

export { resolveUrls } from './urls.js';
