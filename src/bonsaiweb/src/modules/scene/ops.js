// This file was generated with the assistance of an AI coding tool.

// The scene.* operations.

import { ViewerOperation } from '../../core/viewer-operation.js';

// SCENE: saved

/**
 * @typedef {object} SceneSetWorldArgs
 * @property {Color} [background] #rrggbb
 * @property {object} [fog] The fog keys to change.
 * @property {boolean} [fog.enabled]
 * @property {string} [fog.mode]
 * @property {number} [fog.near]
 * @property {number} [fog.far]
 * @property {number} [fog.density]
 */
class SceneSetWorld extends ViewerOperation {

	static id = 'scene.setWorld';
	static label = 'Set World';
	static description = 'Set the viewport background and the fog. The fog changes only the keys given. Returns { background, fog }.';
	static undoable = true;

	/**
	 * @param {SceneSetWorldArgs} args
	 * @returns {Promise<{ background: string | null, fog: Record<string, unknown> | null }>} the background and the fog now
	 */
	async execute( { background, fog }, { tool, state } ) {

		const render = state.get().render;
		const nextFog = fog ? { enabled: tool.Viewer.api().fogVisible(), ...( render.fog ?? tool.Viewer.api().fog() ), ...fog } : render.fog;
		const nextBackground = background ?? render.background;
		state.update( ( draft ) => {

			if ( background !== undefined ) draft.render.background = nextBackground;
			if ( fog ) draft.render.fog = nextFog;

		} );
		await tool.Viewer.settled();
		return { background: nextBackground, fog: nextFog };

	}

}

/**
 * @typedef {object} SceneSetUnitsArgs
 * @property {object} length The IFC length unit.
 * @property {string} [length.name] for example METRE
 * @property {string} [length.prefix] for example MILLI, or empty
 */
class SceneSetUnits extends ViewerOperation {

	static id = 'scene.setUnits';
	static label = 'Set Units';
	static description = 'Set the length unit of the federation.';
	static undoable = true;

	/** @param {SceneSetUnitsArgs} args */
	async execute( { length }, { tool, state } ) {

		state.update( ( draft ) => {

			draft.project.unit = { name: length?.name || 'METRE', prefix: length?.prefix || '' };

		} );
		await tool.Viewer.settled();

	}

}

/**
 * @typedef {object} SceneSetGeoreferenceArgs
 * @property {object} origin The new false origin.
 * @property {number[]} [origin.xyz] [x, y, z]
 * @property {number} [origin.rzDeg] rotation about Z, in degrees
 */
class SceneSetGeoreference extends ViewerOperation {

	static id = 'scene.setGeoreference';
	static label = 'Set False Origin';
	static description = 'Move the false origin that large coordinates are drawn relative to.';
	static undoable = true;

	/** @param {SceneSetGeoreferenceArgs} args */
	async execute( { origin }, { tool, state } ) {

		const xyz = Array.isArray( origin?.xyz ) && origin.xyz.length === 3 ? origin.xyz.map( Number ) : [ 0, 0, 0 ];
		state.update( ( draft ) => {

			draft.project.origin = { xyz, rzDeg: Number( origin?.rzDeg ) || 0 };

		} );
		await tool.Viewer.settled();

	}

}

export default [ SceneSetWorld, SceneSetUnits, SceneSetGeoreference ];
