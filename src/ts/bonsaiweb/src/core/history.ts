// This file was generated with the assistance of an AI coding tool.

import { schemaByName, type EntityInstance, type File, type Transaction } from 'ifcopenshell/core';

/** Runs any code as one step of undo, and gives what it returns. An error leaves no trace in the file. */
export function edit<T>( file: File, run: () => T ): T {

	if ( file.transaction ) return run(); // an edit inside an edit is part of the outer step
	file.beginTransaction();
	try {

		const result = run();
		if ( file.transaction!.operations.length ) file.endTransaction();
		else file.discardTransaction();
		return result;

	} catch ( error ) {

		file.discardTransaction();
		throw error;

	}

}

// What an entity of each class says something about. A change of a type goes to its occurrences, one of an opening to its wall.
const ABOUT: Record<string, string> = {
	IfcRelVoidsElement: 'RelatingBuildingElement',
	IfcRelAssociates: 'RelatedObjects',
	IfcRelDefinesByProperties: 'RelatedObjects',
	IfcRelDefinesByType: 'RelatedObjects',
	IfcStyledItem: 'Item',
	IfcMaterialDefinitionRepresentation: 'RepresentedMaterial',
};
const known = new WeakMap<Transaction, string[]>();

/** The GlobalIds of the elements, types and storeys that a step made, changed or removed. Ask before the first undo. */
export function changedElements( step: Transaction ): string[] {

	const { file, operations } = step;
	const before = known.get( step );
	if ( before ) return before;
	const guids = new Set<string>();
	const seen = new Set<number>();
	const get = ( id: number ) => {

		try {

			return file.byId( id );

		} catch {

			return null; // removed in the same step

		}

	};
	const schema = schemaByName( file.schemaIdentifier() )!;
	const isElement = ( name: string ) => schema.declarationByName( name )!.isA( 'IfcObjectDefinition' );
	const listOf = ( value: any ): any[] => value === null || value === undefined ? [] : Array.isArray( value ) ? value : [ value ];
	const aboutOf = ( entity: EntityInstance ) => ABOUT[ Object.keys( ABOUT ).find( ( name ) => entity.isA( name ) ) ?? '' ];
	const read = new Map<number, Map<number, EntityInstance>>(); // a relation can have thousands of targets: read them once
	const targetsOf = ( relation: EntityInstance, about: string ) => {

		const targets = read.get( relation.id() ) ?? new Map( listOf( ( relation as any )[ about ] ).map( ( target ) => [ target.id(), target ] ) );
		read.set( relation.id(), targets );
		return targets;

	};
	const visit = ( entity: EntityInstance | null ): void => {

		if ( ! entity || seen.has( entity.id() ) ) return;
		seen.add( entity.id() );
		if ( entity.isA( 'IfcObjectDefinition' ) ) guids.add( entity.GlobalId );
		for ( const user of file.getInverse( entity ) ) {

			const about = aboutOf( user );
			if ( ! about && ! user.isA( 'IfcRelationship' ) ) visit( user );
			if ( about && ! targetsOf( user, about ).has( entity.id() ) ) targetsOf( user, about ).forEach( visit );

		}

	};
	const idsOf = ( value: any ) => listOf( value ).map( ( item ) => item?.id ).filter( Boolean );
	for ( const operation of operations ) {

		if ( operation.action === 'edit' ) {

			const entity = get( operation.id );
			const about = entity && aboutOf( entity );
			if ( ! about ) visit( entity );
			else {

				const [ old, next ] = [ operation.old, operation.new ].map( idsOf );
				const isTarget = entity.attributeName( operation.index ) === about;
				const ids = isTarget ? [ ...old.filter( ( id ) => ! next.includes( id ) ), ...next.filter( ( id ) => ! old.includes( id ) ) ] : [ ...targetsOf( entity, about ).keys() ];
				ids.forEach( ( id ) => visit( get( id ) ) );

			}

		} else {

			if ( operation.action === 'delete' && isElement( operation.value.type ) ) guids.add( operation.value.GlobalId as string );
			if ( operation.action !== 'create' ) operation.inverses.forEach( ( _, id ) => visit( get( id ) ) );
			if ( operation.action === 'create' ) visit( get( operation.value.id ) );
			if ( operation.action !== 'batch_delete' ) for ( const name of Object.values( ABOUT ) ) idsOf( operation.value[ name ] ).forEach( ( id ) => visit( get( id ) ) );

		}

	}

	const result = [ ...guids ];
	known.set( step, result );
	return result;

}
