// This file was generated with the assistance of an AI coding tool.
//
// Authoring, as in Bonsai: types with their material sets (layers,
// profiles, constituents), materials, storeys, and the elements of a type:
// walls and slabs from layer sets, columns and beams from profile sets,
// doors and windows in the openings of walls. Lengths are in metres; the
// file keeps its own units. It uses ifcopenshell api/root, api/material,
// api/profile, api/type, api/aggregate, api/geometry, api/feature,
// api/spatial, api/style,
// util/element, util/placement, util/representation, util/shape_builder,
// util/unit. Local code writes the property set of the doors and windows
// (src/author/README.md says why). The package loads this module by dynamic
// import.

import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import { guid as guids } from '@aeco-dev/ifcopenshell';
import { assignObject } from '@aeco-dev/ifcopenshell/api/aggregate';
import { addContext } from '@aeco-dev/ifcopenshell/api/context';
import { addFeature, addFilling as apiAddFilling } from '@aeco-dev/ifcopenshell/api/feature';
import { addDoorRepresentation, addProfileRepresentation, addSlabRepresentation, addWindowRepresentation, assignRepresentation, connectWall, create2ptWall, editObjectPlacement, regenerateWallRepresentation, removeRepresentation, unassignRepresentation } from '@aeco-dev/ifcopenshell/api/geometry';
import { addConstituent, addLayer as apiAddLayer, assignMaterial, addMaterial as apiAddMaterial, addMaterialSet, addProfile, editConstituent, editLayer as apiEditLayer, editMaterial as apiEditMaterial, removeConstituent as apiRemoveConstituent, removeLayer as apiRemoveLayer, removeMaterial as apiRemoveMaterial, removeMaterialSet, reorderSetItem } from '@aeco-dev/ifcopenshell/api/material';
import { addParameterizedProfile } from '@aeco-dev/ifcopenshell/api/profile';
import { createEntity, removeProduct } from '@aeco-dev/ifcopenshell/api/root';
import { assignContainer } from '@aeco-dev/ifcopenshell/api/spatial';
import { assignType } from '@aeco-dev/ifcopenshell/api/type';
import { addStyle, addSurfaceStyle, assignItemStyle, assignMaterialStyle } from '@aeco-dev/ifcopenshell/api/style';
import { getContainer, getMaterial, getPset, getType, getTypes } from '@aeco-dev/ifcopenshell/util/element';
import { getPlacement } from '@aeco-dev/ifcopenshell/util/placement';
import { getContext } from '@aeco-dev/ifcopenshell/util/representation';
import { ShapeBuilder } from '@aeco-dev/ifcopenshell/util/shape_builder';
import { calculateUnitScale } from '@aeco-dev/ifcopenshell/util/unit';
import type { AuthorEdit, AuthoredElement, ConstituentInfo, ElementType, LayerInfo, MaterialInfo, OpeningInfo, ProfileInfo, StoreyInfo, TypeKind, Vec2 } from '../author/types.js';
import { bonsaiError } from '../context/errors.js';
import { asEntities, asEntity, asNumber, asNumbers, asString } from './values.js';

/** The attributes of each parameterized profile class that a type can use, in the order of a form. The values are lengths in metres. */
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

/** The type classes of each kind: a layer set, a profile set, or the dimensions and constituents of a door or a window. */
export const TYPE_CLASSES: Record<TypeKind, string[]> = {
	layers: [ 'IfcWallType', 'IfcSlabType' ],
	profile: [ 'IfcColumnType', 'IfcBeamType', 'IfcMemberType' ],
	opening: [ 'IfcDoorType', 'IfcWindowType' ],
};

/** The operation types of a door that api.geometry.add_door_representation draws. */
export const DOOR_OPERATIONS = [ 'SINGLE_SWING_LEFT', 'SINGLE_SWING_RIGHT', 'DOUBLE_SWING_LEFT', 'DOUBLE_SWING_RIGHT', 'DOUBLE_DOOR_SINGLE_SWING', 'DOUBLE_DOOR_DOUBLE_SWING', 'SLIDING_TO_LEFT', 'SLIDING_TO_RIGHT', 'DOUBLE_DOOR_SLIDING' ];

/** The partitioning types of a window that api.geometry.add_window_representation draws: the number of panels, columns and rows of each. */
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

type Vec3 = [ number, number, number ];
/** a 4 by 4 matrix, as rows */
type Matrix = number[][];

// THE FILE

/** project units to metres */
const unitOf = ( file: File ): number => calculateUnitScale( file ) || 1;

const edit = ( guid: string | null, changed: string[] = [], removed: string[] = [] ): AuthorEdit => ( { guid, changed: [ ...new Set( changed ) ], removed: [ ...new Set( removed ) ] } );

function byGuid( file: File, guid: string, what = 'element' ): EntityInstance {

	try {

		return file.byGuid( guid );

	} catch {

		throw bonsaiError( 'NOT_FOUND', `no ${ what } ${ guid }` );

	}

}

/** The Body context of the model, made when the file has none. */
function contexts( file: File ): { body: EntityInstance } {

	const model = getContext( file, 'Model' ) ?? addContext( file, { contextType: 'Model' } );
	const body = getContext( file, 'Model', { subcontext: 'Body', targetView: 'MODEL_VIEW' } ) ?? addContext( file, { contextType: 'Model', contextIdentifier: 'Body', targetView: 'MODEL_VIEW', parent: model } );
	return { body };

}

// THE PLACEMENTS: matrices in metres, as rows

const dot = ( a: number[], b: number[] ): number => a.reduce( ( sum, v, i ) => sum + v * b[ i ]!, 0 );
const cross = ( a: Vec3, b: Vec3 ): Vec3 => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
const unit = ( v: Vec3 ): Vec3 => {

	const length = Math.hypot( ...v ) || 1;
	return [ v[ 0 ] / length, v[ 1 ] / length, v[ 2 ] / length ];

};

/** A matrix from an origin, the X direction and the Z direction. */
function frame( origin: Vec3, x: Vec3, z: Vec3 = [ 0, 0, 1 ] ): Matrix {

	const zz = unit( z );
	const xx = unit( [ x[ 0 ] - dot( x, zz ) * zz[ 0 ], x[ 1 ] - dot( x, zz ) * zz[ 1 ], x[ 2 ] - dot( x, zz ) * zz[ 2 ] ] );
	const yy = cross( zz, xx );
	return [[ xx[ 0 ], yy[ 0 ], zz[ 0 ], origin[ 0 ] ], [ xx[ 1 ], yy[ 1 ], zz[ 1 ], origin[ 1 ] ], [ xx[ 2 ], yy[ 2 ], zz[ 2 ], origin[ 2 ] ], [ 0, 0, 0, 1 ]];

}

const apply = ( m: Matrix, p: Vec3 ): Vec3 => [ 0, 1, 2 ].map( ( i ) => m[ i ]![ 0 ]! * p[ 0 ] + m[ i ]![ 1 ]! * p[ 1 ] + m[ i ]![ 2 ]! * p[ 2 ] + m[ i ]![ 3 ]! ) as Vec3;
const column = ( m: Matrix, j: number ): Vec3 => [ m[ 0 ]![ j ]!, m[ 1 ]![ j ]!, m[ 2 ]![ j ]! ];

/** The placement of a product in the world, in metres. */
const placementOf = ( product: EntityInstance ): Matrix => getPlacement( { placement: asEntity( product.get( 'ObjectPlacement' ) ), shouldReturnSi: true } ) as Matrix;

const place = ( file: File, product: EntityInstance, matrix: Matrix ): void => void editObjectPlacement( file, product, { matrix, isSi: true } );

// THE GEOMETRY

/** Replaces the representations of a product with new ones. */
function reshape( file: File, product: EntityInstance, representations: EntityInstance[] ): void {

	const shape = asEntity( product.get( 'Representation' ) );
	for ( const representation of asEntities( shape?.get( 'Representations' ) ) ) {

		unassignRepresentation( file, product, representation );
		removeRepresentation( file, representation );

	}

	for ( const representation of representations ) assignRepresentation( file, product, representation );

}

