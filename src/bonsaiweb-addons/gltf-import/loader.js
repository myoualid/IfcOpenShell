// This file was generated with the assistance of an AI coding tool.
//
// The glTF → .ifcview converter, held back from the first core release.
// Nothing loads it yet: an add-on that gives the core a file format will.
// ./wasm/ is the wasm build of ifcview-rs (crates/ifcview-wasm).
// Regenerate ./wasm/ with, from ifcview-rs:
//   wasm-pack build crates/ifcview-wasm --release --target web --no-pack --out-dir <this dir>/wasm

import init, { convertGltf, formatVersion, inspect } from './wasm/ifcview_wasm.js';

export { convertGltf, formatVersion, inspect };

let ready = null;

/** Instantiate the converter once. `wasm` is a URL, Response or bytes. */
export function loadConverter( wasm = new URL( './wasm/ifcview_wasm_bg.wasm', import.meta.url ) ) {

	ready ??= init( { module_or_path: wasm } );
	return ready;

}
