// This file was generated with the assistance of an AI coding tool.

import type { AttributeValueType, EntityInstance, File } from '../../core.js';
import { addPset, addQto, editQto } from '../../api/pset/index.js';
import { getPset } from '../../util/element.js';
import { asEntities, asEntity } from '../shared/values.js';

// PROPERTY VALUES

/** How a property holds its value: one value, one of a list, or a list. */
export type PropertyKind = 'single' | 'enum' | 'list';

const VALUES_ATTR = { enum: 'EnumerationValues', list: 'ListValues' } as const;

function propertyKind( property: EntityInstance ): PropertyKind | null {

	if ( property.isA( 'IfcPropertyEnumeratedValue' ) ) return 'enum';
	if ( property.isA( 'IfcPropertyListValue' ) ) return 'list';
	return property.isA( 'IfcPropertySingleValue' ) ? 'single' : null;

}

const asArray = ( value: AttributeValueType | undefined ): AttributeValueType[] => ( Array.isArray( value ) ? value : [] );

// IfcLabel for text, IfcBoolean, IfcInteger for whole numbers, else IfcReal.
function measureFor( value: unknown ): string {

	if ( typeof value === 'boolean' ) return 'IfcBoolean';
	if ( typeof value === 'number' ) return Number.isInteger( value ) ? 'IfcInteger' : 'IfcReal';
	return 'IfcLabel';

}

/** A property to write with setProperties(): its value, and the measure of a new one. */
export interface PropertySpec {
	value: unknown;
	/**
	 * the IFC type of the value of a new property, for example 'IfcIdentifier'
	 */
	type?: string;
	kind?: PropertyKind;
}

/** Writes the properties of a set on an element: adds the set when it is not there. @internal */
export function writePset( element: EntityInstance, name: string, properties: Record<string, unknown> ): EntityInstance {

	const file = element.file();
	if ( ! file ) throw new Error( 'writePset takes an entity of a file' );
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

/**
 * Writes properties to a property set of an element or a type, and adds the
 * set when it is not there. A name that starts with Qto_ is a set of
 * quantities, such as Qto_CoveringBaseQuantities: the values are in the
 * units of the file.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { addType, addWall, setProperties } from 'ifcopenshell/toolkit/model';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * const type = addType( ifc, { ifcClass: 'IfcWallType', name: 'Wall 200', layers: [ { material: 'Block', thickness: 0.2 } ] } );
 * const wall = addWall( ifc, { type, start: [ 0, 0 ], end: [ 5, 0 ] } );
 * setProperties( ifc, wall, 'Pset_WallCommon', { Reference: 'W-01' } );
 * ```
 */
export function setProperties( file: File, product: EntityInstance, name: string, properties: Record<string, unknown> ): void {

	if ( ! name.startsWith( 'Qto_' ) ) {

		writePset( product, name, properties );
		return;

	}

	const existing = getPset( product, name, { qtosOnly: true } ) as { id?: number } | null;
	const qto = existing?.id ? file.byId( existing.id ) : addQto( file, product, name );
	editQto( file, qto, { properties: properties as Record<string, number> } );

}