/** The items of the Body representation of a product. */
const bodyItems = ( product: EntityInstance ): EntityInstance[] => asEntities( asEntity( product.get( 'Representation' ) )?.get( 'Representations' ) )
	.filter( ( item ) => item.get( 'RepresentationIdentifier' ) === 'Body' ).flatMap( ( item ) => asEntities( item.get( 'Items' ) ) );

/** The extruded solid of a body item: the first operand of a clipped wall. */
function solidOf( item: EntityInstance | null ): EntityInstance | null {

	let found = item;
	while ( found?.isA( 'IfcBooleanResult' ) ) found = asEntity( found.get( 'FirstOperand' ) );
	return found?.isA( 'IfcExtrudedAreaSolid' ) ? found : null;

}

// MATERIALS

const materialByName = ( file: File, name: string ): EntityInstance | null => file.byType( 'IfcMaterial' ).find( ( item ) => item.get( 'Name' ) === name ) ?? null;

function materialNamed( file: File, name: string ): EntityInstance {

	return materialByName( file, name ) ?? apiAddMaterial( file, { name, category: '' } );

}

/** The surface colour of a material, from its style. */
function colorOf( material: EntityInstance ): [ number, number, number ] | null {

	for ( const definition of asEntities( material.get( 'HasRepresentation' ) ) ) {

		for ( const representation of asEntities( definition.get( 'Representations' ) ) ) {

			for ( const item of asEntities( representation.get( 'Items' ) ) ) {

				for ( const style of asEntities( item.get( 'Styles' ) ) ) {

					for ( const part of asEntities( style.get( 'Styles' ) ) ) {

						const colour = asEntity( part.get( 'SurfaceColour' ) );
						if ( colour ) return [ asNumber( colour.get( 'Red' ), 0 ), asNumber( colour.get( 'Green' ), 0 ), asNumber( colour.get( 'Blue' ), 0 ) ];

					}

				}

			}

		}

	}

	return null;

}

/** The materials of the file, with their colours and how many set items use them. */
export function readMaterials( file: File ): MaterialInfo[] {

	const uses = new Map<number, number>();
	for ( const name of [ 'IfcMaterialLayer', 'IfcMaterialProfile', 'IfcMaterialConstituent' ] ) {

		for ( const item of file.byType( name ) ) {

			const material = asEntity( item.get( 'Material' ) );
			if ( material ) uses.set( material.id(), ( uses.get( material.id() ) ?? 0 ) + 1 );

		}

	}

	return file.byType( 'IfcMaterial' ).map( ( material ) => ( {
		name: asString( material.get( 'Name' ) ),
		category: asString( material.get( 'Category' ) ),
		color: colorOf( material ),
		uses: uses.get( material.id() ) ?? 0,
	} ) ).sort( ( a, b ) => a.name.localeCompare( b.name ) );

}

/** Sets the colour of a material: a surface style that the viewer shows on the elements of the material. */
function setColor( file: File, material: EntityInstance, [ red, green, blue ]: [ number, number, number ] ): void {

	for ( const definition of asEntities( material.get( 'HasRepresentation' ) ) ) file.remove( definition );
	const style = addStyle( file, { name: asString( material.get( 'Name' ) ) } );
	addSurfaceStyle( file, style, { ifcClass: 'IfcSurfaceStyleShading', attributes: { SurfaceColour: { Name: null, Red: red, Green: green, Blue: blue }, Transparency: 0 } } );
	assignMaterialStyle( file, material, style, contexts( file ).body );

}

/** Adds a material, with a colour. The name is its key: a name in use is an error. */
export function addMaterial( file: File, { name, category = '', color = null }: { name: string, category?: string, color?: [ number, number, number ] | null } ): string {

	if ( ! name.trim() ) throw bonsaiError( 'INVALID_ARGUMENT', 'a material needs a name' );
	if ( materialByName( file, name ) ) throw bonsaiError( 'INVALID_ARGUMENT', `there is a material ${ name }` );
	const material = apiAddMaterial( file, { name, category } );
	if ( color ) setColor( file, material, color );
	return name;

}

/**
 * Changes the name, the category or the colour of a material. The elements
 * of the material change colour: the edit gives them.
 */
export function editMaterial( file: File, name: string, { name: next, category, color }: { name?: string, category?: string, color?: [ number, number, number ] } ): AuthorEdit {

	const material = materialByName( file, name );
	if ( ! material ) throw bonsaiError( 'NOT_FOUND', `no material ${ name }` );
	if ( next !== undefined && next !== name && materialByName( file, next ) ) throw bonsaiError( 'INVALID_ARGUMENT', `there is a material ${ next }` );
	const attributes: Record<string, string> = {};
	if ( next !== undefined ) attributes.Name = next;
	if ( category !== undefined ) attributes.Category = category;
	if ( Object.keys( attributes ).length ) apiEditMaterial( file, material, attributes );
	if ( color ) setColor( file, material, color );
	return edit( null, color ? elementsOfMaterial( file, material ) : [] );

}

/** Removes a material that no layer, profile or constituent uses. */
export function removeMaterial( file: File, name: string ): void {

	const material = materialByName( file, name );
	if ( ! material ) throw bonsaiError( 'NOT_FOUND', `no material ${ name }` );
	if ( readMaterials( file ).find( ( item ) => item.name === name )!.uses ) throw bonsaiError( 'NOT_ALLOWED', `${ name } is in use` );
	apiRemoveMaterial( file, material );

}

// TYPES

const kindOf = ( ifcClass: string ): TypeKind | null => ( Object.entries( TYPE_CLASSES ).find( ( [ , classes ] ) => classes.includes( ifcClass ) )?.[ 0 ] as TypeKind | undefined ) ?? null;

/** The material set of a type, or of the type of an element. */
const setOf = ( type: EntityInstance ): EntityInstance | null => asEntity( getMaterial( type, { shouldSkipUsage: true } ) );

const layersOf = ( set: EntityInstance | null ): EntityInstance[] => ( set?.isA( 'IfcMaterialLayerSet' ) ? asEntities( set.get( 'MaterialLayers' ) ) : [] );

const thicknessOf = ( file: File, type: EntityInstance | null ): number => ( type ? layersOf( setOf( type ) ).reduce( ( sum, layer ) => sum + asNumber( layer.get( 'LayerThickness' ), 0 ), 0 ) * unitOf( file ) : 0.2 );

function profileOf( set: EntityInstance | null ): { item: EntityInstance, profile: EntityInstance } | null {

	const item = set?.isA( 'IfcMaterialProfileSet' ) ? asEntities( set.get( 'MaterialProfiles' ) )[ 0 ] : null;
	const profile = asEntity( item?.get( 'Profile' ) );
	return item && profile ? { item, profile } : null;

}

function profileInfo( file: File, set: EntityInstance | null ): ProfileInfo | null {

	const found = profileOf( set );
	if ( ! found ) return null;
	const ifcClass = found.profile.isA();
	const s = unitOf( file );
	return {
		ifcClass,
		name: asString( found.profile.get( 'ProfileName' ) ),
		params: Object.fromEntries( ( PROFILE_PARAMS[ ifcClass ] ?? [] ).map( ( key ) => [ key, asNumber( found.profile.get( key ), 0 ) * s ] ) ),
		material: asString( asEntity( found.item.get( 'Material' ) )?.get( 'Name' ) ),
	};

}

const OPENING_PSET = 'BonsaiWeb_Opening';

function openingInfo( file: File, type: EntityInstance ): OpeningInfo | null {

	if ( kindOf( type.isA() ) !== 'opening' ) return null;
	const door = type.isA( 'IfcDoorType' );
	const values = ( getPset( type, OPENING_PSET ) ?? {} ) as Record<string, unknown>;
	const number = ( key: string, fallback: number ): number => ( typeof values[ key ] === 'number' ? values[ key ] as number * unitOf( file ) : fallback );
	return {
		width: number( 'OverallWidth', door ? 0.9 : 1.2 ),
		height: number( 'OverallHeight', door ? 2.1 : 1.2 ),
		sill: number( 'SillHeight', door ? 0 : 0.9 ),
		operation: asString( type.get( door ? 'OperationType' : 'PartitioningType' ) ) || ( door ? 'SINGLE_SWING_LEFT' : 'SINGLE_PANEL' ),
	};

}

