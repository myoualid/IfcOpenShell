// This file was generated with the assistance of an AI coding tool.

import { type AttributeValueType, EntityInstance, type File, schemaByName } from '../../core.js';
import { calculateUnitScale } from '../../util/unit.js';
import { asEntities, asEntity } from '../shared/values.js';
import { findByGuid } from './types.js';

/** The inverses of a library entity that go with it, by the class that has them (append_asset's whitelist for types). */
const INVERSES: [ string, string[] ][] = [
	[ 'IfcObjectDefinition', [ 'HasAssociations' ]],
	[ 'IfcRepresentationItem', [ 'StyledByItem', 'LayerAssignment', 'LayerAssignments' ]],
	[ 'IfcRepresentation', [ 'LayerAssignments' ]],
	[ 'IfcProductDefinitionShape', [ 'HasShapeAspects' ]],
	[ 'IfcRepresentationMap', [ 'HasShapeAspects' ]],
];

/** The kind of a type of the schema: does it end in IfcLengthMeasure? */
interface AttributeType {
	asAggregationType(): { typeOfElement(): AttributeType } | null;
	asNamedType(): { declaredType(): Declaration } | null;
}

interface Declaration {
	name(): string;
	asTypeDeclaration(): { declaredType(): AttributeType } | null;
}

/** Whether a type of the schema is a length, as append_asset's is_length_measure: IfcLengthMeasure, a type of it, or a list of them. */
function isLength( type: AttributeType | null ): boolean {

	if ( ! type ) return false;
	const aggregation = type.asAggregationType();
	if ( aggregation ) return isLength( aggregation.typeOfElement() );
	const declared = type.asNamedType()?.declaredType();
	if ( ! declared ) return false;
	if ( declared.name() === 'IfcLengthMeasure' ) return true;
	return isLength( declared.asTypeDeclaration()?.declaredType() ?? null );

}

/** The names of the attributes of a class of a file that are lengths. */
function lengthAttributes( file: File, ifcClass: string, cache: Map<string, Set<string>> ): Set<string> {

	const known = cache.get( ifcClass );
	if ( known ) return known;
	const lengths = new Set<string>();
	const entity = ( schemaByName( file.schema() ) as unknown as { declarationByName( name: string ): { asEntity(): { attributeCount(): number, attributeByIndex( i: number ): { name(): string, typeOfAttribute(): AttributeType } } | null } } ).declarationByName( ifcClass ).asEntity();
	const count = entity?.attributeCount() ?? 0;
	for ( let i = 0; i < count; i ++ ) {

		const attribute = entity!.attributeByIndex( i );
		if ( isLength( attribute.typeOfAttribute() ) ) lengths.add( attribute.name() );

	}

	cache.set( ifcClass, lengths );
	return lengths;

}

/** The classes that the file uses again by their name, and the attribute of the name (as append_asset's get_existing_element). */
const BY_NAME: [ string, ( file: File ) => string ][] = [
	[ 'IfcProfileDef', () => 'ProfileName' ],
	[ 'IfcMaterial', () => 'Name' ],
	[ 'IfcPresentationStyle', () => 'Name' ],
	[ 'IfcApplication', () => 'ApplicationIdentifier' ],
	[ 'IfcOrganization', ( file ) => ( file.schema().toUpperCase() === 'IFC2X3' ? 'Id' : 'Identification' ) ],
	[ 'IfcPerson', ( file ) => ( file.schema().toUpperCase() === 'IFC2X3' ? 'Id' : 'Identification' ) ],
];

/** An attribute of an entity, or null when its class has no such attribute (as UserDefinedTargetView in IFC2X3). */
const attribute = ( element: EntityInstance, name: string ): AttributeValueType => element.attributes().includes( name ) ? element.get( name ) : null;

/** The kind of a representation context: its type, identifier and view, and the type of its parent. */
const contextKey = ( context: EntityInstance ): string => {

	const parent = asEntity( attribute( context, 'ParentContext' ) );
	return [ parent?.get( 'ContextType' ), context.get( 'ContextType' ), context.get( 'ContextIdentifier' ), attribute( context, 'TargetView' ), attribute( context, 'UserDefinedTargetView' ) ].map( ( value ) => String( value ?? '' ) ).join( '/' );

};

/** A copy of library entities into a file: what it copied, by the id in the library. */
interface Copy {
	file: File;
	library: File;
	/** library units to file units, as append_asset's conversion_factor */
	factor: number;
	copied: Map<number, EntityInstance>;
	/** the library entities that this copy made anew: their inverses go with them */
	created: Set<number>;
	lengths: Map<string, Set<string>>;
}

/** The type of a defined type of the file, such as IfcPositiveLengthMeasure, as an attribute type. */
function definedType( file: File, name: string ): AttributeType | null {

	try {

		const declaration = ( schemaByName( file.schema() ) as unknown as { declarationByName( name: string ): Declaration } ).declarationByName( name );
		return { asAggregationType: () => null, asNamedType: () => ( { declaredType: () => declaration } ) };

	} catch {

		return null;

	}

}

