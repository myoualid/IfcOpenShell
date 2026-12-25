// This file was generated with the assistance of an AI coding tool.

import { type EntityInstance, type File, guid as guids } from '../../core.js';
import * as attributeApi from '../../api/attribute/index.js';
import * as geometryApi from '../../api/geometry/index.js';
import * as materialApi from '../../api/material/index.js';
import * as profileApi from '../../api/profile/index.js';
import * as rootApi from '../../api/root/index.js';
import * as styleApi from '../../api/style/index.js';
import * as api from '../../api/type/index.js';
import { getType, getTypes } from '../../util/element.js';
import { calculateUnitScale } from '../../util/unit.js';
import { asEntities, asEntity, asString } from '../shared/values.js';
import { type Shape, bodyOf, contexts } from './bodies.js';
import { checkUserDefined } from './elements.js';
import { type ConstituentInfo, type LayerInfo, giveMaterial, materialNamed, setOf } from './materials.js';
import { DOOR_OPERATIONS, type OpeningInfo, WINDOW_PARTITIONS, getOpening } from './openings.js';
import { DEFAULT_PROFILES, PROFILE_PARAMS, type ProfileInfo, newProfile, profileOf } from './profiles.js';
import { regenerate } from './regenerate.js';

/**
 * How a type gives the shape of its elements, as in Bonsai: a layer set
 * (walls, slabs), a profile set (columns, beams, members), or the
 * dimensions of a door or a window with a constituent set.
 */
export type TypeKind = 'layers' | 'profile' | 'opening';

/** A type of any IFC class, for addElementType. */
export interface ElementTypeSpec {
	/** an IFC type class, such as IfcFurnitureType */
	ifcClass: string;
	name: string;
	/** the PredefinedType; USERDEFINED needs `objectType` */
	predefinedType?: string;
	/** the ElementType of the type when the PredefinedType is USERDEFINED */
	objectType?: string;
	/** the body that each element of the type shares, as a mapped item */
	shape?: Shape;
	/** the name of a material; a material of that name is made when the file has none */
	material?: string;
	/** the colour of a new material: red, green, blue from 0 to 1 */
	color?: [ number, number, number ];
}

/**
 * The type classes of each kind: a layer set, a profile set, or the dimensions and constituents of a door or a window.
 *
 * @example
 * ```ts
 * import { TYPE_CLASSES } from 'ifcopenshell/toolkit/model';
 *
 * console.log( TYPE_CLASSES );   // the IFC classes of each kind of type
 * ```
 */
export const TYPE_CLASSES: Record<TypeKind, string[]> = {
	layers: [ 'IfcWallType', 'IfcSlabType' ],
	profile: [ 'IfcColumnType', 'IfcBeamType', 'IfcMemberType' ],
	opening: [ 'IfcDoorType', 'IfcWindowType' ],
};

// TYPES

const kindOf = ( ifcClass: string ): TypeKind | null => ( Object.entries( TYPE_CLASSES ).find( ( [ , classes ] ) => classes.includes( ifcClass ) )?.[ 0 ] as TypeKind | undefined ) ?? null;

/**
 * Adds a type of a class in TYPE_CLASSES, with a material set for its kind:
 * one layer of 200 mm for a wall or a slab type, a profile for a column,
 * beam or member type, a lining and a panel (or glazing) for a door or a
 * window type. Give `layers`, `profile` or `opening` to start from other
 * values. Returns the type.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { addType } from 'ifcopenshell/toolkit/model';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * const type = addType( ifc, { ifcClass: 'IfcWallType', name: 'Wall 200', layers: [ { material: 'Block', thickness: 0.2 } ] } );
 * const beam = addType( ifc, { ifcClass: 'IfcBeamType', name: 'IPE 200' } );
 * console.log( type.GlobalId, beam.GlobalId );
 * ```
 */