function typeInfo( file: File, type: EntityInstance ): ElementType {

	const set = setOf( type );
	const s = unitOf( file );
	const layers: LayerInfo[] = layersOf( set ).map( ( layer ) => ( {
		name: asString( layer.get( 'Name' ) ),
		material: asString( asEntity( layer.get( 'Material' ) )?.get( 'Name' ) ),
		thickness: asNumber( layer.get( 'LayerThickness' ), 0 ) * s,
	} ) );
	const constituents: ConstituentInfo[] = set?.isA( 'IfcMaterialConstituentSet' ) ? asEntities( set.get( 'MaterialConstituents' ) ).map( ( item ) => ( {
		name: asString( item.get( 'Name' ) ),
		material: asString( asEntity( item.get( 'Material' ) )?.get( 'Name' ) ),
		fraction: asNumber( item.get( 'Fraction' ) ) ?? null,
	} ) ) : [];
	return {
		guid: asString( type.get( 'GlobalId' ) ),
		ifcClass: type.isA(),
		name: asString( type.get( 'Name' ) ),
		predefinedType: asString( type.get( 'PredefinedType' ) ),
		kind: kindOf( type.isA() )!,
		layers,
		thickness: layers.reduce( ( sum, layer ) => sum + layer.thickness, 0 ),
		profile: profileInfo( file, set ),
		constituents,
		opening: openingInfo( file, type ),
		count: getTypes( type ).length,
	};

}

/** The types of the file that the authoring functions know, by class and name. */
export function readTypes( file: File ): ElementType[] {

	return Object.values( TYPE_CLASSES ).flat().flatMap( ( ifcClass ) => file.byType( ifcClass ) )
		.map( ( type ) => typeInfo( file, type ) )
		.sort( ( a, b ) => a.ifcClass.localeCompare( b.ifcClass ) || a.name.localeCompare( b.name ) );

}

const DEFAULT_PROFILES: Record<string, { ifcClass: string, name: string, params: Record<string, number>, material: string }> = {
	IfcColumnType: { ifcClass: 'IfcRectangleProfileDef', name: '300x300', params: { XDim: 0.3, YDim: 0.3 }, material: 'Concrete' },
	IfcBeamType: { ifcClass: 'IfcIShapeProfileDef', name: 'IPE300', params: { OverallWidth: 0.15, OverallDepth: 0.3, WebThickness: 0.0071, FlangeThickness: 0.0107 }, material: 'Steel' },
	IfcMemberType: { ifcClass: 'IfcCircleHollowProfileDef', name: 'CHS114.3x6.3', params: { Radius: 0.05715, WallThickness: 0.0063 }, material: 'Steel' },
};

/** A parameterized profile, with its dimensions in metres. */
function newProfile( file: File, ifcClass: string, name: string, params: Record<string, number> ): EntityInstance {

	if ( ! PROFILE_PARAMS[ ifcClass ] ) throw bonsaiError( 'INVALID_ARGUMENT', `the profile class ${ ifcClass } is not one of ${ Object.keys( PROFILE_PARAMS ).join( ', ' ) }` );
	const profile = addParameterizedProfile( file, ifcClass );
	profile.set( 'ProfileType', 'AREA' );
	profile.set( 'ProfileName', name );
	for ( const [ key, value ] of Object.entries( params ) ) profile.set( key, value / unitOf( file ) );
	return profile;

}

/**
 * Adds a type of a class in TYPE_CLASSES, with a material set for its kind:
 * one layer of 200 mm for a wall or a slab type, a profile for a column,
 * beam or member type, a lining and a panel (or glazing) for a door or a
 * window type. Give `layers`, `profile` or `opening` to start from other
 * values. Returns the GlobalId of the type.
 */
export function addType( file: File, { ifcClass, name, predefinedType, layers, profile, opening }: {
	ifcClass: string;
	name: string;
	predefinedType?: string;
	layers?: Array<Omit<LayerInfo, 'name'> & { name?: string }>;
	profile?: Omit<ProfileInfo, 'material'> & { material?: string };
	opening?: Partial<OpeningInfo>;
} ): string {

	const kind = kindOf( ifcClass );
	if ( ! kind ) throw bonsaiError( 'INVALID_ARGUMENT', `${ ifcClass } is not one of ${ Object.values( TYPE_CLASSES ).flat().join( ', ' ) }` );
	const door = ifcClass === 'IfcDoorType';
	const type = createEntity( file, { ifcClass, name, predefinedType: predefinedType ?? ( { IfcWallType: 'STANDARD', IfcSlabType: 'FLOOR', IfcDoorType: 'DOOR', IfcWindowType: 'WINDOW' } as Record<string, string> )[ ifcClass ] ?? 'NOTDEFINED' } );
	contexts( file );
	if ( kind === 'layers' ) {

		const set = addMaterialSet( file, { name, setType: 'IfcMaterialLayerSet' } );
		for ( const layer of layers ?? [ { material: 'Concrete', thickness: 0.2 } ] ) {

			const item = apiAddLayer( file, set, materialNamed( file, layer.material ) );
			item.set( 'LayerThickness', layer.thickness / unitOf( file ) );
			if ( layer.name ) item.set( 'Name', layer.name );

		}

		assignMaterial( file, [ type ], { type: set.isA(), material: set } );

	} else if ( kind === 'profile' ) {

		const start = profile ?? DEFAULT_PROFILES[ ifcClass ]!;
		const set = addMaterialSet( file, { name, setType: 'IfcMaterialProfileSet' } );
		addProfile( file, set, { material: materialNamed( file, start.material ?? 'Steel' ), profile: newProfile( file, start.ifcClass, start.name, start.params ) } );
		assignMaterial( file, [ type ], { type: set.isA(), material: set } );

	} else {

		const set = addMaterialSet( file, { name, setType: 'IfcMaterialConstituentSet' } );
		addConstituentTo( file, set, { name: door ? 'Lining' : 'Framing', material: door ? 'Timber' : 'Aluminium', fraction: null } );
		addConstituentTo( file, set, { name: door ? 'Panel' : 'Glazing', material: door ? 'Timber' : 'Glass', fraction: null } );
		assignMaterial( file, [ type ], { type: set.isA(), material: set } );
		type.set( door ? 'OperationType' : 'PartitioningType', opening?.operation ?? ( door ? 'SINGLE_SWING_LEFT' : 'SINGLE_PANEL' ) );
		const defaults = openingInfo( file, type )!;
		writeOpening( file, type, { ...defaults, ...opening } );

	}

	return asString( type.get( 'GlobalId' ) );

}

/**
 * Local code for api.pset.add_pset and edit_pset: they read the Pset
 * templates of IFC from a file, and a browser has none. The property set is
 * not a standard one, so the templates have nothing for it. Lengths are in
 * the units of the file.
 */
function writeOpening( file: File, type: EntityInstance, { width, height, sill }: OpeningInfo ): void {

	const old = asEntities( type.get( 'HasPropertySets' ) ).find( ( item ) => item.get( 'Name' ) === OPENING_PSET );
	if ( old ) {

		for ( const property of asEntities( old.get( 'HasProperties' ) ) ) file.remove( property );
		file.remove( old );

	}

	const s = unitOf( file );
	const property = ( name: string, value: number ): EntityInstance => file.create( 'IfcPropertySingleValue', { Name: name, NominalValue: file.create( 'IfcLengthMeasure', { wrappedValue: value / s } ) } );
	const pset = file.create( 'IfcPropertySet', { GlobalId: guids.new(), Name: OPENING_PSET, HasProperties: [ property( 'OverallWidth', width ), property( 'OverallHeight', height ), property( 'SillHeight', sill ) ] } );
	type.set( 'HasPropertySets', [ ...asEntities( type.get( 'HasPropertySets' ) ), pset ] );

}

/** A copy of a type, with a copy of its material set (and its own profile). Returns the GlobalId of the copy. */
export function duplicateType( file: File, guid: string, name?: string ): string {

	const type = byGuid( file, guid, 'type' );
	const info = typeInfo( file, type );
	const copy = addType( file, {
		ifcClass: info.ifcClass,
		name: name ?? `${ info.name } copy`,
		predefinedType: info.predefinedType || undefined,
		layers: info.kind === 'layers' ? info.layers : undefined,
		profile: info.profile ?? undefined,
		opening: info.opening ?? undefined,
	} );
	if ( info.kind === 'opening' ) {

		// the constituents of the original, not the default ones
		const set = setOf( file.byGuid( copy ) )!;
		for ( const item of asEntities( set.get( 'MaterialConstituents' ) ) ) apiRemoveConstituent( file, item );
		for ( const item of info.constituents ) addConstituentTo( file, set, item );

	}

	return copy;

}

