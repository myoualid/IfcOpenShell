// This file was generated with the assistance of an AI coding tool.
//
// The preferences: the settings of the page, in project.current.
//
//   setPreferences( project, { navPreset: 'revit', snapshot: { size: 'hd' } } );

import { SNAPSHOT_SIZES } from '../engine/types.js';
import { viewerOf } from '../engine/access.js';
import { bonsaiError } from '../project/errors.js';
import { update } from '../project/project.js';
import type { Project } from '../project/types.js';

/** The mouse controls of the viewer: those of Blender, Rhino, Revit, or a web map. */
export type NavPreset = 'blender' | 'rhino' | 'revit' | 'web';

const NAV_PRESETS: readonly NavPreset[] = /* @__PURE__ */ Object.freeze( [ 'blender', 'rhino', 'revit', 'web' ] );


/** The preferences of the page: never saved in the project. */
export interface Preferences {
	/** which mouse buttons orbit, pan and select: the program whose controls to copy */
	navPreset?: NavPreset;
	/** what snapshot() uses without options: viewport is the size on screen */
	snapshot?: { size?: string, transparent?: boolean };
}

/** Changes the keys given. Returns the preferences now. */
export function setPreferences( project: Project, { navPreset, snapshot }: Preferences ): { navPreset: string | null, snapshot: { size: string, transparent: boolean } } {

	if ( navPreset !== undefined && ! NAV_PRESETS.includes( navPreset ) ) throw bonsaiError( 'INVALID_ARGUMENT', `unknown preset "${ String( navPreset ) }"` );
	const next = { ...project.current.snapshot, ...snapshot };
	if ( ! SNAPSHOT_SIZES[ next.size ] ) throw bonsaiError( 'INVALID_ARGUMENT', `unknown size "${ next.size }"` );
	if ( typeof next.transparent !== 'boolean' ) throw bonsaiError( 'INVALID_ARGUMENT', 'snapshot.transparent is true or false' );
	if ( navPreset !== undefined ) viewerOf( project ).setNavPreset( navPreset );
	update( project, ( draft ) => {

		if ( navPreset !== undefined ) draft.current.navPreset = navPreset;
		if ( snapshot ) draft.current.snapshot = next;

	} );
	return { navPreset: project.current.navPreset, snapshot: project.current.snapshot };

}
