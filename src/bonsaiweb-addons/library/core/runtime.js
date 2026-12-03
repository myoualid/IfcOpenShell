// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later
//
// Opening, creating and writing IFC files for the library core. Isomorphic:
// the same calls run in node (CLI, tests) and in the browser (Bonsai Web, a
// custom headless page). The ifcopenshell runtime is shared with whatever
// else imported it.

import * as ifcopenshell from 'ifcopenshell';
import * as ProjectAPI from 'ifcopenshell/api/project';
import * as RootAPI from 'ifcopenshell/api/root';
import * as UnitAPI from 'ifcopenshell/api/unit';
import * as ContextAPI from 'ifcopenshell/api/context';
import * as PsetUtil from 'ifcopenshell/util/pset';

let runtime = null;
const SCHEMAS = { IFC2X3: 'ifc2x3', IFC4: 'ifc4', IFC4X3: 'ifc4x3', IFC4X3_ADD2: 'ifc4x3' };

export async function init() {

	runtime ??= await ifcopenshell.init();
	return runtime;

}

async function ensureSchema( schema ) {

	const rt = await init();
	const plugin = SCHEMAS[ schema ] ?? 'ifc4';
	const loaded = rt.loadedPlugins?.() ?? [];
	if ( ! loaded.includes( `schema:${ plugin }` ) ) {

		try {

			await rt.loadPlugin( 'schema', plugin );

		} catch ( error ) {

			// Already loaded by another caller between the check and the load.
			if ( ! /already/i.test( error.message ) ) throw error;

		}

	}

	return plugin;

}

// ifcopenshell.util.pset reads its standard pset templates (Pset_IFC4_ADD2.ifc…)
// from disk. A browser has no disk: fetch the file it asks for, once per
// schema, and register it as a resource. Node reads it as it is.
const templates = {};

export async function ensurePsetTemplates( schema = 'IFC4' ) {

	if ( globalThis.process?.getBuiltinModule ) return;
	templates[ schema ] ??= ( async () => {

		try {

			PsetUtil.getTemplate( schema );

		} catch ( error ) {

			const url = /read (\S+?);/.exec( error.message )?.[ 1 ];
			if ( ! url ) return;
			const response = await fetch( url );
			if ( response.ok ) ifcopenshell.registerResource( url, new Uint8Array( await response.arrayBuffer() ) );

		}

	} )();
	await templates[ schema ];

}

/** FILE_SCHEMA of a STEP file, from its first 4 KB. */
export function detectSchema( data ) {

	const head = typeof data === 'string' ? data.slice( 0, 4096 ) : new TextDecoder().decode( data.subarray( 0, 4096 ) );
	const match = head.match( /FILE_SCHEMA\s*\(\s*\(\s*'([^']+)'/i );
	const name = match ? match[ 1 ].toUpperCase() : 'IFC4';
	if ( name.startsWith( 'IFC4X3' ) ) return 'IFC4X3';
	if ( name.startsWith( 'IFC2X3' ) ) return 'IFC2X3';
	return 'IFC4';

}

/** Open STEP text or bytes as a live ifcopenshell file. */
export async function openIfc( data, name = 'library.ifc' ) {

	const schema = detectSchema( data );
	await ensureSchema( schema );
	await ensurePsetTemplates( schema );
	const bytes = typeof data === 'string' ? new TextEncoder().encode( data ) : data;
	const file = ifcopenshell.open( bytes, name );
	file.librarySchema = schema;
	return file;

}

/**
 * A new, empty library file: a project with SI units (lengths in metres
 * unless `units` says MILLIMETERS…), the Model context and
 * its Body, Axis and Box sub-contexts, the Plan context, and one
 * IfcProjectLibrary declared by the project.
 */
export async function createLibraryFile( { schema = 'IFC4', name = 'Library', libraryName = 'Library', units = 'METERS' } = {} ) {

	await ensureSchema( schema );
	await ensurePsetTemplates( schema );
	const file = ProjectAPI.createFile( { version: schema } );
	file.librarySchema = schema;
	const project = RootAPI.createEntity( file, { ifcClass: 'IfcProject', name } );
	UnitAPI.assignUnit( file, { length: { is_metric: true, raw: units } } );
	const model = ContextAPI.addContext( file, { contextType: 'Model' } );
	ContextAPI.addContext( file, { contextType: 'Model', contextIdentifier: 'Body', targetView: 'MODEL_VIEW', parent: model } );
	ContextAPI.addContext( file, { contextType: 'Model', contextIdentifier: 'Axis', targetView: 'GRAPH_VIEW', parent: model } );
	ContextAPI.addContext( file, { contextType: 'Model', contextIdentifier: 'Box', targetView: 'MODEL_VIEW', parent: model } );
	const plan = ContextAPI.addContext( file, { contextType: 'Plan' } );
	ContextAPI.addContext( file, { contextType: 'Plan', contextIdentifier: 'Annotation', targetView: 'PLAN_VIEW', parent: plan } );
	if ( schema !== 'IFC2X3' ) {

		const library = RootAPI.createEntity( file, { ifcClass: 'IfcProjectLibrary', name: libraryName } );
		ProjectAPI.assignDeclaration( file, [ library ], project );

	}

	return file;

}

/** The schema of an open file: IFC2X3, IFC4 or IFC4X3. */
export function schemaOf( file ) {

	if ( file.librarySchema ) return file.librarySchema;
	const schema = file.librarySchema = detectSchema( file.toString().slice( 0, 4096 ) );
	return schema;

}

export function serialise( file ) {

	return file.toString();

}
