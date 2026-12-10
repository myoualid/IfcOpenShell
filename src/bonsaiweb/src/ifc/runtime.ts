// This file was generated with the assistance of an AI coding tool.
//
// The ifcopenshell runtime: its wasm starts once for the page (or the
// worker) on the first call, and its plugins load as a file needs them.

import * as ifcopenshell from 'ifcopenshell';
import type { File, IfcOpenShell, PluginKind } from 'ifcopenshell';

/**
 * The kernels of a geometry stream, in order: each element goes to the first
 * kernel that converts it. manifold takes most geometry, and OpenCASCADE the
 * rest. It is the default of the engine option `kernels`, and the list of
 * kernels that the build copies to dist/assets/wasm/.
 */
export const KERNEL_PLUGINS = /* @__PURE__ */ Object.freeze( [ 'manifold', 'opencascade' ] );

/** The geometry library of the iterator: one kernel, or the hybrid of several. */
export const geometryLibrary = ( kernels: readonly string[] ): string => kernels.length === 1 ? kernels[ 0 ]! : `hybrid-${ kernels.join( '-' ) }`;

/** ifcopenshell.init() starts the wasm once and gives the same runtime after. */
export const ifcRuntime = (): Promise<IfcOpenShell> => ifcopenshell.init();

export async function ensurePlugin( runtime: IfcOpenShell, kind: PluginKind, id: string ): Promise<void> {

	if ( ! runtime.loadedPlugins().includes( `${ kind }:${ id }` ) ) await runtime.loadPlugin( kind, id );

}

export async function loadSchema( schema: string ): Promise<void> {

	await ensurePlugin( await ifcRuntime(), 'schema', schema.toLowerCase() );

}

/**
 * The schema, the mapping and the kernels a geometry stream needs, so the
 * first model does not pay for them. Never on several workers at once:
 * parallel plugin loads contend.
 */
export async function warmIfc( schema = 'ifc4', kernels: readonly string[] = KERNEL_PLUGINS ): Promise<IfcOpenShell> {

	const runtime = await ifcRuntime();
	const id = schema.toLowerCase();
	await ensurePlugin( runtime, 'schema', id );
	await ensurePlugin( runtime, 'mapping', id );
	for ( const plugin of kernels ) await ensurePlugin( runtime, 'kernel', plugin );
	return runtime;

}

/** The schema that the FILE_SCHEMA of IFC bytes names, in lower case. */
export function readSchema( bytes: Uint8Array ): string {

	const head = new TextDecoder().decode( bytes.subarray( 0, 4096 ) );
	const match = head.match( /FILE_SCHEMA\s*\(\s*\(\s*'([^']+)'/i );
	if ( ! match ) throw new Error( 'IFC: no FILE_SCHEMA in the header' );
	return match[ 1 ]!.toLowerCase();

}

/**
 * Opens IFC bytes and loads their schema. `lazy` is a live file: one index
 * pass, then each instance parses when it is first read. streamShapes loads
 * the mapping and the kernels.
 */
export async function openIfc( bytes: Uint8Array, filename: string, { lazy = false }: { lazy?: boolean } = {} ): Promise<File> {

	await loadSchema( readSchema( bytes ) );
	return ifcopenshell.open( bytes, filename, lazy ? { lazy: true } : undefined );

}
