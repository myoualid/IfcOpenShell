// This file was generated with the assistance of an AI coding tool.

import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe as anyDescribe, it as anyIt } from 'vitest';
import { File, guid, init, open } from 'ifcopenshell';
import type { EntityInstance, PluginKind } from 'ifcopenshell';
import { addFilling, addType, addWall } from 'ifcopenshell/toolkit/model';
import { wasmAvailable } from '../_helper';

/** These tests need the staged wasm, as the others do. */
export const describe = anyDescribe.skipIf( ! wasmAvailable );
export const it = anyIt.skipIf( ! wasmAvailable );

export async function loadPlugins( ...plugins: Array<[ PluginKind, string ]> ): Promise<void> {

	const runtime = await init();
	for ( const [ kind, id ] of plugins ) if ( ! runtime.loadedPlugins().includes( `${ kind }:${ id }` ) ) await runtime.loadPlugin( kind, id );

}

export async function openIfc( bytes: Uint8Array | string, options?: { lazy: true } ): Promise<File> {

	const data = typeof bytes === 'string' ? new TextEncoder().encode( bytes ) : bytes;
	const schema = new TextDecoder().decode( data.subarray( 0, 4096 ) ).match( /FILE_SCHEMA\s*\(\s*\(\s*'([^']+)'/i )![ 1 ]!.toLowerCase();
	await loadPlugins( [ 'schema', schema ], [ 'mapping', schema ] );
	return open( data, 'model.ifc', options );

}

/** The bytes of a model in the folder files. The big ones are gzipped. */
export function modelBytes( name: string ): Uint8Array {

	const bytes = readFileSync( new URL( `./files/${ name }`, import.meta.url ) );
	return new Uint8Array( name.endsWith( '.gz' ) ? gunzipSync( bytes ) : bytes );

}

/** A project with a site, a building and a storey, in millimetres. */
export async function blankIfc( schema = 'IFC4' ): Promise<File> {

	await loadPlugins( [ 'schema', schema.toLowerCase() ], [ 'mapping', schema.toLowerCase() ] );
	const file = new File( schema );
	const named = ( ifcClass: string, name: string ) => file.create( ifcClass, { GlobalId: guid.new(), Name: name } );
	const unit = ( type: string, name: string, prefix: string | null = null ) => file.create( 'IfcSIUnit', { UnitType: type, Prefix: prefix, Name: name } );
	const project = named( 'IfcProject', 'Project' );
	project.set( 'RepresentationContexts', [ file.create( 'IfcGeometricRepresentationContext', {
		ContextType: 'Model',
		CoordinateSpaceDimension: 3,
		Precision: 1e-5,
		WorldCoordinateSystem: file.create( 'IfcAxis2Placement3D', { Location: file.create( 'IfcCartesianPoint', { Coordinates: [ 0, 0, 0 ] } ) } ),
	} ) ] );
	project.set( 'UnitsInContext', file.create( 'IfcUnitAssignment', { Units: [ unit( 'LENGTHUNIT', 'METRE', 'MILLI' ), unit( 'AREAUNIT', 'SQUARE_METRE' ), unit( 'VOLUMEUNIT', 'CUBIC_METRE' ) ] } ) );
	const spaces = [ project, named( 'IfcSite', 'Site' ), named( 'IfcBuilding', 'Building' ), named( 'IfcBuildingStorey', 'Ground Floor' ) ];
	spaces.slice( 1 ).forEach( ( space, i ) => file.create( 'IfcRelAggregates', { GlobalId: guid.new(), RelatingObject: spaces[ i ], RelatedObjects: [ space ] } ) );
	return file;

}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const typeOf = ( file: File, ifcClass: string, more: any ): EntityInstance => file.byType( ifcClass )[ 0 ] ?? addType( file, { ifcClass, name: ifcClass, ...more } );
/** A wall of 200 mm, 3 m high. */
export const drawWall = ( file: File, start: [ number, number ], end: [ number, number ] ): EntityInstance => addWall( file, { type: typeOf( file, 'IfcWallType', { layers: [ { material: 'Concrete', thickness: 0.2 } ] } ), start, end } );
export const putDoor = ( file: File, wall: EntityInstance, offset = 1 ): EntityInstance => addFilling( file, { type: typeOf( file, 'IfcDoorType', { opening: { width: 0.9, height: 2.1 } } ), wall, offset } );
