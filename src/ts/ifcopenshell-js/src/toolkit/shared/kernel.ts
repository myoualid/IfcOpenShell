// This file was generated with the assistance of an AI coding tool.

import { nativeModule } from '../../init.js';

/** OpenCASCADE, which Python uses, or else the kernel that is loaded. */
export function loadedKernel(): string | undefined {

	const kernels = nativeModule().loadedPlugins().filter( ( id ) => id.startsWith( 'kernel:' ) ).map( ( id ) => id.slice( 7 ) );
	return kernels.includes( 'opencascade' ) ? 'opencascade' : kernels[ 0 ];

}
