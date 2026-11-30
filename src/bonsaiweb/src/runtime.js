// This file was generated with the assistance of an AI coding tool.

// One ifcopenshell runtime per thread. ifcopenshell finds its wasm files
// through @ifcopenshell/wasm, which its own build imports by URL.

let runtime = null;

export function initIfcOpenShell() {

	runtime ??= import( 'ifcopenshell' ).then( ( ifcopenshell ) => ifcopenshell.init() );
	return runtime;

}
