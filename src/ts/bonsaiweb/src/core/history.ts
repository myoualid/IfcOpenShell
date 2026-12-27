// This file was generated with the assistance of an AI coding tool.

import type { EntityInstance, File } from 'ifcopenshell/core';

/** One step of undo: the GlobalIds of the elements, types and storeys that it made, changed or removed. */
export interface Step { readonly changed: readonly string[] }

/** The steps of undo of a file. The file can take them back itself, and this knows what they changed. */
export function createHistory( file: File ) {

	const steps: Step[] = []; // from the oldest to the newest
	const undone: Step[] = []; // the last one is the next to make again
	let running = false;
	return {
		steps: steps as readonly Step[],
		undone: undone as readonly Step[],

		/** Runs any code as one step of undo, and gives what it returns. An error leaves no trace in the file. */
		edit<T>( run: () => T ): T {

			if ( running ) return run(); // an edit inside an edit is part of the outer step
			file.beginTransaction();
			running = true;
			let result: T;
			try {

				result = run();

			} catch ( error ) {

				file.discardTransaction();
				throw error;

			} finally {

				running = false;

			}

			const isStep = file.transactionOperationCount() > 0;
			file.endTransaction();
			if ( isStep ) {

				steps.push( { changed: changedElements( file ) } );
				undone.length = 0;

			}

			return result;

		},
		undo: () => go( file.undo(), steps, undone ),
		redo: () => go( file.redo(), undone, steps ),
	};

	/** The file forgets its steps when something changes it outside of an edit. */
	function go( done: boolean, from: Step[], to: Step[] ): void {

		if ( done ) to.push( from.pop()! );
		else steps.length = undone.length = 0;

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

/** The GlobalIds of what the last step of a file made, changed or removed. It looks at the file before and after the step. */
function changedElements( file: File ): string[] {

	const guids = new Set<string>();
	const touched = file.transactionInstanceIds();
	const get = ( id: number ) => {

		try {

			return file.byId( id );

		} catch {

			return null; // made or removed in the step

		}

	};
	const listOf = ( value: any ): any[] => value === null || value === undefined ? [] : Array.isArray( value ) ? value : [ value ];
	const aboutOf = ( entity: EntityInstance ) => ABOUT[ Object.keys( ABOUT ).find( ( name ) => entity.isA( name ) ) ?? '' ];
	const targetsOf = ( relation: EntityInstance ): number[] => listOf( relation.get( aboutOf( relation )! ) ).map( ( target ) => target.id() );
	const restOf = ( relation: EntityInstance ) => JSON.stringify( relation.attributes().filter( ( name ) => name !== aboutOf( relation ) ).map( ( name ) => listOf( relation.get( name ) ).map( ( item ) => item?.id?.() ?? item ) ) );
	const relations = () => new Map( touched.flatMap( ( id ) => {

		const entity = get( id );
		return entity && aboutOf( entity ) ? [ [ id, { targets: targetsOf( entity ), rest: restOf( entity ) } ] as const ] : [];

	} ) );

	const after = relations();
	file.undo();
	const before = relations();
	const ids = new Set( touched.filter( ( id ) => ! before.has( id ) && ! after.has( id ) ) );
	for ( const id of new Set( [ ...before.keys(), ...after.keys() ] ) ) {

		const [ old, next ] = [ before.get( id ), after.get( id ) ];
		const [ had, has ] = [ old, next ].map( ( relation ) => new Set( relation?.targets ) );
		if ( old?.rest !== next?.rest ) ids.add( id );
		for ( const target of had.union( has ) ) if ( old?.rest !== next?.rest || ! had.has( target ) || ! has.has( target ) ) ids.add( target );

	}

	lookAt();
	file.redo();
	lookAt();
	return [ ...guids ];

	// Goes from what was touched to the elements that use it, in the file as it is now.
	function lookAt() {

		const isSeen = new Set<number>();
		const read = new Map<number, Set<number>>(); // a relation can have thousands of targets: read them once
		const visit = ( entity: EntityInstance | null ): void => {

			if ( ! entity || isSeen.has( entity.id() ) ) return;
			isSeen.add( entity.id() );
			if ( entity.isA( 'IfcObjectDefinition' ) ) guids.add( entity.GlobalId );
			for ( const user of file.getInverse( entity ) ) {

				if ( ! aboutOf( user ) ) {

					if ( ! user.isA( 'IfcRelationship' ) ) visit( user );
					continue;

				}

				const targets = read.get( user.id() ) ?? new Set( targetsOf( user ) );
				read.set( user.id(), targets );
				if ( ! targets.has( entity.id() ) ) targets.forEach( ( id ) => visit( get( id ) ) );

			}

		};
		ids.forEach( ( id ) => visit( get( id ) ) );

	}

}
