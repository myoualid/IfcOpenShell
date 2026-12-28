// This file was generated with the assistance of an AI coding tool.

import { nativeModule } from '../../init.js';

/** OpenCASCADE, which Python uses, or else the kernel that is loaded. With `passthrough` loaded too, triangles go through that and not through the kernel. */
export function loadedKernel(): string | undefined {

	const kernels = nativeModule().loadedPlugins().filter( ( id ) => id.startsWith( 'kernel:' ) ).map( ( id ) => id.slice( 7 ) );
	const kernel = kernels.includes( 'opencascade' ) ? 'opencascade' : kernels.find( ( id ) => id !== 'passthrough' );
	return kernel && kernels.includes( 'passthrough' ) ? `hybrid-passthrough-${ kernel }` : kernel ?? kernels[ 0 ];

}
