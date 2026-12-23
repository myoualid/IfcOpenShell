// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later

// Node variant of core.js: reads the core and plugin wasm from the filesystem.
import moduleFactory from './wasm/ifcopenshell_wasm.node.mjs';
import { withWasm } from './gzip.js';
import { readWasm } from './gzip.node.js';

export { createIfcOpenshellModule } from './wasm/ifcopenshell_api.mjs';
export { resolveUrls } from './urls.js';
export const wasmUrl = new URL( './wasm/ifcopenshell_wasm.wasm.gz', import.meta.url ).href;
export const initModule = withWasm( moduleFactory, wasmUrl, readWasm );
export const pluginBaseUrl = import.meta.url;
export const pluginLoader = readWasm;