/** Changes the name or the predefined type of a type. */
export function editType( file: File, guid: string, { name, predefinedType }: { name?: string, predefinedType?: string } ): void {

	const type = byGuid( file, guid, 'type' );
	if ( name !== undefined ) type.set( 'Name', name );
	if ( predefinedType !== undefined ) type.set( 'PredefinedType', predefinedType );

}

/** Removes a type that no element uses, and its material set. */
export function removeType( file: File, guid: string ): void {

	const type = byGuid( file, guid, 'type' );
	if ( getTypes( type ).length ) throw bonsaiError( 'NOT_ALLOWED', `${ asString( type.get( 'Name' ) ) } has elements: change their type first` );
	const set = setOf( type );
	removeProduct( file, type );
	if ( set && ! asEntities( set.get( 'AssociatedTo' ) ).length ) removeMaterialSet( file, set );

}

/** The elements of a type, as GlobalIds. */
const occurrences = ( type: EntityInstance ): string[] => getTypes( type ).map( ( item ) => asString( item.get( 'GlobalId' ) ) );

/** Each element of the type gets its shape again; the edit gives the changed elements. */
function regenerateType( file: File, type: EntityInstance ): AuthorEdit {

	const changed: string[] = [];
	for ( const element of getTypes( type ) ) changed.push( ...regenerate( file, element ) );
	return edit( null, changed );

}

// LAYERS, PROFILES, CONSTITUENTS, OPENINGS OF A TYPE

function layerSetOf( file: File, guid: string ): { type: EntityInstance, set: EntityInstance } {

	const type = byGuid( file, guid, 'type' );
	const set = setOf( type );
	if ( ! set?.isA( 'IfcMaterialLayerSet' ) ) throw bonsaiError( 'INVALID_ARGUMENT', `${ asString( type.get( 'Name' ) ) } has no layer set` );
	return { type, set };

}

/** Adds a layer at the end (the inside) of the layer set of a type. */
export function addLayer( file: File, guid: string, { material, thickness, name = '' }: { material: string, thickness: number, name?: string } ): AuthorEdit {

	const { type, set } = layerSetOf( file, guid );
	const layer = apiAddLayer( file, set, materialNamed( file, material ) );
	apiEditLayer( file, layer, { attributes: { LayerThickness: thickness / unitOf( file ), Name: name || null } } );
	return regenerateType( file, type );

}

/** Changes the material, the thickness or the name of layer `index`. */
export function editLayer( file: File, guid: string, index: number, { material, thickness, name }: Partial<LayerInfo> ): AuthorEdit {

	const { type, set } = layerSetOf( file, guid );
	const layer = layersOf( set )[ index ];
	if ( ! layer ) throw bonsaiError( 'NOT_FOUND', `no layer ${ index }` );
	const attributes: Record<string, unknown> = {};
	if ( thickness !== undefined ) attributes.LayerThickness = thickness / unitOf( file );
	if ( name !== undefined ) attributes.Name = name || null;
	if ( material !== undefined ) attributes.Material = materialNamed( file, material );
	apiEditLayer( file, layer, { attributes } );
	return regenerateType( file, type );

}

/** Removes layer `index`; a layer set keeps one layer at least. */
export function removeLayer( file: File, guid: string, index: number ): AuthorEdit {

	const { type, set } = layerSetOf( file, guid );
	const layers = layersOf( set );
	if ( layers.length < 2 ) throw bonsaiError( 'NOT_ALLOWED', 'a layer set keeps one layer at least' );
	if ( ! layers[ index ] ) throw bonsaiError( 'NOT_FOUND', `no layer ${ index }` );
	apiRemoveLayer( file, layers[ index ] );
	return regenerateType( file, type );

}

/** Moves layer `from` to place `to`. */
export function moveLayer( file: File, guid: string, from: number, to: number ): AuthorEdit {

	const { type, set } = layerSetOf( file, guid );
	reorderSetItem( file, set, { oldIndex: from, newIndex: to } );
	return regenerateType( file, type );

}

/**
 * Changes the profile of a profile type: its dimensions, its name, its
 * material, or its class (a new profile of that class). Its elements change.
 */
export function setProfile( file: File, guid: string, { ifcClass, name, params, material }: Partial<ProfileInfo> ): AuthorEdit {

	const type = byGuid( file, guid, 'type' );
	const found = profileOf( setOf( type ) );
	if ( ! found ) throw bonsaiError( 'INVALID_ARGUMENT', `${ asString( type.get( 'Name' ) ) } has no profile set` );
	if ( ifcClass && ifcClass !== found.profile.isA() ) {

		const fresh = newProfile( file, ifcClass, name ?? asString( found.profile.get( 'ProfileName' ) ), params ?? {} );
		found.item.set( 'Profile', fresh );
		const old = found.profile;
		const result = regenerateType( file, type );
		if ( ! file.getInverse( old ).size ) file.remove( old );
		return result;

	}

	if ( name !== undefined ) found.profile.set( 'ProfileName', name );
	for ( const [ key, value ] of Object.entries( params ?? {} ) ) {

		if ( ! PROFILE_PARAMS[ found.profile.isA() ]?.includes( key ) ) throw bonsaiError( 'INVALID_ARGUMENT', `${ found.profile.isA() } has no ${ key }` );
		found.profile.set( key, value / unitOf( file ) );

	}

	if ( material !== undefined ) found.item.set( 'Material', materialNamed( file, material ) );
	// the elements share the profile entity: their shape is new, the viewer draws them again
	return edit( null, occurrences( type ) );

}

function addConstituentTo( file: File, set: EntityInstance, { name, material, fraction }: ConstituentInfo ): EntityInstance {

	const item = addConstituent( file, set, materialNamed( file, material ) );
	// edit_constituent sets the material always, as in Python
	editConstituent( file, item, { attributes: { Name: name || null, Fraction: fraction }, material: asEntity( item.get( 'Material' ) ) } );
	return item;

}

function constituentSetOf( file: File, guid: string ): EntityInstance {

	const type = byGuid( file, guid, 'type' );
	const set = setOf( type );
	if ( ! set?.isA( 'IfcMaterialConstituentSet' ) ) throw bonsaiError( 'INVALID_ARGUMENT', `${ asString( type.get( 'Name' ) ) } has no constituent set` );
	return set;

}

/** Adds a constituent to the constituent set of a type. */
export function addConstituentOf( file: File, guid: string, constituent: ConstituentInfo ): void {

	addConstituentTo( file, constituentSetOf( file, guid ), constituent );

}

/** Changes constituent `index` of a type. */
export function editConstituentOf( file: File, guid: string, index: number, { name, material, fraction }: Partial<ConstituentInfo> ): void {

	const item = asEntities( constituentSetOf( file, guid ).get( 'MaterialConstituents' ) )[ index ];
	if ( ! item ) throw bonsaiError( 'NOT_FOUND', `no constituent ${ index }` );
	const attributes: Record<string, unknown> = {};
	if ( name !== undefined ) attributes.Name = name || null;
	if ( fraction !== undefined ) attributes.Fraction = fraction;
	editConstituent( file, item, { attributes, material: material !== undefined ? materialNamed( file, material ) : asEntity( item.get( 'Material' ) ) } );

}

/** Removes constituent `index` of a type. */
export function removeConstituentOf( file: File, guid: string, index: number ): void {

	const item = asEntities( constituentSetOf( file, guid ).get( 'MaterialConstituents' ) )[ index ];
	if ( ! item ) throw bonsaiError( 'NOT_FOUND', `no constituent ${ index }` );
	apiRemoveConstituent( file, item );

}

