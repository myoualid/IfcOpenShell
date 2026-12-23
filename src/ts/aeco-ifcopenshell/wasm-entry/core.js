// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later

// Explicit-asset entry for bundlers: the core runtime and no plugin URLs.
// Import plugin entries from ./plugins/<kind>/<id>.js.
import moduleFactory from './wasm/ifcopenshell_wasm.mjs';
import { createIfcOpenshellModule } from './wasm/ifcopenshell_api.mjs';
import { fetchWasm, withWasm } from './gzip.js';

export { createIfcOpenshellModule };
export { resolveUrls } from './urls.js';
export const wasmUrl = new URL( './wasm/ifcopenshell_wasm.wasm.gz', import.meta.url ).href;
export const initModule = withWasm( moduleFactory, wasmUrl );
export const pluginBaseUrl = import.meta.url;
export const pluginLoader = fetchWasm;