export function addType( file: File, { ifcClass, name, predefinedType, layers, profile, opening }: {
	ifcClass: string;
	name: string;
	predefinedType?: string;
	layers?: (Omit<LayerInfo, 'name'> & { name?: string })[];
	profile?: Omit<ProfileInfo, 'material'> & { material?: string };
	opening?: Partial<OpeningInfo>;
} ): EntityInstance {

	const kind = kindOf( ifcClass );
	if ( ! kind ) throw new Error( `${ ifcClass } is not one of ${ Object.values( TYPE_CLASSES ).flat().join( ', ' ) }` );
	const door = ifcClass === 'IfcDoorType';
	const type = rootApi.createEntity( file, { ifcClass, name, predefinedType: predefinedType ?? ( { IfcWallType: 'STANDARD', IfcSlabType: 'FLOOR', IfcDoorType: 'DOOR', IfcWindowType: 'WINDOW' } as Record<string, string> )[ ifcClass ] ?? 'NOTDEFINED' } );
	contexts( file );
	if ( kind === 'layers' ) {

		const set = materialApi.addMaterialSet( file, { name, setType: 'IfcMaterialLayerSet' } );
		for ( const layer of layers ?? [ { material: 'Concrete', thickness: 0.2 } ] ) {

			const item = materialApi.addLayer( file, set, materialNamed( file, layer.material ) );
			item.set( 'LayerThickness', layer.thickness / calculateUnitScale( file ) );
			if ( layer.name ) item.set( 'Name', layer.name );

		}

		materialApi.assignMaterial( file, [ type ], { type: set.isA(), material: set } );

	} else if ( kind === 'profile' ) {

		const start = profile ?? DEFAULT_PROFILES[ ifcClass ]!;
		const set = materialApi.addMaterialSet( file, { name, setType: 'IfcMaterialProfileSet' } );
		materialApi.addProfile( file, set, { material: materialNamed( file, start.material ?? 'Steel' ), profile: newProfile( file, start.ifcClass, start.name, start.params ) } );
		materialApi.assignMaterial( file, [ type ], { type: set.isA(), material: set } );

	} else {

		const set = materialApi.addMaterialSet( file, { name, setType: 'IfcMaterialConstituentSet' } );
		addConstituentTo( file, set, { name: door ? 'Lining' : 'Framing', material: door ? 'Timber' : 'Aluminium', fraction: null } );
		addConstituentTo( file, set, { name: door ? 'Panel' : 'Glazing', material: door ? 'Timber' : 'Glass', fraction: null } );
		materialApi.assignMaterial( file, [ type ], { type: set.isA(), material: set } );
		// the values that Bonsai gives to a new door or window
		const start: OpeningInfo = door
			? { width: 0.9, height: 2.1, operation: 'SINGLE_SWING_LEFT', panel: { panel_depth: 0.035, panel_width_ratio: 1 }, lining: { lining_depth: 0.05, lining_thickness: 0.05, lining_offset: 0, lining_to_panel_offset_x: 0.025, lining_to_panel_offset_y: 0.025, transom_thickness: 0, casing_thickness: 0.075, casing_depth: 0.005, threshold_thickness: 0.025, threshold_depth: 0.1, threshold_offset: 0 } }
			: { width: 1.2, height: 1.2, operation: 'SINGLE_PANEL', panel: { frame_depth: [ 0.035, 0.035, 0.035 ], frame_thickness: [ 0.035, 0.035, 0.035 ] }, lining: { lining_depth: 0.05, lining_thickness: 0.05, lining_offset: 0.05, lining_to_panel_offset_x: 0.025, lining_to_panel_offset_y: 0.025, mullion_thickness: 0.05, transom_thickness: 0.05 } };
		const values = { ...start, ...opening };
		writeOpening( file, type, { ...values, lining: { ...start.lining, ...equalPanes( values ), ...opening?.lining }, panel: { ...start.panel, ...opening?.panel } } );

	}

	return type;

}

/** Where the bars between the panes of a window are, for panes of one size. A door has none. */
function equalPanes( { width, height, operation }: OpeningInfo ): Record<string, number> {

	const [ , columns, rows ] = WINDOW_PARTITIONS[ operation ] ?? [ 1, 1, 1 ];
	return {
		...( columns > 1 && { first_mullion_offset: width / columns } ), ...( columns > 2 && { second_mullion_offset: 2 * width / columns } ),
		...( rows > 1 && { first_transom_offset: height / rows } ), ...( rows > 2 && { second_transom_offset: 2 * height / rows } ),
	};

}

/**
 * Gives a door or window type its values and the shape that they make. The
 * elements of the type share that shape, as in Bonsai: X along the wall from
 * the left side, Y across the wall, Z up.
 */
