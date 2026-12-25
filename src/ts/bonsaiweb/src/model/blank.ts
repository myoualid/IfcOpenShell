// This file was generated with the assistance of an AI coding tool.

import type { File } from 'ifcopenshell/core';
import { assignObject } from 'ifcopenshell/api/aggregate';
import { addContext } from 'ifcopenshell/api/context';
import { editObjectPlacement } from 'ifcopenshell/api/geometry';
import { createFile } from 'ifcopenshell/api/project';
import { createEntity } from 'ifcopenshell/api/root';
import { assignUnit } from 'ifcopenshell/api/unit';

/** A new project with a site, a building and a storey, in millimetres, with shapes for 3D and for plan. */
export function blankProject( version = 'IFC4' ): File {

	const file = createFile( { version } );
	const project = createEntity( file, { ifcClass: 'IfcProject', name: 'My project' } );
	assignUnit( file );
	for ( const [ contextType, targetView ] of [ [ 'Model', 'MODEL_VIEW' ], [ 'Plan', 'PLAN_VIEW' ] ] ) {

		const parent = addContext( file, { contextType } );
		addContext( file, { contextType, contextIdentifier: 'Body', targetView, parent } );

	}

	let above = project;
	for ( const [ ifcClass, name ] of [ [ 'IfcSite', 'My site' ], [ 'IfcBuilding', 'My building' ], [ 'IfcBuildingStorey', 'Ground floor' ] ] ) {

		const space = createEntity( file, { ifcClass, name } );
		assignObject( file, [ space ], above );
		editObjectPlacement( file, space );
		above = space;

	}

	return file;

}
