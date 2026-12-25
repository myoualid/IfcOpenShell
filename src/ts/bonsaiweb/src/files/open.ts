// This file was generated with the assistance of an AI coding tool.

import { init, open as openFile, registerResource, type File, type IfcOpenShell, type PluginKind } from 'ifcopenshell/core';
import ifc2x3Sets from 'ifcopenshell/util/schema/Pset_IFC2X3.ifc?url';
import ifc4x3Sets from 'ifcopenshell/util/schema/Pset_IFC4X3.ifc?url';
import ifc4Sets from 'ifcopenshell/util/schema/Pset_IFC4_ADD2.ifc?url';
import * as core from 'ifcopenshell/wasm/core';
import manifold from 'ifcopenshell/wasm/kernel/manifold';
import opencascade from 'ifcopenshell/wasm/kernel/opencascade';
import ifc2x3Mapping from 'ifcopenshell/wasm/mapping/ifc2x3';
import ifc4Mapping from 'ifcopenshell/wasm/mapping/ifc4';
import ifc4x3Mapping from 'ifcopenshell/wasm/mapping/ifc4x3_add2';
import ifc2x3 from 'ifcopenshell/wasm/schema/ifc2x3';
import ifc4 from 'ifcopenshell/wasm/schema/ifc4';
import ifc4x3 from 'ifcopenshell/wasm/schema/ifc4x3_add2';
import trianglebvh from 'ifcopenshell/wasm/tree/opencascade.trianglebvh';

// The wasm files that BonsaiWeb can load. Each one downloads when something needs it.
const manifest = {
	schema: { ifc2x3, ifc4, ifc4x3_add2: ifc4x3 },
	mapping: { ifc2x3: ifc2x3Mapping, ifc4: ifc4Mapping, ifc4x3_add2: ifc4x3Mapping },
	kernel: { manifold, opencascade },
	tree: { 'opencascade.trianglebvh': trianglebvh },
};
let started: Promise<IfcOpenShell> | null = null;

/** Loads parts of IfcOpenShell, if they are not there yet. */
export async function load( ...plugins: ReadonlyArray<readonly [ PluginKind, string ]> ): Promise<void> {

	const runtime = await ( started ??= init( { wasmAssets: { ...core, manifest } } ) );
	for ( const [ kind, id ] of plugins ) if ( ! runtime.loadedPlugins().includes( `${ kind }:${ id }` ) ) await runtime.loadPlugin( kind, id );

}

// The property sets of buildingSMART, which say what a property holds. They are IFC files, and `its` is their own schema.
const templates: Record<string, { name: string, url: string, its: string }> = {
	ifc2x3: { name: 'Pset_IFC2X3.ifc', url: ifc2x3Sets, its: 'ifc4x3_add2' },
	ifc4: { name: 'Pset_IFC4_ADD2.ifc', url: ifc4Sets, its: 'ifc4' },
	ifc4x3_add2: { name: 'Pset_IFC4X3.ifc', url: ifc4x3Sets, its: 'ifc4x3_add2' },
};
const ready = new Set<string>();

/** Loads what a file of a schema needs before it opens or is made. */
export async function loadSchema( schema: string ): Promise<void> {

	const { name, url, its } = templates[ schema ];
	await load( [ 'schema', schema ], [ 'schema', its ], [ 'mapping', schema ], [ 'kernel', 'manifold' ] );
	if ( ready.has( schema ) || ! ( 'document' in globalThis ) ) return; // Node reads them from the disk
	registerResource( name, new Uint8Array( await ( await fetch( url ) ).arrayBuffer() ) );
	ready.add( schema );

}

/** The schema of the bytes of an IFC file, as the plugins name it. */
export function schemaOf( bytes: Uint8Array ): string {

	const name = new TextDecoder().decode( bytes.subarray( 0, 4096 ) ).match( /FILE_SCHEMA\s*\(\s*\(\s*'(\w+)'/i )?.[ 1 ].toLowerCase();
	if ( ! name ) throw new Error( 'This is not an IFC file' );
	const schema = name.startsWith( 'ifc4x3' ) ? 'ifc4x3_add2' : name;
	if ( ! ( schema in manifest.schema ) ) throw new Error( `BonsaiWeb cannot open ${ name.toUpperCase() }. It opens ${ Object.keys( manifest.schema ).join( ', ' ).toUpperCase() }` );
	return schema;

}

/** Opens the bytes of an IFC file, with the parts of IfcOpenShell that its schema needs. */
export async function open( bytes: Uint8Array, name = 'model.ifc' ): Promise<File> {

	await loadSchema( schemaOf( bytes ) );
	return openFile( bytes, name );

}
