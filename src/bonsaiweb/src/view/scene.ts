// This file was generated with the assistance of an AI coding tool.
//
// The scene settings: the background and fog, the length unit and the false
// origin of a project. All saved; the viewer follows.
//
//   await setWorld( project, { background: '#202020' } );
//   await setUnits( project, { name: 'METRE', prefix: 'MILLI' } );
//   await setGeoreference( project, { xyz: [ 1000, 2000, 0 ], rzDeg: 0 } );

import { whenSettled } from '../engine/engine.js';
import { update } from '../project/project.js';
import { vec3 } from '../project/saved.js';
import type { FalseOrigin, Project, Unit } from '../project/types.js';

const done = ( project: Project ): Promise<void> => ( project.engine ? whenSettled( project.engine ) : Promise.resolve() );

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
 */
export async function setBackground( project: Project, { background, fog }: Background ): Promise<{ background: string | null, fog: Record<string, unknown> | null }> {

	const render = project.saved.render;
	const api = project.engine?.viewer;
	const savedFog = render.fog as Record<string, unknown> | null;
	const nextFog = fog ? { enabled: api?.fogVisible() ?? false, ...( savedFog ?? api?.fog() ?? {} ), ...fog } : savedFog;
	const nextBackground = background ?? render.background;
	update( project, ( draft ) => {

		if ( background !== undefined ) draft.saved.render.background = nextBackground;
		if ( fog ) draft.saved.render.fog = nextFog;

	} );
	await done( project );
	return { background: nextBackground, fog: nextFog };

}

/** The IFC length unit of the federation: { name: 'METRE', prefix: 'MILLI' }. */
export async function setUnits( project: Project, length: Partial<Unit> ): Promise<void> {

	update( project, ( draft ) => {

		draft.saved.federation.unit = { name: length?.name || 'METRE', prefix: length?.prefix || '' };

	} );
	await done( project );

}

/** The false origin that large coordinates are drawn relative to. */
export async function setGeoreference( project: Project, origin: Partial<FalseOrigin> ): Promise<void> {

	update( project, ( draft ) => {

		draft.saved.federation.origin = { xyz: vec3( origin?.xyz ), rzDeg: Number( origin?.rzDeg ) || 0 };

	} );
	await done( project );

}