/** Changes the dimensions or the operation of a door or window type. Its elements and their openings change. */
export function setOpening( file: File, guid: string, changes: Partial<OpeningInfo> ): AuthorEdit {

	const type = byGuid( file, guid, 'type' );
	const current = openingInfo( file, type );
	if ( ! current ) throw bonsaiError( 'INVALID_ARGUMENT', `${ asString( type.get( 'Name' ) ) } is not a door or window type` );
	const next = { ...current, ...changes };
	writeOpening( file, type, next );
	type.set( type.isA( 'IfcDoorType' ) ? 'OperationType' : 'PartitioningType', next.operation );
	return regenerateType( file, type );

}

// STOREYS

/** The building storeys, low to high. */
export function readStoreys( file: File ): StoreyInfo[] {

	const s = unitOf( file );
	return file.byType( 'IfcBuildingStorey' ).map( ( storey ) => ( {
		guid: asString( storey.get( 'GlobalId' ) ),
		name: asString( storey.get( 'Name' ) ),
		elevation: asNumber( storey.get( 'Elevation' ), 0 ) * s,
	} ) ).sort( ( a, b ) => a.elevation - b.elevation );

}

/** Adds a storey to the first building, at an elevation in metres. */
export function addStorey( file: File, { name, elevation }: { name: string, elevation: number } ): string {

	const building = file.byType( 'IfcBuilding' )[ 0 ];
	if ( ! building ) throw bonsaiError( 'NOT_FOUND', 'the file has no building' );
	const storey = createEntity( file, { ifcClass: 'IfcBuildingStorey', name } );
	storey.set( 'Elevation', elevation / unitOf( file ) );
	assignObject( file, [ storey ], building );
	place( file, storey, frame( [ 0, 0, elevation ], [ 1, 0, 0 ] ) );
	return asString( storey.get( 'GlobalId' ) );

}

function storeyOf( file: File, guid?: string ): EntityInstance {

	if ( guid ) return byGuid( file, guid, 'storey' );
	const lowest = readStoreys( file )[ 0 ];
	if ( ! lowest ) throw bonsaiError( 'NOT_FOUND', 'the file has no storey' );
	return file.byGuid( lowest.guid );

}

const elevationOf = ( file: File, storey: EntityInstance ): number => asNumber( storey.get( 'Elevation' ), 0 ) * unitOf( file );

// ELEMENTS

function newElement( file: File, ifcClass: string, type: EntityInstance, storey: EntityInstance ): EntityInstance {

	const element = createEntity( file, { ifcClass, name: asString( type.get( 'Name' ) ) } );
	assignType( file, [ element ], type );
	assignContainer( file, [ element ], storey );
	return element;

}

function typeOfClass( file: File, guid: string, classes: string[] ): EntityInstance {

	const type = byGuid( file, guid, 'type' );
	if ( ! classes.includes( type.isA() ) ) throw bonsaiError( 'INVALID_ARGUMENT', `${ asString( type.get( 'Name' ) ) } is a ${ type.isA() }, not a ${ classes.join( ' or ' ) }` );
	return type;

}

// walls, as Bonsai draws them: the placement at the start, X along the axis

/** The walls that IfcRelConnectsPathElements joins to a wall. */
function partnersOf( wall: EntityInstance ): EntityInstance[] {

	const path = ( relation: EntityInstance ): boolean => relation.isA( 'IfcRelConnectsPathElements' );
	return [
		...asEntities( wall.get( 'ConnectedTo' ) ).filter( path ).map( ( relation ) => asEntity( relation.get( 'RelatedElement' ) ) ),
		...asEntities( wall.get( 'ConnectedFrom' ) ).filter( path ).map( ( relation ) => asEntity( relation.get( 'RelatingElement' ) ) ),
	].filter( ( item ): item is EntityInstance => !! item );

}

/** Makes the body and the axis of a wall again with api.geometry.regenerate_wall_representation: the joins cut or extend the body. */
function rebuildWall( file: File, wall: EntityInstance ): string {

	const { start, end, height } = axisOf( file, wall );
	regenerateWallRepresentation( file, wall, { length: Math.hypot( end[ 0 ] - start[ 0 ], end[ 1 ] - start[ 1 ] ), height } );
	return asString( wall.get( 'GlobalId' ) );

}

/**
 * Gives a wall its placement and body with api.geometry.create_2pt_wall,
 * then its joins with regenerate_wall_representation; the walls joined to
 * it follow. The layers are centred on the axis. Returns the GlobalIds of
 * the walls that changed.
 */
function wallShape( file: File, wall: EntityInstance, start: Vec2, end: Vec2, height: number, elevation: number ): string[] {

	const length = Math.hypot( end[ 0 ] - start[ 0 ], end[ 1 ] - start[ 1 ] );
	if ( length < 0.01 ) throw bonsaiError( 'INVALID_ARGUMENT', 'a wall is 10 mm long at least' );
	const thickness = thicknessOf( file, getType( wall ) );
	const usage = asEntity( getMaterial( wall ) );
	if ( usage?.isA( 'IfcMaterialLayerSetUsage' ) ) usage.set( 'OffsetFromReferenceLine', - thickness / 2 / unitOf( file ) );
	reshape( file, wall, [ create2ptWall( file, wall, contexts( file ).body, start, end, elevation, height, thickness, { isSi: true } ) ] );
	regenerateWallRepresentation( file, wall, { length, height } );
	return [ asString( wall.get( 'GlobalId' ) ), ...partnersOf( wall ).map( ( item ) => rebuildWall( file, item ) ) ];

}

/** The axis of a wall or a beam, on the plan, and its height. */
function axisOf( file: File, element: EntityInstance ): { start: Vec3, end: Vec3, height: number, matrix: Matrix } {

	const matrix = placementOf( element );
	const s = unitOf( file );
	const solid = bodyItems( element ).map( solidOf ).find( ( item ) => item );
	const depth = asNumber( solid?.get( 'Depth' ), 0 ) * s;
	if ( element.isA( 'IfcBeam' ) || element.isA( 'IfcMember' ) ) return { start: apply( matrix, [ 0, 0, 0 ] ), end: apply( matrix, [ 0, 0, depth ] ), height: 0, matrix };
	const representation = asEntities( asEntity( element.get( 'Representation' ) )?.get( 'Representations' ) ).find( ( item ) => item.get( 'RepresentationIdentifier' ) === 'Axis' );
	const curve = asEntities( representation?.get( 'Items' ) )[ 0 ];
	const points = curve?.isA( 'IfcPolyline' ) ? asEntities( curve.get( 'Points' ) ).map( ( p ) => asNumbers( p.get( 'Coordinates' ) ) )
		: ( asEntity( curve?.get( 'Points' ) )?.get( 'CoordList' ) as number[][] | undefined ) ?? [];
	const first = points[ 0 ] ?? [ 0, 0 ];
	const last = points.at( - 1 ) ?? [ 1, 0 ];
	return { start: apply( matrix, [ first[ 0 ]! * s, first[ 1 ]! * s, 0 ] ), end: apply( matrix, [ last[ 0 ]! * s, last[ 1 ]! * s, 0 ] ), height: depth, matrix };

}

/**
 * Draws a wall of a wall type from `start` to `end` on the plan of a storey
 * (the lowest one when not given), `height` metres high. The layers of the
 * type are centred on the axis. Returns the edit, with the GlobalId of the wall.
 */
export function addWall( file: File, { type, start, end, height = 3, storey }: { type: string, start: Vec2, end: Vec2, height?: number, storey?: string } ): AuthorEdit {

	const wallType = typeOfClass( file, type, [ 'IfcWallType' ] );
	const container = storeyOf( file, storey );
	const wall = newElement( file, 'IfcWall', wallType, container );
	const changed = wallShape( file, wall, start, end, height, elevationOf( file, container ) );
	return edit( asString( wall.get( 'GlobalId' ) ), changed );

}

/** The doors and windows in the openings of a wall, with the openings. */
function fillingsOf( wall: EntityInstance ): Array<{ opening: EntityInstance, filling: EntityInstance | null }> {

	return asEntities( wall.get( 'HasOpenings' ) ).map( ( relation ) => asEntity( relation.get( 'RelatedOpeningElement' ) ) ).filter( ( item ): item is EntityInstance => !! item )
		.map( ( opening ) => ( { opening, filling: asEntity( asEntities( opening.get( 'HasFillings' ) )[ 0 ]?.get( 'RelatedBuildingElement' ) ) } ) );

}

