// This file was generated with the assistance of an AI coding tool.

// ifcopenshell is a dependency of Bonsai Web, imported like any other. Its
// wasm runtime starts once per thread, on the first call: bonsai.start()
// makes it. ifcopenshell finds its wasm files through @ifcopenshell/wasm.

import * as ifcopenshell from 'ifcopenshell';

let runtime = null;

export function initIfcOpenShell() {

	runtime ??= ifcopenshell.init();
	return runtime;

}