function writeOpening( file: File, type: EntityInstance, { width, height, operation, lining, panel }: OpeningInfo ): void {

	const s = calculateUnitScale( file );
	const door = type.isA( 'IfcDoorType' );
	type.set( door ? 'OperationType' : 'PartitioningType', operation );

	// the values, where getOpening reads them; not with api.pset.edit_pset, because that reads the Pset templates of IFC from a file, and a browser has none
	const data = { [ door ? 'door_type' : 'window_type' ]: operation, overall_height: height, overall_width: width, lining_properties: lining, panel_properties: panel };
	const text = JSON.stringify( data, ( key, value ) => typeof value === 'number' && key !== 'panel_width_ratio' ? value / s : value );
	const property = file.create( 'IfcPropertySingleValue', { Name: 'Data', NominalValue: file.create( 'IfcText', { wrappedValue: text } ) } );
	const name = door ? 'BBIM_Door' : 'BBIM_Window';
	const sets = asEntities( type.get( 'HasPropertySets' ) );
	const found = sets.find( ( item ) => item.get( 'Name' ) === name );
	if ( found ) {

		const old = asEntities( found.get( 'HasProperties' ) );
		found.set( 'HasProperties', [ property ] );
		for ( const item of old ) file.remove( item );

	} else type.set( 'HasPropertySets', [ ...sets, file.create( 'IfcPropertySet', { GlobalId: guids.new(), Name: name, HasProperties: [ property ] } ) ] );

	// the shape; api names the same values as IFC does: lining_depth is LiningDepth
	const named = ( values: OpeningInfo[ 'panel' ], pane = 0 ): Record<string, number> => Object.fromEntries( Object.entries( values ).map( ( [ key, value ] ) => key === 'panel_width_ratio'
		? [ 'PanelWidth', value as number ]
		: [ key.replace( /(?:^|_)(\w)/g, ( _, letter: string ) => letter.toUpperCase() ), ( Array.isArray( value ) ? value[ pane ]! : value ) / s ] ) );
	for ( const map of asEntities( type.get( 'RepresentationMaps' ) ) ) {

		const old = asEntity( map.get( 'MappedRepresentation' ) )!;
		geometryApi.unassignRepresentation( file, type, old );
		geometryApi.removeRepresentation( file, old );

	}

	const { body, plan } = contexts( file );
	for ( const context of plan ? [ body, plan ] : [ body ] ) {

		// the lining, the leaf and the glass are parts of the map of the type, so the map comes first, with an empty shape
		const empty = file.create( 'IfcShapeRepresentation', { ContextOfItems: context, RepresentationIdentifier: 'Body', RepresentationType: 'SweptSolid', Items: [] } );
		geometryApi.assignRepresentation( file, type, empty );
		const map = asEntities( type.get( 'RepresentationMaps' ) ).at( - 1 )!;
		const given = { context, overallWidth: width / s, overallHeight: height / s, liningProperties: named( lining ), partOfProduct: context === body ? map : null };
		const shape = door
			? geometryApi.addDoorRepresentation( file, { ...given, operationType: DOOR_OPERATIONS.includes( operation ) ? operation : 'SINGLE_SWING_LEFT', panelProperties: named( panel ) } )
			: geometryApi.addWindowRepresentation( file, { ...given, partitionType: WINDOW_PARTITIONS[ operation ] ? operation : 'SINGLE_PANEL', panelProperties: Array.from( { length: WINDOW_PARTITIONS[ operation ]?.[ 0 ] ?? 1 }, ( _, pane ) => named( panel, pane ) ) } );
		if ( ! shape ) throw new Error( `no shape for the ${ type.isA() }` );
		map.set( 'MappedRepresentation', shape );
		file.remove( empty );
		for ( const aspect of asEntities( map.get( 'HasShapeAspects' ) ).filter( ( item ) => item.get( 'Name' ) === 'Glazing' ) ) {

			let glass = file.byType( 'IfcSurfaceStyle' ).find( ( item ) => item.get( 'Name' ) === 'Glazing' );
			if ( ! glass ) {

				glass = styleApi.addStyle( file, { name: 'Glazing' } );
				styleApi.addSurfaceStyle( file, glass, { ifcClass: 'IfcSurfaceStyleShading', attributes: { SurfaceColour: { Name: null, Red: 0.62, Green: 0.78, Blue: 0.88 }, Transparency: 0.6 } } );

			}

			for ( const item of asEntities( aspect.get( 'ShapeRepresentations' ) ).flatMap( ( part ) => asEntities( part.get( 'Items' ) ) ) ) styleApi.assignItemStyle( file, item, glass );

		}

	}

}

