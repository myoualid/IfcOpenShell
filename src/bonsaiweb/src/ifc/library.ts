// This file was generated with the assistance of an AI coding tool.
//
// Types from another IFC file (a library), as IfcOpenShell's
// api.project.append_asset copies them. The TypeScript port of append_asset
// stops in its Usecase.file_add (the transpiler has no rule for its Python),
// so this file does what file_add does:
//
//   - each entity of the type is made again in the file, attribute by
//     attribute, by the names of its attributes: the two files can have
//     different schemas, as long as the classes are in both
//   - each length (IfcLengthMeasure, also in a list, a type such as
//     IfcPositiveLengthMeasure, or a select) goes from the unit of the
//     library to the unit of the file
//   - an entity is copied once; a material, a profile, a presentation style,
//     an application, an organisation or a person of the same name in the file
//     is used again; a representation context of the same kind in the file
//     is used again
//   - the inverses that append_asset keeps go with it: the associations of
//     the type (materials, documents, classifications), the styles and the
//     layers of the items, the shape aspects
//
// The native file.add() copies too, and converts lengths, but only between
// files of one schema; and it copies the contexts of the library as new
// ones.

import { schemaByName } from '@aeco-dev/ifcopenshell';
import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import { calculateUnitScale } from '@aeco-dev/ifcopenshell/util/unit';
import { bonsaiError } from '../context/errors.js';

/** The inverses of a library entity that go with it, by the class that has them (append_asset's whitelist for types). */
const INVERSES: Array<[ string, string[] ]> = [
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
const BY_NAME: Array<[ string, ( file: File ) => string ]> = [
	[ 'IfcProfileDef', () => 'ProfileName' ],
	[ 'IfcMaterial', () => 'Name' ],
	[ 'IfcPresentationStyle', () => 'Name' ],
	[ 'IfcApplication', () => 'ApplicationIdentifier' ],
	[ 'IfcOrganization', ( file ) => ( file.schema().toUpperCase() === 'IFC2X3' ? 'Id' : 'Identification' ) ],
	[ 'IfcPerson', ( file ) => ( file.schema().toUpperCase() === 'IFC2X3' ? 'Id' : 'Identification' ) ],
];

/** An attribute of an entity, or null when its class has no such attribute (as UserDefinedTargetView in IFC2X3). */
const attribute = ( element: EntityInstance, name: string ): unknown => element.attributes().includes( name ) ? element.get( name ) : null;

/** The kind of a representation context: its type, identifier and view, and the type of its parent. */
const contextKey = ( context: EntityInstance ): string => {

	const parent = attribute( context, 'ParentContext' ) as EntityInstance | null;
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
	if ( guid ) {

		try {

			return file.byGuid( guid );

		} catch {

			// not in the file
		}

	}

	if ( element.isA( 'IfcGeometricRepresentationContext' ) ) {

		const key = contextKey( element );
		return file.byType( 'IfcGeometricRepresentationContext' ).find( ( context ) => contextKey( context ) === key ) ?? null;

	}

	for ( const [ ifcClass, nameOf ] of BY_NAME ) {

		if ( ! element.isA( ifcClass ) ) continue;
		const name = element.get( nameOf( library ) );
		if ( name === null || name === undefined ) return null;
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
	if ( value && typeof value === 'object' && 'isA' in value ) return addEntity( copy, value as EntityInstance );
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
		if ( value === null || value === undefined ) continue;
		if ( relation && Array.isArray( value ) && value.some( ( item ) => item && typeof item === 'object' && 'isA' in item && ( item as EntityInstance ).isA( 'IfcObjectDefinition' ) ) ) {

			value = ( value as EntityInstance[] ).filter( ( item ) => copy.copied.has( item.id() ) );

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

		throw bonsaiError( 'INVALID_ARGUMENT', `${ element.isA() } is not in the schema ${ file.schema() } of the file` );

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
 * Copies a type of a library file into a file, with its shapes, its property
 * sets, its materials and its styles, as IfcOpenShell's append_asset does.
 * A type with the same GlobalId in the file stays as it is. Returns the type
 * of the file.
 */
export function appendType( file: File, library: File, guid: string ): EntityInstance {

	let source: EntityInstance;
	try {

		source = library.byGuid( guid );

	} catch {

		throw bonsaiError( 'NOT_FOUND', `no type ${ guid } in the library` );

	}

	if ( ! source.isA( 'IfcTypeProduct' ) ) throw bonsaiError( 'INVALID_ARGUMENT', `${ guid } is a ${ source.isA() }, not a type` );
	try {

		return file.byGuid( guid );

	} catch {

		// not in the file yet
	}

	const copy: Copy = { file, library, factor: calculateUnitScale( library ) / calculateUnitScale( file ), copied: new Map(), created: new Set(), lengths: new Map() };
	const type = addEntity( copy, source );
	addInverses( copy );
	return type;

}
