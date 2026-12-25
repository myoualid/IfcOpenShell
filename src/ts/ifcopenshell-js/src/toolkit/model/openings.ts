// This file was generated with the assistance of an AI coding tool.

import type { EntityInstance, File } from '../../core.js';
import * as featureApi from '../../api/feature/index.js';
import * as rootApi from '../../api/root/index.js';
import * as spatialApi from '../../api/spatial/index.js';
import * as typeApi from '../../api/type/index.js';
import { getContainer, getFilledVoid, getOpenings, getPset, getType, getVoidedElement } from '../../util/element.js';
import { ShapeBuilder } from '../../util/shape_builder.js';
import { calculateUnitScale } from '../../util/unit.js';
import { type Matrix, apply, column, frame, place, placementOf } from '../placement/frames.js';
import { lowestStorey } from '../placement/storeys.js';
import { asEntities, asEntity, asString } from '../shared/values.js';
import { type Vec3, dot } from '../shared/vectors.js';
import { axisOf } from './axis.js';
import { contexts, reshape } from './bodies.js';
import { thicknessOf } from './materials.js';
import { checkClass } from './check.js';

/** The values that a door or a window is drawn from, in metres. */
export interface OpeningInfo {
	width: number;
	height: number;
	/** IfcDoorType OperationType, or IfcWindowType PartitioningType */
	operation: string;
	/** the frame in the wall, by the names of Bonsai for Blender: lining_depth, lining_thickness, transom_thickness ... */
	lining: Record<string, number>;
	/** the leaf or the panes, by the names of Bonsai: panel_depth, panel_width_ratio, or frame_depth and frame_thickness with a value for each pane */
	panel: Record<string, number | number[]>;
}

/**
 * The operation types of a door that api.geometry.add_door_representation draws.
 *
 * @example
 * ```ts
 * import { DOOR_OPERATIONS } from 'ifcopenshell/toolkit/model';
 *
 * console.log( DOOR_OPERATIONS[ 0 ] );   // 'SINGLE_SWING_LEFT'
 * ```
 */
export const DOOR_OPERATIONS = [ 'SINGLE_SWING_LEFT', 'SINGLE_SWING_RIGHT', 'DOUBLE_SWING_LEFT', 'DOUBLE_SWING_RIGHT', 'DOUBLE_DOOR_SINGLE_SWING', 'DOUBLE_DOOR_DOUBLE_SWING', 'SLIDING_TO_LEFT', 'SLIDING_TO_RIGHT', 'DOUBLE_DOOR_SLIDING' ];

/**
 * The partitioning types of a window that api.geometry.add_window_representation draws: the number of panels, columns and rows of each.
 *
 * @example
 * ```ts
 * import { WINDOW_PARTITIONS } from 'ifcopenshell/toolkit/model';
 *
 * console.log( Object.keys( WINDOW_PARTITIONS ) );   // the panels of a window type
 * ```
 */
export const WINDOW_PARTITIONS: Record<string, [ number, number, number ]> = {
	SINGLE_PANEL: [ 1, 1, 1 ],
	DOUBLE_PANEL_VERTICAL: [ 2, 2, 1 ],
	DOUBLE_PANEL_HORIZONTAL: [ 2, 1, 2 ],
	TRIPLE_PANEL_VERTICAL: [ 3, 3, 1 ],
	TRIPLE_PANEL_HORIZONTAL: [ 3, 1, 3 ],
	TRIPLE_PANEL_BOTTOM: [ 3, 2, 2 ],
	TRIPLE_PANEL_TOP: [ 3, 2, 2 ],
	TRIPLE_PANEL_LEFT: [ 3, 2, 2 ],
	TRIPLE_PANEL_RIGHT: [ 3, 2, 2 ],
};

/**
 * The values of a door or a window, or null when it has none: then its shape
 * comes from another program, and the functions here leave that shape alone.
 *
 * The values are where Bonsai for Blender keeps them: a JSON text named Data,
 * in the property set BBIM_Door or BBIM_Window of the type, or of the door
 * itself. So each program can change the doors of the other.
 *
 * @example
 * ```ts
 * const door = addType( file, { ifcClass: 'IfcDoorType', name: 'Door 900', opening: { width: 0.9 } } );
 * getOpening( file, door )?.height;   // 2.1
 * ```
 */
export function getOpening( file: File, element: EntityInstance ): OpeningInfo | null {

	const [ , kind ] = /^Ifc(Door|Window)/.exec( element.isA() ) ?? [];
	const text = kind && getPset( element, `BBIM_${ kind }`, { prop: 'Data' } );
	if ( ! text ) return null;
	const s = calculateUnitScale( file );
	const data = JSON.parse( text, ( key, value ) => typeof value === 'number' && key !== 'panel_width_ratio' ? value * s : value );
	return { width: data.overall_width, height: data.overall_height, operation: data[ kind === 'Door' ? 'door_type' : 'window_type' ], lining: data.lining_properties, panel: data.panel_properties };

}

/** The doors and windows in the openings of a wall, with the openings. */
export function fillingsOf( wall: EntityInstance ): { opening: EntityInstance, filling: EntityInstance | null }[] {

	return getOpenings( wall ).map( ( relation ) => asEntity( relation.get( 'RelatedOpeningElement' ) ) ).filter( ( item ): item is EntityInstance => !! item )
		.map( ( opening ) => ( { opening, filling: asEntity( asEntities( opening.get( 'HasFillings' ) )[ 0 ]?.get( 'RelatedBuildingElement' ) ) } ) );

}

