// This file was generated with the assistance of an AI coding tool.
//
// The ifcopenshell runtime: its wasm starts once for the page (or the
// worker) on the first call, and its plugins load as a file needs them.

import * as ifcopenshell from '@aeco-dev/ifcopenshell';
import type { File, IfcOpenShell, PluginKind } from '@aeco-dev/ifcopenshell';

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

/** Loads a schema and its geometry mapping, which ifcopenshell/util/placement uses. */
export async function loadSchema( schema: string ): Promise<void> {

	const runtime = await ifcRuntime();
	await ensurePlugin( runtime, 'schema', schema.toLowerCase() );
	await ensurePlugin( runtime, 'mapping', schema.toLowerCase() );

}

/** The schema that the FILE_SCHEMA of IFC bytes names, in lower case. */
export function readSchema( bytes: Uint8Array ): string {

	const head = new TextDecoder().decode( bytes.subarray( 0, 4096 ) );
	const match = head.match( /FILE_SCHEMA\s*\(\s*\(\s*'([^']+)'/i );
	if ( ! match ) throw new Error( 'IFC: no FILE_SCHEMA in the header' );
	return match[ 1 ]!.toLowerCase();

}

/**
 * Opens IFC bytes and loads their schema and its mapping. With `lazy`, the file
 * is read in one fast index pass, and each instance is parsed when it is first
 * read. streamShapes() loads the kernels.
 */
export async function openIfc( bytes: Uint8Array, filename: string, { lazy = false }: { lazy?: boolean } = {} ): Promise<File> {

	await loadSchema( readSchema( bytes ) );
	return ifcopenshell.open( bytes, filename, lazy ? { lazy: true } : undefined );

}
