// This file was generated with the assistance of an AI coding tool.

import { assignObject } from 'ifcopenshell/api/aggregate';
import { addContext } from 'ifcopenshell/api/context';
import { editObjectPlacement } from 'ifcopenshell/api/geometry';
import { createFile } from 'ifcopenshell/api/project';
import { createEntity } from 'ifcopenshell/api/root';
import { assignUnit } from 'ifcopenshell/api/unit';
import type { EntityInstance, File } from 'ifcopenshell/core';
import { addFilling, addType, addWall } from 'ifcopenshell/toolkit/model';
import { createApp } from '../src/core/app.js';
import type { Host } from '../src/core/feature.js';
import { features } from '../src/features.js';
import { loadSchema } from '../src/files/open.js';

/** A project with a storey, and shapes for 3D only. */
export async function blankFile( version = 'IFC4' ): Promise<{ file: File, storey: string }> {

	await loadSchema( version.toLowerCase() );
	const file = createFile( { version } );
	const project = createEntity( file, { ifcClass: 'IfcProject', name: 'Project' } );
	assignUnit( file );
	const parent = addContext( file, { contextType: 'Model' } );
	addContext( file, { contextType: 'Model', contextIdentifier: 'Body', targetView: 'MODEL_VIEW', parent } );
	const storey = createEntity( file, { ifcClass: 'IfcBuildingStorey', name: 'Ground floor' } );
	assignObject( file, [ storey ], project );
	editObjectPlacement( file, storey );
	return { file, storey: storey.GlobalId };

}

/** BonsaiWeb with a blank file and no page. */
export async function startApp( { all = features, ...host }: { all?: typeof features } & Partial<Host> = {} ) {

	const { file, storey } = await blankFile();
	const app = createApp( file, all, { host } );
	return { file, storey, app, session: app.session, count: ( ifcClass: string ) => file.byType( ifcClass ).length };

}

/** The parts of a panel, found by their tag. */
export function show( app: ReturnType<typeof createApp>, id: string, all = features ) {

	const blocks = all.find( ( { panel } ) => panel?.id === id )!.panel!.show( app );
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const part = ( tag: string, nth = 0 ): any => blocks.filter( ( block ) => block.tag === tag )[ nth ];
	return {
		blocks,
		bar: part( 'ui-bar' ), table: part( 'ui-table' ), fields: part( 'ui-fields' ), moreFields: part( 'ui-fields', 1 ),
		rows: ( part( 'ui-table' )?.set.data.rows ?? [] ) as { id: string, cells: Record<string, unknown> }[],
	};

}

/** A wall of 200 mm, 3 m high. */
export const drawWall = ( file: File, storey: EntityInstance, start: readonly [ number, number ], end: readonly [ number, number ] ) => addWall( file, { type: file.byType( 'IfcWallType' )[ 0 ] ?? addType( file, { ifcClass: 'IfcWallType', name: 'Wall 200', layers: [ { material: 'Concrete', thickness: 0.2 } ] } ), start, end, storey } );
export const putDoor = ( file: File, wall: EntityInstance, offset = 1 ) => addFilling( file, { type: file.byType( 'IfcDoorType' )[ 0 ] ?? addType( file, { ifcClass: 'IfcDoorType', name: 'Door', opening: { width: 0.9, height: 2.1 } } ), wall, offset } );