/** Where an opening is in its wall: the distance from the start of the wall, and the sill, its height above the foot of the wall. */
export function placeIn( axis: { start: Vec3, matrix: Matrix }, opening: EntityInstance ): { offset: number, sill: number } {

	const at = column( placementOf( opening ), 3 );
	const direction = column( axis.matrix, 0 );
	return { offset: dot( [ at[ 0 ] - axis.start[ 0 ], at[ 1 ] - axis.start[ 1 ], 0 ], direction ), sill: at[ 2 ] - axis.start[ 2 ] };

}

// doors and windows: an opening in the wall, and the door or window in it

/** The box of an opening, 50 mm past both faces of the wall, from util.shape_builder. */
function openingShape( file: File, opening: EntityInstance, width: number, height: number, depth: number ): void {

	const s = calculateUnitScale( file );
	const builder = new ShapeBuilder( file );
	const rectangle = builder.rectangle( { size: [ width / s, ( depth + 0.1 ) / s ], position: [ 0, - 0.05 / s ] } );
	reshape( file, opening, [ builder.getRepresentation( contexts( file ).body, [ builder.extrude( rectangle, { magnitude: height / s } ) ] ) ] );

}

/** Places the opening and its filling in the wall, and gives the opening the size of the filling. The shape of the filling is the one of its type. A door with no values stays as it is. */
export function placeFilling( file: File, wall: EntityInstance, opening: EntityInstance, filling: EntityInstance, { offset, sill }: { offset: number, sill: number } ): void {

	const info = getOpening( file, filling );
	if ( ! info ) return;
	const depth = thicknessOf( file, getType( wall ) );
	const axis = axisOf( file, wall );
	const matrix = frame( apply( axis.matrix, [ offset, - depth / 2, sill ] ), column( axis.matrix, 0 ) );
	place( file, opening, matrix );
	openingShape( file, opening, info.width, info.height, depth );
	place( file, filling, matrix );
	const s = calculateUnitScale( file );
	filling.set( 'OverallWidth', info.width / s );
	filling.set( 'OverallHeight', info.height / s );

}

/**
 * Puts a door or a window of a type in a wall, `offset` metres from the
 * start of the wall (to the left side of the door): an opening element in
 * the wall, and the door or window in the opening. `sill` is its height
 * above the foot of the wall: 0 for a door and 0.9 for a window, unless you
 * give another.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { addFilling, addType, addWall } from 'ifcopenshell/toolkit/model';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * const type = addType( ifc, { ifcClass: 'IfcWallType', name: 'Wall 200', layers: [ { material: 'Block', thickness: 0.2 } ] } );
 * const door = addType( ifc, { ifcClass: 'IfcDoorType', name: 'Door 900', opening: { width: 0.9, height: 2.1 } } );
 * const wall = addWall( ifc, { type, start: [ 0, 0 ], end: [ 5, 0 ] } );
 * addFilling( ifc, { type: door, wall, offset: 1 } );   // 1 m from the start of the wall
 * ```
 */
export function addFilling( file: File, { type, wall, offset, sill = type.isA( 'IfcDoorType' ) ? 0 : 0.9 }: { type: EntityInstance, wall: EntityInstance, offset: number, sill?: number } ): EntityInstance {

	checkClass( type, [ 'IfcDoorType', 'IfcWindowType' ] );
	if ( ! wall.isA( 'IfcWall' ) ) throw new Error( 'doors and windows go in walls' );
	const storey = getContainer( wall ) ?? lowestStorey( file );
	const opening = rootApi.createEntity( file, { ifcClass: 'IfcOpeningElement', name: 'Opening', predefinedType: 'OPENING' } );
	const filling = rootApi.createEntity( file, { ifcClass: type.isA( 'IfcDoorType' ) ? 'IfcDoor' : 'IfcWindow', name: asString( type.get( 'Name' ) ) } );
	typeApi.assignType( file, [ filling ], type );
	spatialApi.assignContainer( file, [ filling ], storey );
	featureApi.addFeature( file, opening, wall );
	featureApi.addFilling( file, opening, filling );
	placeFilling( file, wall, opening, filling, { offset, sill } );
	return filling;

}

/**
 * Moves a door or a window along its wall, to `offset` metres from the start of the wall.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { addFilling, addType, addWall, moveFilling } from 'ifcopenshell/toolkit/model';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * const type = addType( ifc, { ifcClass: 'IfcWallType', name: 'Wall 200', layers: [ { material: 'Block', thickness: 0.2 } ] } );
 * const door = addType( ifc, { ifcClass: 'IfcDoorType', name: 'Door 900', opening: { width: 0.9, height: 2.1 } } );
 * const wall = addWall( ifc, { type, start: [ 0, 0 ], end: [ 5, 0 ] } );
 * const filling = addFilling( ifc, { type: door, wall, offset: 1 } );
 * moveFilling( ifc, filling, 2.5 );
 * ```
 */
export function moveFilling( file: File, filling: EntityInstance, offset: number ): EntityInstance {

	const opening = getFilledVoid( filling );
	const wall = opening ? getVoidedElement( opening ) : null;
	if ( ! opening || ! wall ) throw new Error( 'the door or window is in no wall' );
	placeFilling( file, wall, opening, filling, { offset, sill: placeIn( axisOf( file, wall ), opening ).sill } );
	return filling;

}