/**
 * Moves the ends of a wall or changes its height. Its doors and windows keep
 * their distance from the start of the wall, and the walls joined to it follow.
 */
export function editWall( file: File, guid: string, { start, end, height }: { start?: Vec2, end?: Vec2, height?: number } ): AuthorEdit {

	const wall = byGuid( file, guid, 'wall' );
	const now = axisOf( file, wall );
	const fillings = fillingsOf( wall ).map( ( item ) => ( { ...item, offset: offsetIn( now, item.opening ) } ) );
	const storey = getContainer( wall );
	const elevation = storey ? elevationOf( file, storey ) : now.start[ 2 ];
	const changed = wallShape( file, wall, start ?? [ now.start[ 0 ], now.start[ 1 ] ], end ?? [ now.end[ 0 ], now.end[ 1 ] ], height ?? now.height, elevation );
	for ( const { opening, filling, offset } of fillings ) {

		if ( filling ) changed.push( ...placeFilling( file, wall, opening, filling, offset ) );

	}

	return edit( null, changed );

}

/** The distance of an opening from the start of its wall, along the axis. */
function offsetIn( axis: { start: Vec3, matrix: Matrix }, opening: EntityInstance ): number {

	const at = column( placementOf( opening ), 3 );
	const direction = column( axis.matrix, 0 );
	return dot( [ at[ 0 ] - axis.start[ 0 ], at[ 1 ] - axis.start[ 1 ], 0 ], direction );

}

/**
 * Joins two walls as Bonsai does. The ends near the point where the axes
 * cross go to that point, api.geometry.connect_wall relates the walls, and
 * regenerate_wall_representation cuts or extends the bodies. Two ends at
 * the point make an L; a wall that the point is inside of keeps its ends,
 * and the other wall stops at its face (a T).
 */
export function joinWalls( file: File, first: string, second: string ): AuthorEdit {

	const walls = [ byGuid( file, first, 'wall' ), byGuid( file, second, 'wall' ) ] as [ EntityInstance, EntityInstance ];
	const [ a, b ] = walls.map( ( wall ) => axisOf( file, wall ) ) as [ ReturnType<typeof axisOf>, ReturnType<typeof axisOf> ];
	const da: Vec2 = [ a.end[ 0 ] - a.start[ 0 ], a.end[ 1 ] - a.start[ 1 ] ];
	const db: Vec2 = [ b.end[ 0 ] - b.start[ 0 ], b.end[ 1 ] - b.start[ 1 ] ];
	const denominator = da[ 0 ] * db[ 1 ] - da[ 1 ] * db[ 0 ];
	if ( Math.abs( denominator ) < 1e-9 ) throw bonsaiError( 'INVALID_ARGUMENT', 'the walls are parallel' );
	// the parameter of the point along each wall: 0 at its start, 1 at its end
	const t = ( ( b.start[ 0 ] - a.start[ 0 ] ) * db[ 1 ] - ( b.start[ 1 ] - a.start[ 1 ] ) * db[ 0 ] ) / denominator;
	const u = ( ( b.start[ 0 ] - a.start[ 0 ] ) * da[ 1 ] - ( b.start[ 1 ] - a.start[ 1 ] ) * da[ 0 ] ) / denominator;
	const inside = ( along: number ): boolean => along > 0.05 && along < 0.95;
	if ( inside( t ) && inside( u ) ) throw bonsaiError( 'INVALID_ARGUMENT', 'the walls cross: join a wall at one of its ends' );
	const changed: string[] = [];
	for ( const [ wall, axis, along ] of [[ walls[ 0 ], a, t ], [ walls[ 1 ], b, u ]] as Array<[ EntityInstance, ReturnType<typeof axisOf>, number ]> ) {

		if ( inside( along ) ) continue;
		const point: Vec2 = [ axis.start[ 0 ] + ( axis.end[ 0 ] - axis.start[ 0 ] ) * along, axis.start[ 1 ] + ( axis.end[ 1 ] - axis.start[ 1 ] ) * along ];
		changed.push( ...editWall( file, asString( wall.get( 'GlobalId' ) ), along >= 0.5 ? { end: point } : { start: point } ).changed );

	}

	// the wall with an end at the point relates to the other one: at its path for a T
	const [ relating, related ] = inside( t ) ? [ walls[ 1 ], walls[ 0 ] ] : walls;
	connectWall( file, relating, related, { isAtpath: inside( t ) || inside( u ) } );
	changed.push( rebuildWall( file, relating ), rebuildWall( file, related ) );
	return edit( null, changed );

}

// slabs: the placement at the elevation of the storey less the depth; the outline on the plan

function slabShape( file: File, slab: EntityInstance, outline: Vec2[], elevation: number ): void {

	if ( outline.length < 3 ) throw bonsaiError( 'INVALID_ARGUMENT', 'a slab needs three points at least' );
	const depth = thicknessOf( file, getType( slab ) );
	place( file, slab, frame( [ 0, 0, elevation - depth ], [ 1, 0, 0 ] ) );
	const closed = [ ...outline, outline[ 0 ]! ];
	reshape( file, slab, [ addSlabRepresentation( file, contexts( file ).body, { depth, polyline: closed } ) ] );

}

/** Draws a slab of a slab type with an outline on the plan of a storey: its top is at the storey elevation. */
export function addSlab( file: File, { type, outline, storey }: { type: string, outline: Vec2[], storey?: string } ): AuthorEdit {

	const slabType = typeOfClass( file, type, [ 'IfcSlabType' ] );
	const container = storeyOf( file, storey );
	const slab = newElement( file, 'IfcSlab', slabType, container );
	slabShape( file, slab, outline, elevationOf( file, container ) );
	const guid = asString( slab.get( 'GlobalId' ) );
	return edit( guid, [ guid ] );

}

function outlineOf( file: File, slab: EntityInstance ): Vec2[] {

	const matrix = placementOf( slab );
	const s = unitOf( file );
	const solid = bodyItems( slab ).find( ( item ) => item.isA( 'IfcExtrudedAreaSolid' ) );
	const curve = asEntity( asEntity( solid?.get( 'SweptArea' ) )?.get( 'OuterCurve' ) );
	const points = curve?.isA( 'IfcPolyline' ) ? asEntities( curve.get( 'Points' ) ).map( ( p ) => asNumbers( p.get( 'Coordinates' ) ) )
		: ( asEntity( curve?.get( 'Points' ) )?.get( 'CoordList' ) as number[][] | undefined ) ?? [];
	const plan = points.map( ( p ) => apply( matrix, [ p[ 0 ]! * s, p[ 1 ]! * s, 0 ] ) ).map( ( p ) => [ p[ 0 ], p[ 1 ] ] as Vec2 );
	const first = plan[ 0 ], last = plan.at( - 1 );
	return first && last && Math.hypot( first[ 0 ] - last[ 0 ], first[ 1 ] - last[ 1 ] ) < 1e-6 ? plan.slice( 0, - 1 ) : plan;

}

// columns and beams: api.geometry.add_profile_representation of the profile of the type; the elements share the profile entity

/** The profile of the type, extruded `depth` metres along Z, centred on the axis (cardinal point 5). */
function profileShape( file: File, element: EntityInstance, depth: number ): void {

	const found = profileOf( setOf( getType( element )! ) );
	if ( ! found ) throw bonsaiError( 'INVALID_ARGUMENT', 'the type has no profile' );
	const usage = asEntity( getMaterial( element ) );
	if ( usage?.isA( 'IfcMaterialProfileSetUsage' ) ) usage.set( 'CardinalPoint', 5 );
	reshape( file, element, [ addProfileRepresentation( file, contexts( file ).body, found.profile, { depth, cardinalPoint: 5 } ) ] );

}

/** The depth of a profile across its axis, in metres: for a beam that hangs from a level. */
function profileDepth( info: ProfileInfo | null ): number {

	const p = info?.params ?? {};
	return p.OverallDepth ?? p.YDim ?? p.Depth ?? ( p.Radius ? 2 * p.Radius : 0 );

}