/**
 * A copy of a type, as api.root.copy_class makes it (with a copy of its
 * material set and its property sets), and its own profile. Returns the copy.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { addType, duplicateType } from 'ifcopenshell/toolkit/model';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * const type = addType( ifc, { ifcClass: 'IfcWallType', name: 'Wall 200', layers: [ { material: 'Block', thickness: 0.2 } ] } );
 * const copy = duplicateType( ifc, type, 'Wall 200, outside' );
 * console.log( copy.GlobalId );
 * ```
 */
export function duplicateType( file: File, type: EntityInstance, name = `${ asString( type.get( 'Name' ) ) } copy` ): EntityInstance {

	const copy = rootApi.copyClass( file, type );
	attributeApi.editAttributes( file, copy, { Name: name } );
	// the profile of a type changes in place (setProfile): the copy has a profile of its own
	const found = profileOf( setOf( copy ) );
	if ( found ) materialApi.assignProfile( file, found.item, profileApi.copyProfile( file, found.profile ) );
	return copy;

}

/**
 * Removes a type that no element uses, and its material set.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { addType, removeType } from 'ifcopenshell/toolkit/model';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * const type = addType( ifc, { ifcClass: 'IfcWallType', name: 'Wall 200', layers: [ { material: 'Block', thickness: 0.2 } ] } );
 * removeType( ifc, type );   // refused while an element uses it
 * ```
 */
export function removeType( file: File, type: EntityInstance ): void {

	if ( getTypes( type ).length ) throw new Error( `${ asString( type.get( 'Name' ) ) } has elements: change their type first` );
	const set = setOf( type );
	rootApi.removeProduct( file, type );
	if ( set && ! asEntities( set.get( 'AssociatedTo' ) ).length ) materialApi.removeMaterialSet( file, set );

}

/**
 * Each element of a type gets its shape again, after a change of its layers,
 * its profile or its dimensions. The edit gives the changed elements, for the
 * redraw.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { addType, addWall, materialNamed, regenerateType, setOf } from 'ifcopenshell/toolkit/model';
 * import * as materialApi from 'ifcopenshell/api/material';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * const type = addType( ifc, { ifcClass: 'IfcWallType', name: 'Wall 200', layers: [ { material: 'Block', thickness: 0.2 } ] } );
 * addWall( ifc, { type, start: [ 0, 0 ], end: [ 5, 0 ] } );
 * const plaster = materialApi.addLayer( ifc, setOf( type )!, materialNamed( ifc, 'Plaster' ) );
 * materialApi.editLayer( ifc, plaster, { attributes: { LayerThickness: 0.015 } } );   // in the unit of the file: here metres
 * console.log( regenerateType( ifc, type ).changed );   // the wall is thicker
 * ```
 */
export function regenerateType( file: File, type: EntityInstance ): void {

	for ( const element of getTypes( type ) ) regenerate( file, element );

}

// PROFILES AND OPENINGS OF A TYPE

/**
 * Changes the profile of a profile type: its dimensions, its name, its
 * material, or its class (a new profile of that class). Its elements change.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { addType, setProfile } from 'ifcopenshell/toolkit/model';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * const type = addType( ifc, { ifcClass: 'IfcColumnType', name: 'Column' } );
 * setProfile( ifc, type, { material: 'Steel' } );
 * ```
 */
export function setProfile( file: File, type: EntityInstance, { ifcClass, name, params, material }: Partial<ProfileInfo> ): void {

	const found = profileOf( setOf( type ) );
	if ( ! found ) throw new Error( `${ asString( type.get( 'Name' ) ) } has no profile set` );
	if ( ifcClass && ifcClass !== found.profile.isA() ) {

		const fresh = newProfile( file, ifcClass, name ?? asString( found.profile.get( 'ProfileName' ) ), params ?? {} );
		found.item.set( 'Profile', fresh );
		const old = found.profile;
		regenerateType( file, type );
		if ( ! file.getInverse( old ).size ) file.remove( old );
		return;

	}

	if ( name !== undefined ) found.profile.set( 'ProfileName', name );
	for ( const [ key, value ] of Object.entries( params ?? {} ) ) {

		if ( ! PROFILE_PARAMS[ found.profile.isA() ]?.includes( key ) ) throw new Error( `${ found.profile.isA() } has no ${ key }` );
		found.profile.set( key, value / calculateUnitScale( file ) );

	}

	if ( material !== undefined ) found.item.set( 'Material', materialNamed( file, material ) );

}

