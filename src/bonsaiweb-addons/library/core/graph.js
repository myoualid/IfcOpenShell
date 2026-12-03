// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later
//
// Small helpers over the entity graph: safe attribute reads, references that
// survive JSON, inverse lookups, and merging a copied entity into an
// existing one (contexts, materials and styles brought in with an asset).

import * as ElementUtil from 'ifcopenshell/util/element';

export const isEntity = ( value ) => !! value && typeof value === 'object' && typeof value.isA === 'function';

/** An attribute, or undefined when the class has no such attribute. */
export function attr( entity, name ) {

	try {

		return entity[ name ];

	} catch {

		return undefined;

	}

}

export function has( entity, name ) {

	try {

		return entity.getAttributeNames?.().includes( name ) ?? ( name in entity );

	} catch {

		return false;

	}

}

/** The value of a typed wrapper (IfcLabel, IfcLengthMeasure…) or the value itself. */
export function plain( value ) {

	if ( value == null ) return null;
	if ( isEntity( value ) ) {

		if ( value.id() === 0 ) {

			const info = value.getInfo?.();
			return info?.wrappedValue ?? info?.[ Object.keys( info ).find( ( k ) => k !== 'id' && k !== 'type' ) ] ?? null;

		}

		return ref( value );

	}

	if ( Array.isArray( value ) ) return value.map( plain );
	return value;

}

export function nameOf( entity ) {

	if ( ! entity ) return null;
	return attr( entity, 'Name' ) ?? attr( entity, 'ProfileName' ) ?? attr( entity, 'ContextIdentifier' ) ?? null;

}

/** JSON-safe reference: { id, type, name }. */
export function ref( entity ) {

	if ( ! entity ) return null;
	return { id: entity.id(), type: entity.isA(), name: nameOf( entity ) };

}

export function byId( file, id, ifcClass = null ) {

	if ( id == null ) return null;
	if ( isEntity( id ) ) return id;
	let entity;
	try {

		entity = file.byId( Number( id ) );

	} catch {

		return null;

	}

	if ( entity && ifcClass && ! entity.isA( ifcClass ) ) {

		throw new Error( `#${ id } is ${ entity.isA() }, not ${ ifcClass }` );

	}

	return entity;

}

export function need( file, id, ifcClass = null ) {

	const entity = byId( file, id, ifcClass );
	if ( ! entity ) throw new Error( `No ${ ifcClass ?? 'entity' } #${ id }` );
	return entity;

}

export function inverse( file, entity ) {

	return [ ...( file.getInverse( entity ) ?? [] ) ];

}

export function byType( file, ifcClass ) {

	try {

		return [ ...file.byType( ifcClass ) ];

	} catch {

		// The class does not exist in this schema.
		return [];

	}

}

/** Point every reference to `copy` at `existing`, then remove `copy`. */
export function mergeInto( file, copy, existing ) {

	if ( ! copy || ! existing || copy.id() === existing.id() ) return existing;
	for ( const user of inverse( file, copy ) ) ElementUtil.replaceAttribute( user, copy, existing );
	file.remove( copy );
	return existing;

}

/** Remove an entity and whatever only it referenced (ifcopenshell.util.element.remove_deep2). */
export function removeDeep( file, entity ) {

	ElementUtil.removeDeep2( file, entity );

}