/** Places a column of a column type at a point on the plan of a storey, `height` metres high. */
export function addColumn( file: File, { type, at, height = 3, storey }: { type: string, at: Vec2, height?: number, storey?: string } ): AuthorEdit {

	const columnType = typeOfClass( file, type, [ 'IfcColumnType' ] );
	const container = storeyOf( file, storey );
	const element = newElement( file, 'IfcColumn', columnType, container );
	place( file, element, frame( [ at[ 0 ], at[ 1 ], elevationOf( file, container ) ], [ 1, 0, 0 ] ) );
	profileShape( file, element, height );
	const guid = asString( element.get( 'GlobalId' ) );
	return edit( guid, [ guid ] );

}

function beamPlacement( file: File, element: EntityInstance, start: Vec3, end: Vec3 ): number {

	const direction: Vec3 = [ end[ 0 ] - start[ 0 ], end[ 1 ] - start[ 1 ], end[ 2 ] - start[ 2 ] ];
	const length = Math.hypot( ...direction );
	if ( length < 0.01 ) throw bonsaiError( 'INVALID_ARGUMENT', 'a beam is 10 mm long at least' );
	// Z along the beam, Y up across it: the depth of the profile is vertical
	const z = unit( direction );
	const up: Vec3 = Math.abs( z[ 2 ] ) > 0.99 ? [ 1, 0, 0 ] : [ 0, 0, 1 ];
	const x = cross( up, z );
	place( file, element, frame( start, x, z ) );
	return length;

}

/**
 * Draws a beam (or a member) of a beam or member type from `start` to `end`
 * on the plan of a storey: its top is `height` metres above the storey.
 */
export function addBeam( file: File, { type, start, end, height = 3, storey }: { type: string, start: Vec2, end: Vec2, height?: number, storey?: string } ): AuthorEdit {

	const beamType = typeOfClass( file, type, [ 'IfcBeamType', 'IfcMemberType' ] );
	const container = storeyOf( file, storey );
	const element = newElement( file, beamType.isA( 'IfcBeamType' ) ? 'IfcBeam' : 'IfcMember', beamType, container );
	const z = elevationOf( file, container ) + height - profileDepth( profileInfo( file, setOf( beamType ) ) ) / 2;
	profileShape( file, element, beamPlacement( file, element, [ start[ 0 ], start[ 1 ], z ], [ end[ 0 ], end[ 1 ], z ] ) );
	const guid = asString( element.get( 'GlobalId' ) );
	return edit( guid, [ guid ] );

}

// doors and windows: an opening in the wall, and the door or window in it

/**
 * The body of a door or a window, from api.geometry.add_door_representation
 * or add_window_representation: X along the wall from the left side, Y
 * across the wall, Z up. The lining fills the depth of the wall. The items
 * of the Glazing shape aspect get the glass style.
 */
function fillingShape( file: File, filling: EntityInstance, { width, height, operation }: OpeningInfo, depth: number ): void {

	const s = unitOf( file );
	const context = contexts( file ).body;
	// the old body goes with its product shape and its shape aspects; the new aspects need a product shape first
	reshape( file, filling, [] );
	const shape = file.create( 'IfcProductDefinitionShape', { Representations: [] } );
	filling.set( 'Representation', shape );
	let representation: EntityInstance | null;
	if ( filling.isA( 'IfcDoor' ) ) {

		const operationType = DOOR_OPERATIONS.includes( operation ) ? operation : 'SINGLE_SWING_LEFT';
		representation = addDoorRepresentation( file, { context, overallWidth: width / s, overallHeight: height / s, operationType, liningProperties: { LiningDepth: depth / s }, partOfProduct: shape } );

	} else {

		const partitionType = WINDOW_PARTITIONS[ operation ] ? operation : 'SINGLE_PANEL';
		const [ panels, columns, rows ] = WINDOW_PARTITIONS[ partitionType ]!;
		const liningProperties = {
			LiningDepth: depth / s, LiningOffset: 0,
			FirstMullionOffset: width / columns / s, SecondMullionOffset: 2 * width / columns / s,
			FirstTransomOffset: height / rows / s, SecondTransomOffset: 2 * height / rows / s,
		};
		representation = addWindowRepresentation( file, { context, overallWidth: width / s, overallHeight: height / s, partitionType, liningProperties, panelProperties: Array.from( { length: panels }, () => ( {} ) ), partOfProduct: shape } );

	}

	if ( ! representation ) throw bonsaiError( 'FAILED', `no body for the ${ filling.isA() }` );
	assignRepresentation( file, filling, representation );
	for ( const aspect of asEntities( shape.get( 'HasShapeAspects' ) ).filter( ( item ) => item.get( 'Name' ) === 'Glazing' ) ) {

		for ( const item of asEntities( aspect.get( 'ShapeRepresentations' ) ).flatMap( ( part ) => asEntities( part.get( 'Items' ) ) ) ) assignItemStyle( file, item, glassStyle( file ) );

	}

}

function glassStyle( file: File ): EntityInstance {

	const found = file.byType( 'IfcSurfaceStyle' ).find( ( item ) => item.get( 'Name' ) === 'Glazing' );
	if ( found ) return found;
	const style = addStyle( file, { name: 'Glazing' } );
	addSurfaceStyle( file, style, { ifcClass: 'IfcSurfaceStyleShading', attributes: { SurfaceColour: { Name: null, Red: 0.62, Green: 0.78, Blue: 0.88 }, Transparency: 0.6 } } );
	return style;

}

/** The box of an opening, 50 mm past both faces of the wall, from util.shape_builder. */
function openingShape( file: File, opening: EntityInstance, width: number, height: number, depth: number ): void {

	const s = unitOf( file );
	const builder = new ShapeBuilder( file );
	const rectangle = builder.rectangle( { size: [ width / s, ( depth + 0.1 ) / s ], position: [ 0, - 0.05 / s ] } );
	reshape( file, opening, [ builder.getRepresentation( contexts( file ).body, [ builder.extrude( rectangle, { magnitude: height / s } ) ] ) ] );

}

/** Places the opening and its filling at `offset` metres along the wall, and gives them the shape of the type. */
function placeFilling( file: File, wall: EntityInstance, opening: EntityInstance, filling: EntityInstance, offset: number ): string[] {

	const type = getType( filling );
	const info = type ? openingInfo( file, type ) : null;
	if ( ! info ) return [];
	const depth = thicknessOf( file, getType( wall ) );
	const axis = axisOf( file, wall );
	const matrix = frame( apply( axis.matrix, [ offset, - depth / 2, info.sill ] ), column( axis.matrix, 0 ) );
	place( file, opening, matrix );
	openingShape( file, opening, info.width, info.height, depth );
	place( file, filling, matrix );
	fillingShape( file, filling, info, depth );
	const s = unitOf( file );
	filling.set( 'OverallWidth', info.width / s );
	filling.set( 'OverallHeight', info.height / s );
	return [ asString( wall.get( 'GlobalId' ) ), asString( filling.get( 'GlobalId' ) ) ];

}

/**
 * Puts a door or a window of a type in a wall, `offset` metres from the
 * start of the wall (to the left side of the door): an opening element in
 * the wall, and the door or window in the opening.
 */
export function addFilling( file: File, { type, wall, offset }: { type: string, wall: string, offset: number } ): AuthorEdit {

	const fillingType = typeOfClass( file, type, [ 'IfcDoorType', 'IfcWindowType' ] );
	const host = byGuid( file, wall, 'wall' );
	if ( ! host.isA( 'IfcWall' ) ) throw bonsaiError( 'INVALID_ARGUMENT', 'doors and windows go in walls' );
	const storey = getContainer( host ) ?? storeyOf( file );
	const opening = createEntity( file, { ifcClass: 'IfcOpeningElement', name: 'Opening', predefinedType: 'OPENING' } );
	const filling = newElement( file, fillingType.isA( 'IfcDoorType' ) ? 'IfcDoor' : 'IfcWindow', fillingType, storey );
	addFeature( file, opening, host );
	addFillingRelation( file, opening, filling );
	const changed = placeFilling( file, host, opening, filling, offset );
	return edit( asString( filling.get( 'GlobalId' ) ), changed );

}

const addFillingRelation = ( file: File, opening: EntityInstance, element: EntityInstance ): void => void apiAddFilling( file, opening, element );