function addConstituentTo( file: File, set: EntityInstance, { name, material, fraction }: ConstituentInfo ): EntityInstance {

	const item = materialApi.addConstituent( file, set, materialNamed( file, material ) );
	// edit_constituent sets the material always, as in Python
	materialApi.editConstituent( file, item, { attributes: { Name: name || null, Fraction: fraction }, material: asEntity( item.get( 'Material' ) ) } );
	return item;

}

/**
 * Changes the values of a door or window type. Its elements and their
 * openings change. The bars of a window move with its size.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { addType, setOpening } from 'ifcopenshell/toolkit/model';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * const door = addType( ifc, { ifcClass: 'IfcDoorType', name: 'Door 900', opening: { width: 0.9, height: 2.1 } } );
 * setOpening( ifc, door, { width: 1 } );   // the doors of the type, and their openings
 * ```
 */
export function setOpening( file: File, type: EntityInstance, changes: Partial<OpeningInfo> ): void {

	const current = getOpening( file, type );
	if ( ! current ) throw new Error( `${ asString( type.get( 'Name' ) ) } has no door or window values` );
	const next = { ...current, ...changes };
	const bars = Object.entries( current.lining ).filter( ( [ key ] ) => /^(first|second)_/.test( key ) ).map( ( [ key, value ] ) => [ key, value * ( key.includes( 'mullion' ) ? next.width / current.width : next.height / current.height ) ] );
	const moved = next.operation === current.operation ? Object.fromEntries( bars ) : equalPanes( next );
	writeOpening( file, type, { ...next, lining: { ...current.lining, ...moved, ...changes.lining }, panel: { ...current.panel, ...changes.panel } } );
	regenerateType( file, type );

}

/**
 * Gives an element another type of the same kind: its shape follows the new type.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { addType, addWall, setElementType } from 'ifcopenshell/toolkit/model';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * const type = addType( ifc, { ifcClass: 'IfcWallType', name: 'Wall 200', layers: [ { material: 'Block', thickness: 0.2 } ] } );
 * const thin = addType( ifc, { ifcClass: 'IfcWallType', name: 'Wall 100', layers: [ { material: 'Block', thickness: 0.1 } ] } );
 * const wall = addWall( ifc, { type, start: [ 0, 0 ], end: [ 5, 0 ] } );
 * setElementType( ifc, wall, thin );
 * ```
 */
export function setElementType( file: File, element: EntityInstance, type: EntityInstance ): void {

	const current = getType( element );
	if ( current && current.isA() !== type.isA() ) throw new Error( `a ${ element.isA() } takes a ${ current.isA() }, not a ${ type.isA() }` );
	api.assignType( file, [ element ], type );
	element.set( 'Name', asString( type.get( 'Name' ) ) );
	regenerate( file, element );

}

/**
 * Adds a type of any IFC class, such as IfcFurnitureType, with the body
 * that its elements share: each element of the type gets it as a mapped
 * item, so a thousand tiles of one type keep one shape. Returns the type.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { addElement, addElementType } from 'ifcopenshell/toolkit/model';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * const cabinet = addElementType( ifc, { ifcClass: 'IfcFurnitureType', name: 'Base cabinet 600', predefinedType: 'USERDEFINED', objectType: 'BASE_CABINET', shape: { kind: 'box', size: [ 0.6, 0.58, 0.72 ] }, material: 'Oak veneer', color: [ 0.7, 0.55, 0.35 ] } );
 * addElement( ifc, { ifcClass: 'IfcFurniture', type: cabinet, placement: { at: [ 0, 0, 0.1 ] } } );
 * ```
 */
export function addElementType( file: File, { ifcClass, name, predefinedType, objectType, shape, material, color }: ElementTypeSpec ): EntityInstance {

	if ( ! /^Ifc\w+(Type|Style)$/.test( ifcClass ) ) throw new Error( `${ ifcClass } is not a type class: give a class such as IfcFurnitureType` );
	checkUserDefined( ifcClass, predefinedType, objectType );
	const type = rootApi.createEntity( file, { ifcClass, name, predefinedType } );
	if ( objectType ) type.set( 'ElementType', objectType );
	if ( shape ) geometryApi.assignRepresentation( file, type, bodyOf( file, shape ) );
	if ( material ) giveMaterial( file, type, material, color );
	return type;

}

/** The instance with this GlobalId, or null when the file has none. @internal */
export function findByGuid( file: File, guid: string ): EntityInstance | null {

	try {

		return file.byGuid( guid );

	} catch {

		return null;

	}

}
