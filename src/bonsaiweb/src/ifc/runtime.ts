// This file was generated with the assistance of an AI coding tool.
//
// The ifcopenshell runtime: its wasm starts once for the page (or the
// worker) on the first call, and its plugins load as a file needs them.

import * as ifcopenshell from 'ifcopenshell';
import type { File, IfcOpenShell, PluginKind } from 'ifcopenshell';

/**
 * One kernel, the fast one: each element goes to the first kernel that
 * converts it. cgal-simple takes most faceted geometry, manifold and
 * OpenCASCADE the rest, and passthrough gives tessellated items as they are.
 */
export const KERNEL_PLUGINS = /* @__PURE__ */ Object.freeze( [ 'cgal-simple', 'manifold', 'opencascade', 'passthrough' ] );
export const KERNEL = `hybrid-${ /* @__PURE__ */ KERNEL_PLUGINS.join( '-' ) }`;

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
export async function warmIfc( schema = 'ifc4' ): Promise<IfcOpenShell> {

	const runtime = await ifcRuntime();
	const id = schema.toLowerCase();
	await ensurePlugin( runtime, 'schema', id );
	await ensurePlugin( runtime, 'mapping', id );
	for ( const plugin of KERNEL_PLUGINS ) await ensurePlugin( runtime, 'kernel', plugin );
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
 * Opens IFC bytes and loads what their schema needs. `lazy` is a live file:
 * one index pass, then each instance parses when it is first read. A file
 * to stream also gets the mapping and the kernels.
 */
export async function openIfc( bytes: Uint8Array, filename: string, { lazy = false }: { lazy?: boolean } = {} ): Promise<File> {

	const schema = readSchema( bytes );
	if ( lazy ) await loadSchema( schema );
	else await warmIfc( schema );
	return ifcopenshell.open( bytes, filename, lazy ? { lazy: true } : undefined );

}
