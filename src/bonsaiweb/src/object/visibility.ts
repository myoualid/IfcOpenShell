// This file was generated with the assistance of an AI coding tool.
//
// Which objects are visible, and their colours. The project keeps both by
// GlobalId (project.saved.objects); the viewer follows. Each function
// resolves once the change is on screen.
//
//   await setHidden( project, [ guid ] );
//   await isolate( project );                  // the selection
//   await setColor( project, ids, '#ff0000' );

import { guidsByModelOf, modelIds, targetsOf } from '../engine/access.js';
import { whenSettled } from '../engine/engine.js';
import type { Ids } from '../engine/access.js';
import { bonsaiError } from '../project/errors.js';
import { clearColors, isolateObjects, setAllObjectsVisible, setObjectsColor, setObjectsVisible } from '../project/saved.js';
import { update } from '../project/project.js';
import type { Project } from '../project/types.js';

const done = ( project: Project ): Promise<void> => ( project.engine ? whenSettled( project.engine ) : Promise.resolve() );

// The GlobalIds by model of the ids given, or of the selection.
async function guidsOf( project: Project, ids: Ids | undefined ): Promise<Map<string, string[]>> {

	const targets = targetsOf( project, ids );
	if ( ! targets.length ) throw bonsaiError( 'INVALID_ARGUMENT', 'no ids and nothing selected' );
	const guids = await guidsByModelOf( project, targets );
	if ( ! guids.size ) throw bonsaiError( 'NOT_FOUND', 'those objects belong to no model of the project' );
	return guids;

}

/** Hides objects, or shows them with hidden false. Without ids, the selection. */
export async function setHidden( project: Project, ids?: Ids, hidden = true ): Promise<void> {

	const guids = await guidsOf( project, ids );
	update( project, ( draft ) => setObjectsVisible( draft.saved, guids, ! hidden ) );
	await done( project );

}

/** Every object visible again. Models hidden in the project stay hidden. */
export async function showAll( project: Project ): Promise<void> {

	update( project, ( draft ) => setAllObjectsVisible( draft.saved, modelIds( project ), true ) );
	await done( project );

}

/** Hides every element of every model. One revision. */
export async function hideAll( project: Project ): Promise<void> {

	update( project, ( draft ) => setAllObjectsVisible( draft.saved, modelIds( project ), false ) );
	await done( project );

}

/** Hides everything except these objects. Without ids, the selection. */
export async function isolate( project: Project, ids?: Ids ): Promise<void> {

	const guids = await guidsOf( project, ids );
	update( project, ( draft ) => isolateObjects( draft.saved, modelIds( project ), guids ) );
	await done( project );

}

/** Paints objects with one colour (#rrggbb). Without ids, the selection. */
export async function setColor( project: Project, ids: Ids | undefined, color: string ): Promise<void> {

	const guids = await guidsOf( project, ids );
	update( project, ( draft ) => setObjectsColor( draft.saved, guids, color ) );
	await done( project );

}

/** Removes every colour setColor gave. */
export async function clearStyle( project: Project ): Promise<void> {

	update( project, ( draft ) => clearColors( draft.saved ) );
	await done( project );

}
