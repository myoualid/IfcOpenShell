// This file was generated with the assistance of an AI coding tool.

import type { EntityInstance, File } from '../../core.js';
import * as aggregateApi from '../../api/aggregate/index.js';
import * as rootApi from '../../api/root/index.js';
import * as spatialApi from '../../api/spatial/index.js';
import * as typeApi from '../../api/type/index.js';
import { getContainer, getFilledVoid } from '../../util/element.js';
import { type Placement, matrixOf, place } from '../placement/frames.js';
import { elevationOf, lowestStorey } from '../placement/storeys.js';
import { asEntities, asString } from '../shared/values.js';
import { type Shape, bodyOf, reshape } from './bodies.js';
import { giveMaterial } from './materials.js';
import { fillingsOf } from './openings.js';

/** An element of any IFC class, for addElement. */
export interface ElementSpec {
	/** an IFC class, such as IfcFurniture or IfcCovering */
	ifcClass: string;
	name?: string;
	/** its type: the element gets the body of the type */
	type?: EntityInstance;
	predefinedType?: string;
	/** the ObjectType of the element when the PredefinedType is USERDEFINED */
	objectType?: string;
	/** its storey (or another spatial element); the lowest storey when not given */
	storey?: EntityInstance;
	/** the element it is a part of, such as an IfcElementAssembly: then it is not in a storey */
	parent?: EntityInstance;
	placement?: Placement;
	/** a body of its own, in place of the body of its type */
	shape?: Shape;
	material?: string;
	color?: [ number, number, number ];
}

/**
 * Removes an element; a wall goes with its openings, doors and windows.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { addType, addWall, removeElement } from 'ifcopenshell/toolkit/model';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * const type = addType( ifc, { ifcClass: 'IfcWallType', name: 'Wall 200', layers: [ { material: 'Block', thickness: 0.2 } ] } );
 * const wall = addWall( ifc, { type, start: [ 0, 0 ], end: [ 5, 0 ] } );
 * removeElement( ifc, wall );   // the wall, with its openings and what fills them
 * ```
 */
export function removeElement( file: File, element: EntityInstance ): void {

	if ( element.isA( 'IfcWall' ) ) {

		for ( const { opening, filling } of fillingsOf( element ) ) {

			if ( filling ) rootApi.removeProduct( file, filling );
			rootApi.removeProduct( file, opening );

		}

	}

	if ( element.isA( 'IfcDoor' ) || element.isA( 'IfcWindow' ) ) {

		const opening = getFilledVoid( element );
		if ( opening ) rootApi.removeProduct( file, opening );

	}

	rootApi.removeProduct( file, element );

}

// ANY ELEMENT: a type or an element of any IFC class, with a box, an extrusion or a mesh

/** @internal */
export function checkUserDefined( ifcClass: string, predefinedType?: string, objectType?: string ): void {

	if ( predefinedType === 'USERDEFINED' && ! objectType?.trim() ) throw new Error( `${ ifcClass }: the PredefinedType USERDEFINED needs an objectType` );

}

/**
 * Adds an element of any IFC class. It gets the body of its type, or a
 * shape of its own. It is in a storey (the lowest one when not given), or a
 * part of a `parent` element, such as an IfcElementAssembly. `placement.at`
 * is on the plan, its Z above the floor of the storey.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { addElement } from 'ifcopenshell/toolkit/model';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * const run = addElement( ifc, { ifcClass: 'IfcElementAssembly', name: 'Kitchen run', predefinedType: 'USERDEFINED', objectType: 'KITCHEN' } );
 * addElement( ifc, { ifcClass: 'IfcFurniture', name: 'Worktop', parent: run, placement: { at: [ 0, 0, 0.9 ] }, shape: { kind: 'box', size: [ 2.4, 0.62, 0.03 ] }, material: 'Quartz' } );
 * ```
 */
export function addElement( file: File, { ifcClass, name, type, predefinedType, objectType, storey, parent, placement = {}, shape, material, color }: ElementSpec ): EntityInstance {

	if ( /Type$/.test( ifcClass ) ) throw new Error( `${ ifcClass } is a type class: use addElementType` );
	checkUserDefined( ifcClass, predefinedType, objectType );
	// as in IfcOpenShell, a body of an element of a type with a body goes to the type
	if ( shape && asEntities( type?.get( 'RepresentationMaps' ) ).length ) throw new Error( 'the type gives the body of its elements: give a shape or a type with a shape, not both' );
	// a part is in the storey of the element it is a part of
	const container = ( parent ? getContainer( parent ) : storey ) ?? lowestStorey( file );
	const element = rootApi.createEntity( file, { ifcClass, name: name ?? ( type ? asString( type.get( 'Name' ) ) : ifcClass.slice( 3 ) ), predefinedType } );
	if ( objectType ) element.set( 'ObjectType', objectType );
	place( file, element, matrixOf( placement, elevationOf( file, container ) ) );
	if ( type ) typeApi.assignType( file, [ element ], type );
	if ( shape ) reshape( file, element, [ bodyOf( file, shape ) ] );
	if ( parent ) aggregateApi.assignObject( file, [ element ], parent );
	else spatialApi.assignContainer( file, [ element ], container );
	if ( material ) giveMaterial( file, element, material, color );
	return element;

}
