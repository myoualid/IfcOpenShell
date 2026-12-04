// This file was generated with the assistance of an AI coding tool.
//
// The project: one record of plain data, and the functions that change it
// and follow it.
//
//   const project = createProject( engine );
//   update( project, ( draft ) => { draft.saved.render.background = '#fff'; } );
//   const off = subscribe( project, ( p ) => p.current.selection, ( ids ) => … );
//
// The value of `saved` and `current` is replaced on each change and never
// changed in place, so a reference is a snapshot: undo keeps references. A
// change copies only the parts it touches (./draft.ts).

import { blankCurrent } from './current.js';
import { produce } from './draft.js';
import { blankSaved } from './saved.js';
import type { Engine } from '../engine/types.js';
import type { Project, ProjectData, Saved } from './types.js';

/** With an engine, its viewer draws the project and follows it. */
export function createProject( engine: Engine | null = null ): Project {

	const project: Project = {
		saved: blankSaved(),
		current: blankCurrent(),
		revision: 0,
		engine,
		watchers: new Set(),
		listeners: new Map(),
		attached: new Map(),
	};
	engine?.attach( project );
	return project;

}

function notify( project: Project ): void {

	for ( const fn of [ ...project.watchers ] ) {

		try {

			fn();

		} catch ( error ) {

			console.error( '[bonsai] subscriber:', error );

		}

	}

}

/**
 * The recipe changes the draft, or returns a whole new { saved, current }.
 * Returns true when the project changed. A change of `saved` counts a
 * revision.
 */
export function update( project: Project, recipe: ( draft: ProjectData ) => ProjectData | void ): boolean {

	const base: ProjectData = { saved: project.saved, current: project.current };
	const next = produce( base, recipe );
	if ( next === base ) return false;
	if ( next.saved !== project.saved ) project.revision += 1;
	project.saved = next.saved;
	project.current = next.current;
	notify( project );
	return true;

}

/**
 * Replaces the whole saved branch, as open and undo do. Open gives the
 * revision.
 */
export function replaceSaved( project: Project, saved: Saved, { revision = project.revision + 1 }: { revision?: number } = {} ): void {

	project.revision = revision;
	project.saved = saved;
	notify( project );

}

/** Arrays compare item by item, so a selector may return [ a, b ]. */
export function same( a: unknown, b: unknown ): boolean {

	if ( a === b ) return true;
	if ( ! Array.isArray( a ) || ! Array.isArray( b ) || a.length !== b.length ) return false;
	return a.every( ( item, index ) => item === b[ index ] );

}

/** How subscribe() compares and when it first calls. */
export interface SubscribeOptions<T> {
	/**
	 * true when two values are the same; same() by default, which compares
	 * arrays and plain objects by their items
	 */
	equals?: ( a: T, b: T ) => boolean;
	/** call `fn` once now, with no previous value */
	immediate?: boolean;
}

/**
 * `selector( project )` picks a part; `fn( part, previous )` runs when it
 * changes. Returns the function that stops it.
 */
export function subscribe<T>( project: Project, selector: ( project: Project ) => T, fn: ( next: T, previous: T | undefined ) => void, { equals = same, immediate = false }: SubscribeOptions<T> = {} ): () => void {

	let current = selector( project );
	const check = (): void => {

		const next = selector( project );
		if ( equals( next, current ) ) return;
		const previous = current;
		current = next;
		fn( next, previous );

	};

	project.watchers.add( check );
	if ( immediate ) fn( current, undefined );
	return () => {

		project.watchers.delete( check );

	};

}

/**
 * Whether the project changed since the last save or open: its saved branch,
 * or the IFC file of a model.
 */
export function isDirty( project: Project ): boolean {

	const { lastSave, models } = project.current;
	return project.revision !== lastSave.revision || models.some( ( model ) => model.revision !== ( lastSave.models[ model.id ] ?? 0 ) );

}

/** What isDirty() compares with: the revision now, and each model's. */
export function markSaved( project: Project ): void {

	const models = Object.fromEntries( project.current.models.map( ( model ) => [ model.id, model.revision ] ) );
	update( project, ( draft ) => {

		draft.current.lastSave = { revision: project.revision, models };

	} );

}
