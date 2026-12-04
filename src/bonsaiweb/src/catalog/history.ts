// This file was generated with the assistance of an AI coding tool.
//
// history.undo and history.redo: they call undo/ through the hooks it
// attaches to the project, so the catalog does not load it.

import { bonsaiError } from '../project/errors.js';
import type { Project, UndoHooks } from '../project/types.js';
import { defineOperation } from './operation.js';

const hooks = ( project: Project ): UndoHooks | undefined => project.attached.get( 'undo' ) as UndoHooks | undefined;

const attached = ( project: Project ): true | string => ( hooks( project ) ? true : 'undo is not attached' );

function move( project: Project, direction: 'undo' | 'redo' ): { label: string } {

	const label = hooks( project )![ direction ]();
	if ( label === null ) throw bonsaiError( 'NOT_ALLOWED', `nothing to ${ direction }` );
	return { label };

}

export default [
	defineOperation( {
		id: 'history.undo',
		label: 'Undo',
		description: 'Undo the last step. Returns { label } of the step.',
		available: attached,
		run: ( project ) => move( project, 'undo' ),
	} ),
	defineOperation( {
		id: 'history.redo',
		label: 'Redo',
		description: 'Make the last undone step again. Returns { label } of the step.',
		available: attached,
		run: ( project ) => move( project, 'redo' ),
	} ),
];
