// This file was generated with the assistance of an AI coding tool.

import type { Point2 } from 'ui-kit';
import type { App, Tool } from '../core/feature.js';

export interface Drawing { points: readonly Point2[]; to: Point2 | null }

const NEAR = 0.3; // metres: a click this near to the first point closes the outline

/** Clicks make the corners of an outline, and a click on the first one closes it. For slabs. */
export const outlineTool = ( id: string, finish: ( app: App, outline: readonly Point2[] ) => unknown ): Tool<Drawing, readonly Point2[]> => ( {
	id,
	start: { points: [], to: null },
	next( { points }, { type, at } ) {

		if ( type === 'move' ) return { state: { points, to: points.length ? at : null } };
		const [ first ] = points;
		if ( points.length > 2 && Math.hypot( at[ 0 ] - first[ 0 ], at[ 1 ] - first[ 1 ] ) < NEAR ) return { state: { points: [], to: null }, done: points };
		return { state: { points: [ ...points, at ], to: at } };

	},
	line: ( { points, to } ) => to ? [ ...points, to, ...points.length > 1 ? [ points[ 0 ] ] : [] ] : points,
	say: ( { points } ) => points.length < 3 ? 'Click the corners' : 'Click the first corner to close it',
	finish,
} );
