// This file was generated with the assistance of an AI coding tool.

import type { Point2 } from 'ui-kit';
import type { App, Tool } from '../core/feature.js';

export interface Drawing { from: Point2 | null; to: Point2 | null }
export interface Line { from: Point2; to: Point2 }

/** Two clicks make a line, and the next one starts at its end. For walls and beams. */
export const lineTool = ( id: string, finish: ( app: App, line: Line ) => unknown ): Tool<Drawing, Line> => ( {
	id,
	start: { from: null, to: null },
	next( state, { type, at } ) {

		if ( type === 'move' ) return { state: state.from ? { ...state, to: at } : state };
		return { state: { from: at, to: at }, ...( state.from && { done: { from: state.from, to: at } } ) };

	},
	line: ( { from, to } ) => from && to ? [ from, to ] : [],
	say: ( { from, to } ) => from && to ? `${ Math.hypot( to[ 0 ] - from[ 0 ], to[ 1 ] - from[ 1 ] ).toFixed( 2 ) } m` : 'Click where it starts',
	finish,
} );
