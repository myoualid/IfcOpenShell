// This file was generated with the assistance of an AI coding tool.
//
// A catalog entry: a domain function with a name, a label, its arguments
// and when it can run. Only callers that work by name need it: the ribbon,
// the terminal, an agent.
//
//   export const objectSetColor = defineOperation( {
//       id: 'object.setColor',
//       label: 'Set Color',
//       description: 'Paint objects with one colour.',
//       undoable: true,
//       params: { ids: p.ids().optional(), color: p.color() },
//       available: needsViewer,
//       run: ( project, { ids, color } ) => setColor( project, ids, color ),
//   } );

import type { Project } from '../project/index.js';
import type { Params, Values } from './params.js';

const ID = /^[a-z][a-zA-Z0-9]*\.[a-z][a-zA-Z0-9]*$/;

export interface Operation<P extends Params = Params, R = unknown> {
	// domain.verb, camelCase
	id: string;
	// unique among the operations
	label: string;
	description: string;
	// 'action' changes something; 'query' only reads
	kind: 'action' | 'query';
	// a run is one undo step, when undo is attached
	undoable: boolean;
	params: P;
	// true when it can run, or the reason it cannot
	available( project: Project ): true | string;
	run( project: Project, values: Values<P>, context: RunContext ): R | Promise<R>;
}

export interface RunContext {
	signal?: AbortSignal;
}

export type OperationSpec<P extends Params, R> = Pick<Operation<P, R>, 'id' | 'label' | 'run'> & Partial<Omit<Operation<P, R>, 'id' | 'label' | 'run'>> & { params?: P };

export function defineOperation<P extends Params = Record<string, never>, R = unknown>( spec: OperationSpec<P, R> ): Operation<P, R> {

	if ( ! ID.test( spec.id ) ) throw new TypeError( `defineOperation: "${ spec.id }" is not domain.verb in camelCase` );
	return Object.freeze( {
		description: '',
		kind: 'action',
		undoable: false,
		params: {} as P,
		available: (): true => true,
		...spec,
	} );

}

// What many operations ask.
export const needsViewer = ( project: Project ): true | string => ( project.engine?.alive && project.engine.viewer ? true : 'the viewer is not ready' );

export const needsEngine = ( project: Project ): true | string => ( project.engine?.alive ? true : 'the project has no engine' );
