// This file was generated with the assistance of an AI coding tool.

import type { File } from 'ifcopenshell/core';
import { listStoreys } from 'ifcopenshell/toolkit/placement';
import { createHistory, type Step } from './history.js';
import { signal } from './signal.js';

/** Steps of undo that go together, such as all that one request to an AI did. */
export interface Group { name: string }

/** What BonsaiWeb knows of one open model. The file itself keeps the elements, and can take its steps back. */
export function createSession( file: File, name: string ) {

	const selection = signal<readonly string[]>( [] ); // GlobalIds: an undo can remove the element
	const storey = signal( listStoreys( file )[ 0 ]?.guid ?? '' ); // the lowest one; a bridge has none
	const change = signal<readonly string[]>( [] ); // what the last step changed: all that shows the file reads it
	const history = createHistory( file );
	const groups = new WeakMap<Step, Group>();
	const saved = signal<Step | undefined>( undefined ); // the last step that the person has in a file of their own
	let current: Group | null = null;
	const tell = ( steps: readonly Step[] ) => change.value = [ ...new Set( steps.flatMap( ( step ) => step.changed ) ) ];
	const groupOf = ( step: Step | undefined ) => step && groups.get( step );
	const names = ( steps: readonly Step[] ) => steps.filter( ( step, i ) => ! i || ! groupOf( step ) || groupOf( step ) !== groupOf( steps[ i - 1 ] ) ).map( ( step ) => groupOf( step )?.name ?? 'Edit' );
	/** The last step of a list, with the ones before it that belong to it. */
	const lastOf = ( steps: readonly Step[] ) => {

		const group = groupOf( steps.at( - 1 ) );
		let first = steps.length - 1;
		while ( group && first > 0 && groupOf( steps[ first - 1 ] ) === group ) first --;
		return steps.slice( Math.max( first, 0 ) );

	};

	return {
		file, name, selection, storey, change,

		/** The way BonsaiWeb changes the file: any code, as one step of undo with a name. */
		edit<T>( label: string, run: ( file: File ) => T ): T {

			const last = history.steps.at( - 1 );
			const result = history.edit( () => run( file ) );
			const step = history.steps.at( - 1 );
			if ( step && step !== last ) {

				groups.set( step, current ?? { name: label } );
				tell( [ step ] );

			}

			return result;

		},
		/** The steps that are made in here belong to one group: one undo takes all of them back. */
		together<T>( group: Group, run: () => T ): T {

			current = group;
			try {

				return run();

			} finally {

				current = null;

			}

		},
		undo(): void {

			const steps = lastOf( history.steps );
			for ( const _ of steps ) history.undo();
			if ( steps.length ) tell( steps );

		},
		redo(): void {

			const steps = lastOf( history.undone );
			for ( const _ of steps ) history.redo();
			if ( steps.length ) tell( steps );

		},
		/** Gives the file as text to `keep`. It counts as saved when that went well. */
		async save( keep: ( text: string ) => unknown ): Promise<void> {

			const last = history.steps.at( - 1 );
			await keep( file.toString() );
			saved.value = last;

		},
		get unsaved() { return change.value && history.steps.at( - 1 ) !== saved.value; },
		get steps() { return change.value && names( history.steps ); },
		get undone() { return change.value && names( history.undone ); },
	};

}

export type Session = ReturnType<typeof createSession>;

/** What a feature remembers while a file is open and that is not in the file, such as the clashes that it found. */
export function remember<T>( start: () => T ): ( session: Session ) => T {

	const all = new WeakMap<Session, T>();
	return ( session ) => {

		if ( ! all.has( session ) ) all.set( session, start() );
		return all.get( session )!;

	};

}
