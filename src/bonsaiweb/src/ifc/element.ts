// This file was generated with the assistance of an AI coding tool.
//
// What one IFC element is, for display, and its property sets. Functions of
// the entity they read; the relationship walks are ifcopenshell's
// (ifcopenshell.util.element).

import { addPset } from '@aeco-dev/ifcopenshell/api/pset';
import type { AttributeValueType, EntityInstance } from '@aeco-dev/ifcopenshell';
import { getContainer, getPredefinedType, getPsets, getType } from '@aeco-dev/ifcopenshell/util/element';
import { bonsaiError } from '../context/errors.js';
import { asEntities, asEntity, asString } from './values.js';

/** One row of a property table: a name and its value as text. */
export interface Row {
	key: string;
	value: string;
}

/** A titled table of rows: a property set, a quantity set. */
export interface RowSet {
	title: string;
	rows: Row[];
}

/** What describeElement() gives: an element as the properties panel shows it. */
export interface ElementDescription {
	entity: { entity_class: string, predefined_type: string };
	attributes: Row[];
	relationships: Row[];
	property_sets: RowSet[];
	quantity_sets: RowSet[];
}

/** What summarizeElement() gives: an element as text only. */
export interface ElementSummary {
	class: string;
	step: number;
	attrs: Record<string, string>;
	psets: string[];
}

/**
 * A value for one table cell. References, lists and IFC null are null, as
 * the C++ `format_scalar`.
 */
export function formatScalar( value: unknown ): string | null {

	if ( typeof value === 'string' ) return value;
	if ( typeof value === 'boolean' ) return value ? 'True' : 'False';
	if ( typeof value === 'number' || typeof value === 'bigint' ) return String( value );
	return null;

}

/**
 * The direct attributes with a text, number or boolean value, in
 * declaration order.
 */
export function attributesOf( entity: EntityInstance ): Row[] {

	const rows: Row[] = [];
	for ( const key of entity.attributes() ) {

		const value = formatScalar( entity.get( key ) );
		if ( value !== null ) rows.push( { key, value } );

	}

	return rows;

}

/** The Name of an entity, or its class when it has none. */
export const displayName = ( entity: EntityInstance ): string => asString( entity.get( 'Name' ) ) || entity.isA();

/** The storey an element is in, through its containers and aggregates. */
export function storeyOf( element: EntityInstance ): EntityInstance | null {

	for ( let container = getContainer( element ); container; container = getContainer( container ) ) {

		if ( container.isA( 'IfcBuildingStorey' ) ) return container;

	}

	return null;

}

// One cell per property. get_psets gives an enumerated or list value as a
// list: one value shows as itself, several joined. Its `id` key is the set's
// STEP id, not a property.
function formatValues( values: Record<string, unknown> ): Record<string, string> {

	const out: Record<string, string> = {};
	for ( const [ key, raw ] of Object.entries( values ) ) {

		if ( key === 'id' ) continue;
		const formatted = Array.isArray( raw ) ? raw.map( formatScalar ).filter( ( value ) => value !== null ).join( ', ' ) || null : formatScalar( raw );
		if ( formatted !== null ) out[ key ] = formatted;

	}

	return out;

}

/**
 * The property sets or the quantity sets of an element, as
 * util.element.get_psets gives them: the values of its type, with the values of
 * the occurrence in place of them where both have the property.
 */
export function psetsOf( element: EntityInstance, { psetsOnly = false, qtosOnly = false, shouldInherit = true } = {} ): Record<string, Record<string, string>> {

	const raw = getPsets( element, { psetsOnly, qtosOnly, shouldInherit } );
	return Object.fromEntries( Object.entries( raw ).map( ( [ name, values ] ) => [ name, formatValues( values ) ] ) );

}

const rowsOf = ( sets: Record<string, Record<string, string>> ): RowSet[] => Object.entries( sets )
	.map( ( [ title, properties ] ) => ( { title, rows: Object.entries( properties ).map( ( [ key, value ] ) => ( { key, value } ) ) } ) )
	.filter( ( set ) => set.rows.length );

/**
 * Everything the properties panel shows of an element. Of its relations, it
 * reads only the type and the storey: to read all of them is too slow on large
 * models.
 */
export function describeElement( element: EntityInstance ): ElementDescription {

	const relationships: Row[] = [];
	const type = getType( element );
	if ( type && type.id() !== element.id() ) relationships.push( { key: 'Type', value: displayName( type ) } );
	const storey = storeyOf( element );
	if ( storey ) relationships.push( { key: 'Storey', value: displayName( storey ) } );
	return {
		entity: { entity_class: element.isA(), predefined_type: getPredefinedType( element ) || '' },
		attributes: attributesOf( element ),
		relationships,
		property_sets: rowsOf( psetsOf( element, { psetsOnly: true } ) ),
		quantity_sets: rowsOf( psetsOf( element, { qtosOnly: true } ) ),
	};

}

const definitionsOf = ( element: EntityInstance ): EntityInstance[] => element.attributes().includes( 'GlobalId' ) ? element.inverse( 'IsDefinedBy' ) : [];

/**
 * An element as text: its class, its STEP id, some attributes, and the names of
 * its first property sets.
 */
export function summarizeElement( element: EntityInstance ): ElementSummary {

	const attrs: Record<string, string> = {};
	for ( const name of [ 'Name', 'ObjectType', 'Tag', 'PredefinedType' ] ) {

		if ( ! element.attributes().includes( name ) ) continue;
		const value = asString( element.get( name ) );
		if ( value ) attrs[ name ] = value;

	}

	const psets = definitionsOf( element )
		.map( ( rel ) => asString( asEntity( rel.get( 'RelatingPropertyDefinition' ) )?.get( 'Name' ) ) )
		.filter( Boolean )
		.slice( 0, 6 );
	return { class: element.isA(), step: element.id(), attrs, psets };

}

