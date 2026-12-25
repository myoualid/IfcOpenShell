// This file was generated with the assistance of an AI coding tool.

import type { EntityInstance, File } from '../../core.js';
import * as profileApi from '../../api/profile/index.js';
import { calculateUnitScale } from '../../util/unit.js';
import { asEntities, asEntity, asNumber, asString } from '../shared/values.js';

/** The parameterized profile of a profile set. */
export interface ProfileInfo {
	/** the IFC class, such as IfcIShapeProfileDef */
	ifcClass: string;
	name: string;
	/** the dimensions of the profile by attribute name, in metres */
	params: Record<string, number>;
	material: string;
}

/**
 * The attributes of each parameterized profile class that a type can use, in the order of a form. The values are lengths in metres.
 *
 * @example
 * ```ts
 * import { PROFILE_PARAMS } from 'ifcopenshell/toolkit/model';
 *
 * console.log( PROFILE_PARAMS.IfcIShapeProfileDef );   // the dimensions of an I section
 * ```
 */
export const PROFILE_PARAMS: Record<string, string[]> = {
	IfcRectangleProfileDef: [ 'XDim', 'YDim' ],
	IfcRectangleHollowProfileDef: [ 'XDim', 'YDim', 'WallThickness' ],
	IfcCircleProfileDef: [ 'Radius' ],
	IfcCircleHollowProfileDef: [ 'Radius', 'WallThickness' ],
	IfcIShapeProfileDef: [ 'OverallWidth', 'OverallDepth', 'WebThickness', 'FlangeThickness' ],
	IfcLShapeProfileDef: [ 'Depth', 'Width', 'Thickness' ],
	IfcTShapeProfileDef: [ 'Depth', 'FlangeWidth', 'WebThickness', 'FlangeThickness' ],
	IfcUShapeProfileDef: [ 'Depth', 'FlangeWidth', 'WebThickness', 'FlangeThickness' ],
	IfcCShapeProfileDef: [ 'Depth', 'Width', 'WallThickness', 'Girth' ],
};

/** @internal */
export function profileOf( set: EntityInstance | null ): { item: EntityInstance, profile: EntityInstance } | null {

	const item = set?.isA( 'IfcMaterialProfileSet' ) ? asEntities( set.get( 'MaterialProfiles' ) )[ 0 ] : null;
	const profile = asEntity( item?.get( 'Profile' ) );
	return item && profile ? { item, profile } : null;

}

/** @internal */
export function profileInfo( file: File, set: EntityInstance | null ): ProfileInfo | null {

	const found = profileOf( set );
	if ( ! found ) return null;
	const ifcClass = found.profile.isA();
	const s = calculateUnitScale( file );
	return {
		ifcClass,
		name: asString( found.profile.get( 'ProfileName' ) ),
		params: Object.fromEntries( ( PROFILE_PARAMS[ ifcClass ] ?? [] ).map( ( key ) => [ key, asNumber( found.profile.get( key ), 0 ) * s ] ) ),
		material: asString( asEntity( found.item.get( 'Material' ) )?.get( 'Name' ) ),
	};

}

/** @internal */
export const DEFAULT_PROFILES: Record<string, { ifcClass: string, name: string, params: Record<string, number>, material: string }> = {
	IfcColumnType: { ifcClass: 'IfcRectangleProfileDef', name: '300x300', params: { XDim: 0.3, YDim: 0.3 }, material: 'Concrete' },
	IfcBeamType: { ifcClass: 'IfcIShapeProfileDef', name: 'IPE300', params: { OverallWidth: 0.15, OverallDepth: 0.3, WebThickness: 0.0071, FlangeThickness: 0.0107 }, material: 'Steel' },
	IfcMemberType: { ifcClass: 'IfcCircleHollowProfileDef', name: 'CHS114.3x6.3', params: { Radius: 0.05715, WallThickness: 0.0063 }, material: 'Steel' },
};

/** A parameterized profile, with its dimensions in metres. @internal */
export function newProfile( file: File, ifcClass: string, name: string, params: Record<string, number> ): EntityInstance {

	if ( ! PROFILE_PARAMS[ ifcClass ] ) throw new Error( `the profile class ${ ifcClass } is not one of ${ Object.keys( PROFILE_PARAMS ).join( ', ' ) }` );
	const profile = profileApi.addParameterizedProfile( file, ifcClass );
	profile.set( 'ProfileType', 'AREA' );
	profile.set( 'ProfileName', name );
	for ( const [ key, value ] of Object.entries( params ) ) profile.set( key, value / calculateUnitScale( file ) );
	return profile;

}
