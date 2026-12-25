// This file was generated with the assistance of an AI coding tool.

import type { EntityInstance, File } from '../../core.js';
import { getContainer, getFilledVoid, getType, getTypes, getVoidedElement } from '../../util/element.js';
import { calculateUnitScale } from '../../util/unit.js';
import type { Vec2 } from '../placement/frames.js';
import { elevationOf } from '../placement/storeys.js';
import { asEntities, asEntity, asNumber, asString } from '../shared/values.js';
import type { Vec3 } from '../shared/vectors.js';
import { axisOf } from './axis.js';
import { type ConstituentInfo, type LayerInfo, colorOf, layersOf, setOf } from './materials.js';
import { profileDepth } from './members.js';
import { type OpeningInfo, getOpening, placeIn } from './openings.js';
import { type ProfileInfo, profileInfo } from './profiles.js';
import { outlineOf } from './slabs.js';
import { TYPE_CLASSES, type TypeKind } from './types.js';

/** An element as plain data, in metres. What it has depends on its class. */
export interface ElementInfo {
	guid: string;
	ifcClass: string;
	name: string;
	/** the GlobalIds of its type and of its storey */
	type: string | null;
	storey: string | null;
	/** walls and beams: the axis on the plan of the storey */
	start?: Vec2;
	end?: Vec2;
	/** columns: the place on the plan */
	at?: Vec2;
	/** walls and columns: the height. Beams: the top above the storey */
	height?: number;
	/** slabs: the outline on the plan */
	outline?: Vec2[];
	/** doors and windows: the GlobalId of the wall, and the distance from its start */
	wall?: string;
	offset?: number;
}

/** A type: what the elements of the type share. */
export interface TypeInfo {
	guid: string;
	ifcClass: string;
	name: string;
	predefinedType: string;
	kind: TypeKind;
	/** the layers, outside first: walls and slabs */
	layers: LayerInfo[];
	/** the sum of the layer thicknesses */
	thickness: number;
	/** columns, beams and members */
	profile: ProfileInfo | null;
	/** doors and windows */
	constituents: ConstituentInfo[];
	opening: OpeningInfo | null;
	/** how many elements are of the type */
	count: number;
}

/** A material of the file. */
export interface MaterialInfo {
	/** the STEP id of the IfcMaterial, which has no GlobalId */
	id: number;
	name: string;
	category: string;
	/** red, green, blue from 0 to 1 */
	color: [ number, number, number ] | null;
	/** how many layers, profiles and constituents are of it */
	uses: number;
}

/**
 * An element as plain data: what addWall(), addSlab() and the others take, read back.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { getElement } from 'ifcopenshell/toolkit/model';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * for ( const wall of ifc.byType( 'IfcWall' ) ) console.log( getElement( ifc, wall ) );   // { start: [ 0, 0 ], end: [ 5, 0 ], height: 3, … }
 * ```
 */
export function getElement( file: File, element: EntityInstance ): ElementInfo {

	const type = getType( element );
	const storey = getContainer( element );
	const round = ( v: number ): number => Math.round( v * 1e6 ) / 1e6;
	const plan = ( [ x, y ]: readonly number[] | Vec3 ): Vec2 => [ round( x ), round( y ) ];
	const info: ElementInfo = {
		guid: element.GlobalId,
		ifcClass: element.isA(),
		name: asString( element.get( 'Name' ) ),
		type: type?.GlobalId ?? null,
		storey: storey?.GlobalId ?? null,
	};
	if ( element.isA( 'IfcWall' ) ) {

		const { start, end, height } = axisOf( file, element );
		Object.assign( info, { start: plan( start ), end: plan( end ), height: round( height ) } );

	} else if ( element.isA( 'IfcBeam' ) || element.isA( 'IfcMember' ) ) {

		const { start, end } = axisOf( file, element );
		const half = type ? profileDepth( profileInfo( file, setOf( type ) ) ) / 2 : 0;
		Object.assign( info, { start: plan( start ), end: plan( end ), height: round( start[ 2 ] - ( storey ? elevationOf( file, storey ) : 0 ) + half ) } );

	} else if ( element.isA( 'IfcColumn' ) ) {

		const { start, height } = axisOf( file, element );
		Object.assign( info, { at: plan( start ), height: round( height ) } );

	} else if ( element.isA( 'IfcSlab' ) ) {

		info.outline = outlineOf( file, element ).map( plan );

	} else if ( element.isA( 'IfcDoor' ) || element.isA( 'IfcWindow' ) ) {

		const opening = getFilledVoid( element );
		const wall = opening ? getVoidedElement( opening ) : null;
		if ( opening && wall ) Object.assign( info, { wall: wall.GlobalId, offset: round( placeIn( axisOf( file, wall ), opening ).offset ) } );

	}

	return info;

}

/**
 * The types of the file that addType() knows, by class and name.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { listTypes } from 'ifcopenshell/toolkit/model';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * for ( const { name, ifcClass, count } of listTypes( ifc ) ) console.log( name, ifcClass, count );   // count: its elements
 * ```
 */
export function listTypes( file: File ): TypeInfo[] {

	const scale = calculateUnitScale( file );
	const materialOf = ( item: EntityInstance ): string => asString( asEntity( item.get( 'Material' ) )?.get( 'Name' ) );
	return ( Object.entries( TYPE_CLASSES ) as [ TypeKind, string[] ][] ).flatMap( ( [ kind, classes ] ) => classes.flatMap( ( name ) => file.byType( name ) ).map( ( type ) => {

		const set = setOf( type );
		const layers = layersOf( set ).map( ( layer ) => ( { name: asString( layer.get( 'Name' ) ), material: materialOf( layer ), thickness: asNumber( layer.get( 'LayerThickness' ), 0 ) * scale } ) );
		const constituents = set?.isA( 'IfcMaterialConstituentSet' ) ? asEntities( set.get( 'MaterialConstituents' ) ) : [];
		return {
			guid: type.GlobalId as string,
			ifcClass: type.isA(),
			name: asString( type.get( 'Name' ) ),
			predefinedType: asString( type.get( 'PredefinedType' ) ),
			kind,
			layers,
			thickness: layers.reduce( ( sum, { thickness } ) => sum + thickness, 0 ),
			profile: profileInfo( file, set ),
			constituents: constituents.map( ( item ) => ( { name: asString( item.get( 'Name' ) ), material: materialOf( item ), fraction: asNumber( item.get( 'Fraction' ) ) ?? null } ) ),
			opening: getOpening( file, type ),
			count: getTypes( type ).length,
		};

	} ) ).sort( ( a, b ) => a.ifcClass.localeCompare( b.ifcClass ) || a.name.localeCompare( b.name ) );

}

/**
 * The materials of the file, with their colours and how many layers, profiles and constituents use them.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { listMaterials } from 'ifcopenshell/toolkit/model';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * for ( const { name, category } of listMaterials( ifc ) ) console.log( name, category );
 * ```
 */
export function listMaterials( file: File ): MaterialInfo[] {

	const users = [ 'IfcMaterialLayer', 'IfcMaterialProfile', 'IfcMaterialConstituent' ].flatMap( ( name ) => file.byType( name ) );
	const uses = Map.groupBy( users, ( item ) => asEntity( item.get( 'Material' ) )?.id() );
	return file.byType( 'IfcMaterial' ).map( ( material ) => ( {
		id: material.id(),
		name: asString( material.get( 'Name' ) ),
		category: asString( material.get( 'Category' ) ),
		color: colorOf( material ),
		uses: uses.get( material.id() )?.length ?? 0,
	} ) ).sort( ( a, b ) => a.name.localeCompare( b.name ) );

}