/** Moves a door or a window along its wall, to `offset` metres from the start of the wall. */
export function moveFilling( file: File, guid: string, offset: number ): AuthorEdit {

	const filling = byGuid( file, guid, 'door or window' );
	const opening = asEntity( asEntities( filling.get( 'FillsVoids' ) )[ 0 ]?.get( 'RelatingOpeningElement' ) );
	const wall = asEntity( asEntities( opening?.get( 'VoidsElements' ) )[ 0 ]?.get( 'RelatingBuildingElement' ) );
	if ( ! opening || ! wall ) throw bonsaiError( 'INVALID_ARGUMENT', 'the door or window is in no wall' );
	return edit( null, placeFilling( file, wall, opening, filling, offset ) );

}

// ALL ELEMENTS

/** The shape of an element again, from its type: the GlobalIds of the elements that changed. */
function regenerate( file: File, element: EntityInstance ): string[] {

	const guid = asString( element.get( 'GlobalId' ) );
	if ( element.isA( 'IfcWall' ) ) return editWall( file, guid, {} ).changed;
	if ( element.isA( 'IfcSlab' ) ) {

		const storey = getContainer( element );
		slabShape( file, element, outlineOf( file, element ), storey ? elevationOf( file, storey ) : 0 );
		return [ guid ];

	}

	if ( element.isA( 'IfcColumn' ) ) {

		profileShape( file, element, axisOf( file, element ).height );
		return [ guid ];

	}

	if ( element.isA( 'IfcBeam' ) || element.isA( 'IfcMember' ) ) {

		const { start, end } = axisOf( file, element );
		profileShape( file, element, beamPlacement( file, element, start, end ) );
		return [ guid ];

	}

	if ( element.isA( 'IfcDoor' ) || element.isA( 'IfcWindow' ) ) {

		const opening = asEntity( asEntities( element.get( 'FillsVoids' ) )[ 0 ]?.get( 'RelatingOpeningElement' ) );
		const wall = asEntity( asEntities( opening?.get( 'VoidsElements' ) )[ 0 ]?.get( 'RelatingBuildingElement' ) );
		if ( opening && wall ) return placeFilling( file, wall, opening, element, offsetIn( axisOf( file, wall ), opening ) );

	}

	return [];

}

/** An element as the inspector shows it. */
export function readElement( file: File, guid: string ): AuthoredElement {

	const element = byGuid( file, guid );
	const type = getType( element );
	const storey = getContainer( element );
	const result: AuthoredElement = {
		guid,
		ifcClass: element.isA(),
		name: asString( element.get( 'Name' ) ),
		type: type ? asString( type.get( 'GlobalId' ) ) : null,
		storey: storey ? asString( storey.get( 'GlobalId' ) ) : null,
	};
	const elevation = storey ? elevationOf( file, storey ) : 0;
	const round = ( v: number ): number => Math.round( v * 1e6 ) / 1e6;
	const plan = ( p: Vec3 ): Vec2 => [ round( p[ 0 ] ), round( p[ 1 ] ) ];
	if ( element.isA( 'IfcWall' ) ) {

		const axis = axisOf( file, element );
		Object.assign( result, { start: plan( axis.start ), end: plan( axis.end ), height: round( axis.height ) } );

	} else if ( element.isA( 'IfcBeam' ) || element.isA( 'IfcMember' ) ) {

		const axis = axisOf( file, element );
		const half = type ? profileDepth( profileInfo( file, setOf( type ) ) ) / 2 : 0;
		Object.assign( result, { start: plan( axis.start ), end: plan( axis.end ), height: round( axis.start[ 2 ] - elevation + half ) } );

	} else if ( element.isA( 'IfcColumn' ) ) {

		const axis = axisOf( file, element );
		Object.assign( result, { at: plan( axis.start ), height: round( axis.height ) } );

	} else if ( element.isA( 'IfcSlab' ) ) {

		result.outline = outlineOf( file, element ).map( ( p ) => [ round( p[ 0 ] ), round( p[ 1 ] ) ] as Vec2 );

	} else if ( element.isA( 'IfcDoor' ) || element.isA( 'IfcWindow' ) ) {

		const opening = asEntity( asEntities( element.get( 'FillsVoids' ) )[ 0 ]?.get( 'RelatingOpeningElement' ) );
		const wall = asEntity( asEntities( opening?.get( 'VoidsElements' ) )[ 0 ]?.get( 'RelatingBuildingElement' ) );
		if ( opening && wall ) Object.assign( result, { wall: asString( wall.get( 'GlobalId' ) ), offset: round( offsetIn( axisOf( file, wall ), opening ) ) } );

	}

	return result;

}

/** Gives an element another type of the same kind: its shape follows the new type. */
export function setElementType( file: File, guid: string, typeGuid: string ): AuthorEdit {

	const element = byGuid( file, guid );
	const type = byGuid( file, typeGuid, 'type' );
	const current = getType( element );
	if ( current && current.isA() !== type.isA() ) throw bonsaiError( 'INVALID_ARGUMENT', `a ${ element.isA() } takes a ${ current.isA() }, not a ${ type.isA() }` );
	assignType( file, [ element ], type );
	element.set( 'Name', asString( type.get( 'Name' ) ) );
	return edit( null, regenerate( file, element ) );

}

/** Changes the height of a wall or a column, or the height of a beam above its storey. */
export function setHeight( file: File, guid: string, height: number ): AuthorEdit {

	const element = byGuid( file, guid );
	if ( element.isA( 'IfcWall' ) ) return editWall( file, guid, { height } );
	if ( element.isA( 'IfcColumn' ) ) {

		profileShape( file, element, height );
		return edit( null, [ guid ] );

	}

	if ( element.isA( 'IfcBeam' ) || element.isA( 'IfcMember' ) ) {

		const info = readElement( file, guid );
		const storey = getContainer( element );
		const type = getType( element );
		const z = ( storey ? elevationOf( file, storey ) : 0 ) + height - ( type ? profileDepth( profileInfo( file, setOf( type ) ) ) : 0 ) / 2;
		profileShape( file, element, beamPlacement( file, element, [ info.start![ 0 ], info.start![ 1 ], z ], [ info.end![ 0 ], info.end![ 1 ], z ] ) );
		return edit( null, [ guid ] );

	}

	throw bonsaiError( 'INVALID_ARGUMENT', `a ${ element.isA() } has no height to set` );

}

/** Removes an element; a wall goes with its openings, doors and windows. */
export function removeElement( file: File, guid: string ): AuthorEdit {

	const element = byGuid( file, guid );
	const removed = [ guid ];
	const changed: string[] = [];
	if ( element.isA( 'IfcWall' ) ) {

		for ( const { opening, filling } of fillingsOf( element ) ) {

			if ( filling ) {

				removed.push( asString( filling.get( 'GlobalId' ) ) );
				removeProduct( file, filling );

			}

			removeProduct( file, opening );

		}

	}

	if ( element.isA( 'IfcDoor' ) || element.isA( 'IfcWindow' ) ) {

		const opening = asEntity( asEntities( element.get( 'FillsVoids' ) )[ 0 ]?.get( 'RelatingOpeningElement' ) );
		const wall = asEntity( asEntities( opening?.get( 'VoidsElements' ) )[ 0 ]?.get( 'RelatingBuildingElement' ) );
		if ( opening ) removeProduct( file, opening );
		if ( wall ) changed.push( asString( wall.get( 'GlobalId' ) ) );

	}

	removeProduct( file, element );
	return edit( null, changed, removed );

}

/** The elements of a material: what changes colour when the material does. */
function elementsOfMaterial( file: File, material: EntityInstance ): string[] {

	const sets = new Set<number>();
	for ( const name of [ 'IfcMaterialLayer', 'IfcMaterialProfile', 'IfcMaterialConstituent' ] ) {

		for ( const item of file.byType( name ) ) {

			if ( asEntity( item.get( 'Material' ) )?.id() !== material.id() ) continue;
			for ( const parent of file.getInverse( item ) ) sets.add( parent.id() );

		}

	}

	return readTypes( file ).filter( ( type ) => {

		const set = setOf( file.byGuid( type.guid ) );
		return set && sets.has( set.id() );

	} ).flatMap( ( type ) => occurrences( file.byGuid( type.guid ) ) );

}
