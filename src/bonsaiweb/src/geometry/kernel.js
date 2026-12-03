// This file was generated with the assistance of an AI coding tool.
//
// How the geometry iterator runs: the kernel and the thread count.
//
// One kernel, the fast one: each element goes to the first kernel that
// converts it. cgal-simple takes most faceted geometry, manifold and
// OpenCASCADE take the rest, and passthrough gives the tessellated items as
// they are. It needs an ifcopenshell wasm build with myoualid/IfcOpenShell#36,
// where the CGAL kernel plugins load and run.

export const KERNEL = 'hybrid-cgal-simple-manifold-opencascade-passthrough';

// The kernel plugins the worker loads for it.
export const KERNEL_PLUGINS = Object.freeze( [ 'cgal-simple', 'manifold', 'opencascade', 'passthrough' ] );

// Native iterator threads. The desktop streamer uses every core. In the
// browser they need a pthreads build of the wasm, which in turn needs
// cross-origin isolation (SharedArrayBuffer). The current build has no
// pthreads, and `numThreads > 1` throws there, so the count is 1 unless the
// runtime reports thread support. Explicit requests are clamped the same way.
export function resolveNumThreads( requested, env = globalThis, threadsSupported = false ) {

	if ( ! threadsSupported || ! env.crossOriginIsolated ) return 1;
	const cores = Math.max( 1, Math.min( env.navigator?.hardwareConcurrency || 1, 8 ) );
	const count = Number( requested );
	if ( Number.isInteger( count ) && count > 0 ) return Math.min( count, cores );
	return cores;

}
