// This file was generated with the assistance of an AI coding tool.
//
// The scene settings: the background and fog, the length unit and the false
// origin of a context. All saved; the viewer follows.

import { whenSettled } from '../engine/engine.js';
import { update } from '../context/context.js';
import { vec3 } from '../context/data.js';
import type { FalseOrigin, Context, Unit } from '../context/types.js';
import { defineOperation } from '../context/operation.js';

const done = ( context: Context ): Promise<void> => ( context.engine ? whenSettled( context.engine ) : Promise.resolve() );

/** What setBackground() changes: the colour behind the models and the fog. */
export interface Background {
	/** #rrggbb */
	background?: string;
	/** the fog keys to change: enabled, mode, near, far, density */
	fog?: Record<string, unknown>;
}

/**
 * Sets the background and the fog; the fog changes only the keys given.
 * Returns them as they are now.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, loadModel, setBackground } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * await setBackground( context, { background: '#202830' } );
 * await setBackground( context, { fog: { enabled: true, near: 10, far: 200 } } );   // the colour stays
 * ```
 *
 * @function
 */
export const setBackground = /* @__PURE__ */ defineOperation( {
	id: 'setBackground',
	label: 'Set Background',
	undoable: true,
	run: async ( context: Context, change: Background ): Promise<{ background: string | null, fog: Record<string, unknown> | null }> => {

		const { background, fog } = change;
		const render = context.render;
		const api = context.engine?.viewer;
		const savedFog = render.fog as Record<string, unknown> | null;
		const nextFog = fog ? { enabled: api?.fogVisible() ?? false, ...( savedFog ?? api?.fog() ?? {} ), ...fog } : savedFog;
		const nextBackground = background ?? render.background;
		update( context, ( draft ) => {

			if ( background !== undefined ) draft.render.background = nextBackground;
			if ( fog ) draft.render.fog = nextFog;

		} );
		await done( context );
		return { background: nextBackground, fog: nextFog };

	},
} );

/**
 * Sets the length unit of the federation, with IFC names: { name: 'METRE',
 * prefix: 'MILLI' }.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, loadModel, setUnits } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * await setUnits( context, { name: 'METRE', prefix: 'MILLI' } );   // lengths show in millimetres
 * ```
 *
 * @function
 */
export const setUnits = /* @__PURE__ */ defineOperation( {
	id: 'setUnits',
	label: 'Set Units',
	undoable: true,
	run: async ( context: Context, length: Partial<Unit> ): Promise<void> => {

		update( context, ( draft ) => {

			draft.federation.unit = { name: length?.name || 'METRE', prefix: length?.prefix || '' };

		} );
		await done( context );

	},
} );

/**
 * Sets the false origin of the federation. The viewer draws coordinates
 * relative to this point, so that large coordinates stay precise.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, loadModel, setGeoreference } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * // the false origin: map coordinates in metres, and a rotation about z
 * await setGeoreference( context, { xyz: [ 2600000, 1200000, 400 ], rzDeg: 12 } );
 * ```
 *
 * @function
 */
export const setGeoreference = /* @__PURE__ */ defineOperation( {
	id: 'setGeoreference',
	label: 'Set False Origin',
	undoable: true,
	run: async ( context: Context, origin: Partial<FalseOrigin> ): Promise<void> => {

		update( context, ( draft ) => {

			draft.federation.origin = { xyz: vec3( origin?.xyz ), rzDeg: Number( origin?.rzDeg ) || 0 };

		} );
		await done( context );

	},
} );
