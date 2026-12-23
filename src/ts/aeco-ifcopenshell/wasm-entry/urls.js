// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later

import { fetchWasm, withWasm } from './gzip.js';

/** The assets of a served copy of the wasm/ directory. */
export async function resolveUrls( baseUrl ) {

	const base = baseUrl.endsWith( '/' ) ? baseUrl : `${ baseUrl }/`;
	const response = await fetch( new URL( 'ifcopenshell_plugins.json', base ) );
	if ( ! response.ok ) throw new Error( `Failed to load WASM plugin manifest: ${ response.status }` );
	const manifest = await response.json();
	const wasmUrl = new URL( 'ifcopenshell_wasm.wasm.gz', base ).href;
	const apiModuleUrl = new URL( 'ifcopenshell_api.mjs', base ).href;
	const [ wasmModule, apiModule ] = await Promise.all( [
		import( /* @vite-ignore */ /* webpackIgnore: true */ new URL( 'ifcopenshell_wasm.mjs', base ).href ),
		import( /* @vite-ignore */ /* webpackIgnore: true */ apiModuleUrl ),
	] );
	return {
		initModule: withWasm( wasmModule.default, wasmUrl ),
		wasmUrl,
		pluginBaseUrl: base,
		manifest,
		apiModuleUrl,
		createIfcOpenshellModule: apiModule.createIfcOpenshellModule,
		pluginLoader: fetchWasm,
	};

}