/** An entity of the file that the copy uses in place of a library entity. */
function existingOf( copy: Copy, element: EntityInstance ): EntityInstance | null {

	const { file, library } = copy;
	const guid = element.attributes().includes( 'GlobalId' ) ? String( element.get( 'GlobalId' ) ) : null;
	const existing = guid ? findByGuid( file, guid ) : null;
	if ( existing ) return existing;

	if ( element.isA( 'IfcGeometricRepresentationContext' ) ) {

		const key = contextKey( element );
		return file.byType( 'IfcGeometricRepresentationContext' ).find( ( context ) => contextKey( context ) === key ) ?? null;

	}

	for ( const [ ifcClass, nameOf ] of BY_NAME ) {

		if ( ! element.isA( ifcClass ) ) continue;
		const name = element.get( nameOf( library ) );
		if ( name === null ) return null;
		try {

			return file.byType( ifcClass ).find( ( item ) => item.get( nameOf( file ) ) === name ) ?? null;

		} catch {

			return null;

		}

	}

	return null;

}

/** A value of a library attribute for the file: entities copied, lengths converted. */
function valueOf( copy: Copy, value: unknown, length: boolean ): unknown {

	if ( Array.isArray( value ) ) return value.map( ( item ) => valueOf( copy, item, length ) );
	if ( value instanceof EntityInstance ) return addEntity( copy, value );
	if ( length && typeof value === 'number' ) return value * copy.factor;
	return value;

}

/**
 * The attributes of a library entity on its copy, by their names. A value
 * that the schema of the file does not take (an enumeration value of
 * another schema) stays empty. In a relation, the lists of objects keep
 * only those that this copy has.
 */
function copyAttributes( copy: Copy, element: EntityInstance, target: EntityInstance, relation: boolean ): void {

	const lengths = lengthAttributes( copy.file, element.isA(), copy.lengths );
	const names = new Set( target.attributes() );
	for ( const name of element.attributes() ) {

		if ( ! names.has( name ) ) continue;
		let value = element.get( name );
		if ( value === null ) continue;
		if ( relation && asEntities( value ).some( ( item ) => item.isA( 'IfcObjectDefinition' ) ) ) {

			value = asEntities( value ).filter( ( item ) => copy.copied.has( item.id() ) );

		}

		const converted = valueOf( copy, value, lengths.has( name ) );
		try {

			target.set( name, converted as never );

		} catch {

			// the schema of the file has no such value
		}

	}

}

/** An entity of the file for an entity of the library: one there already, or a copy. */
function addEntity( copy: Copy, element: EntityInstance ): EntityInstance {

	const { file } = copy;
	// a value of a select, such as IfcPositiveLengthMeasure( 0.35 ): it has no id
	if ( element.id() === 0 ) {

		const value = element.wrappedValue as unknown;
		const scaled = typeof value === 'number' && isLength( definedType( file, element.isA() ) ) ? value * copy.factor : value;
		return file.create( element.isA(), [ scaled as never ] );

	}

	const done = copy.copied.get( element.id() );
	if ( done ) return done;
	const existing = existingOf( copy, element );
	if ( existing ) {

		copy.copied.set( element.id(), existing );
		return existing;

	}

	let target: EntityInstance;
	try {

		target = file.create( element.isA() );

	} catch {

		throw new Error( `${ element.isA() } is not in the schema ${ file.schema() } of the file` );

	}

	copy.copied.set( element.id(), target );
	copy.created.add( element.id() );
	copyAttributes( copy, element, target, false );
	return target;

}

/** The inverses of the copied entities that go with them: each relation or style, with only the copied entities in its lists. */
function addInverses( copy: Copy ): void {

	for ( const id of [ ...copy.created ] ) {

		const element = copy.library.byId( id );
		for ( const [ ifcClass, names ] of INVERSES ) {

			if ( ! element.isA( ifcClass ) ) continue;
			for ( const name of names ) {

				if ( ! element.inverseAttributes().includes( name ) ) continue;
				for ( const inverse of element.inverse( name ) ) {

					if ( copy.copied.has( inverse.id() ) ) continue;
					// a relation or a style that points to copied entities: its other objects (such as other types of the library) stay out
					const target = copy.file.create( inverse.isA() );
					copy.copied.set( inverse.id(), target );
					copyAttributes( copy, inverse, target, true );

				}

			}

		}

	}

}

/**
 * Copies a type (an IfcTypeProduct, such as a door type or a title block
 * template) from another IFC file into a file, as IfcOpenShell's
 * append_asset does: its shapes, its property sets, its materials, its
 * styles. The two files can have different schemas and different length
 * units: the lengths go to the unit of the file. A type with the same
 * GlobalId in the file stays as it is; a material, a profile or a style with
 * the same name in the file is used again. Returns the type of the file.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { appendType } from 'ifcopenshell/toolkit/model';
 *
 * const ifc = open( await readFile( 'model.ifc' ) );
 * const library = open( await readFile( 'library.ifc' ) );
 * const doorType = library.byType( 'IfcDoorType' )[ 0 ]!;
 * console.log( appendType( ifc, library, doorType ).get( 'Name' ) );
 * await writeFile( 'model.ifc', ifc.toString() );
 * ```
 */
export function appendType( file: File, library: File, source: EntityInstance ): EntityInstance {

	const guid = String( source.get( 'GlobalId' ) );
	if ( ! source.isA( 'IfcTypeProduct' ) ) throw new Error( `${ guid } is a ${ source.isA() }, not a type` );
	const existing = findByGuid( file, guid );
	if ( existing ) return existing;

	const copy: Copy = { file, library, factor: calculateUnitScale( library ) / calculateUnitScale( file ), copied: new Map(), created: new Set(), lengths: new Map() };
	const type = addEntity( copy, source );
	addInverses( copy );
	return type;

}