// PROPERTY VALUES

/** How a property holds its value: one value, one of a list, or a list. */
export type PropertyKind = 'single' | 'enum' | 'list';

const VALUES_ATTR = { enum: 'EnumerationValues', list: 'ListValues' } as const;

function propertyKind( property: EntityInstance ): PropertyKind | null {

	if ( property.isA( 'IfcPropertyEnumeratedValue' ) ) return 'enum';
	if ( property.isA( 'IfcPropertyListValue' ) ) return 'list';
	return property.isA( 'IfcPropertySingleValue' ) ? 'single' : null;

}

function unwrap( value: AttributeValueType | undefined ): unknown {

	const entity = asEntity( value );
	if ( entity && entity.attributes().includes( 'wrappedValue' ) ) return entity.get( 'wrappedValue' );
	return value ?? null;

}

/**
 * The raw values of an occurrence's own property sets: { set: { property:
 * value | value[] } }. Enumerated and list properties are arrays.
 */
export function psetValues( element: EntityInstance ): Record<string, Record<string, unknown>> {

	const out: Record<string, Record<string, unknown>> = {};
	for ( const rel of definitionsOf( element ) ) {

		if ( ! rel.isA( 'IfcRelDefinesByProperties' ) ) continue;
		const pset = asEntity( rel.get( 'RelatingPropertyDefinition' ) );
		if ( ! pset?.isA( 'IfcPropertySet' ) ) continue;
		const values = out[ asString( pset.get( 'Name' ) ) ] ??= {};
		for ( const property of asEntities( pset.get( 'HasProperties' ) ) ) {

			const kind = propertyKind( property );
			const name = asString( property.get( 'Name' ) );
			if ( kind === 'single' ) values[ name ] = unwrap( property.get( 'NominalValue' ) );
			else if ( kind ) values[ name ] = ( asArray( property.get( VALUES_ATTR[ kind ] ) ) ).map( unwrap );

		}

	}

	return out;

}

const asArray = ( value: AttributeValueType | undefined ): AttributeValueType[] => ( Array.isArray( value ) ? value as AttributeValueType[] : [] );

// IfcLabel for text, IfcBoolean, IfcInteger for whole numbers, else IfcReal.
function measureFor( value: unknown ): string {

	if ( typeof value === 'boolean' ) return 'IfcBoolean';
	if ( typeof value === 'number' ) return Number.isInteger( value ) ? 'IfcInteger' : 'IfcReal';
	return 'IfcLabel';

}

/** A property to write with editPset(): its value, and the measure of a new one. */
export interface PropertySpec {
	value: unknown;
	/**
	 * the IFC type of the value of a new property, for example 'IfcIdentifier'
	 */
	type?: string;
	kind?: PropertyKind;
}

/**
 * Writes properties to one property set of an occurrence. When the set does not
 * exist, it adds it. Give each property its value, or { value, type, kind } to
 * choose the IFC type and the kind of a new property. An existing property
 * keeps its kind and its type. The value null removes the property. Call it in
 * a step(): the step records the change and marks the file edited.
 */
export function editPset( element: EntityInstance, name: string, properties: Record<string, unknown> ): EntityInstance {

	const file = element.file();
	if ( ! file ) throw bonsaiError( 'INVALID_ARGUMENT', 'editPset takes an entity of a file' );
	const pset = addPset( file, element, name );
	const existing = asEntities( pset.get( 'HasProperties' ) );
	for ( const [ key, spec ] of Object.entries( properties ) ) {

		const given: PropertySpec = spec !== null && typeof spec === 'object' && ! Array.isArray( spec ) ? spec as PropertySpec : { value: spec };
		const index = existing.findIndex( ( property ) => property.get( 'Name' ) === key );
		const property = existing[ index ];
		const value = given.value;
		if ( value == null || ( Array.isArray( value ) && ! value.length ) ) {

			if ( property ) {

				existing.splice( index, 1 );
				pset.set( 'HasProperties', existing );
				file.remove( property );

			}

			continue;

		}

		const kind = ( property && propertyKind( property ) ) || given.kind || ( Array.isArray( value ) ? 'list' : 'single' );
		const list: unknown[] = Array.isArray( value ) ? value : [ value ];
		const current = property ? asEntity( kind === 'single' ? property.get( 'NominalValue' ) : asArray( property.get( VALUES_ATTR[ kind ] ) )[ 0 ] ) : null;
		const type = given.type || current?.isA() || measureFor( list[ 0 ] );
		const wrap = ( item: unknown ): EntityInstance => file.create( type, [ item as AttributeValueType ] );
		if ( property ) {

			if ( kind === 'single' ) property.set( 'NominalValue', wrap( list[ 0 ] ) );
			else property.set( VALUES_ATTR[ kind ], list.map( wrap ) );
			continue;

		}

		existing.push( kind === 'single'
			? file.create( 'IfcPropertySingleValue', { Name: key, NominalValue: wrap( list[ 0 ] ) } )
			: file.create( kind === 'enum' ? 'IfcPropertyEnumeratedValue' : 'IfcPropertyListValue', { Name: key, [ VALUES_ATTR[ kind ] ]: list.map( wrap ) } ) );
		pset.set( 'HasProperties', existing );

	}

	return pset;

}
