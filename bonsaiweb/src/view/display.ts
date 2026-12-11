// This file was generated with the assistance of an AI coding tool.
//
// What the viewport draws: overlays, section cuts, the render mode and its
// settings, and snapshots.

import { SNAPSHOT_SIZES } from '../engine/types.js';
import { viewerOf } from '../engine/access.js';
import { setFlag } from '../engine/reconcile.js';
import { whenSettled } from '../engine/engine.js';
import { update } from '../context/context.js';
import type { Context, Render } from '../context/types.js';
import { defineOperation, needsViewer } from '../context/operation.js';

/** How the viewer draws the models, as the render menu of BonsaiViewer names it. */
export type RenderMode = 'shaded' | 'shadedEdges' | 'technical' | 'clay' | 'xray';

/** What the viewport draws over the models: the keys given change. */
export interface Overlays {
	/** the ground grid */
	grid?: boolean;
	/** the axes at the false origin */
	originAxes?: boolean;
	/** the outline of the selected elements */
	selectionOutline?: boolean;
}

/**
 * Shows or hides what the viewport draws over the models. Only the keys given change.
 *
 * @param overlays - the grid, the origin axes and the selection outline: only the keys given change
 *
 * @example
 * ```ts
 * import { createContext, createEngine, loadModel, setOverlay } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * setOverlay( context, { grid: false, originAxes: true } );   // only the keys given change
 * ```
 *
 * @function
 */
export const setOverlay = /* @__PURE__ */ defineOperation( {
	id: 'setOverlay',
	label: 'Set Overlays',
	available: needsViewer,
	run: ( context: Context, { grid, originAxes, selectionOutline }: Overlays ): void => {

		const api = viewerOf( context );
		if ( typeof grid === 'boolean' ) api.setGridVisible( grid );
		if ( typeof originAxes === 'boolean' ) api.setOriginAxesVisible( originAxes );
		if ( typeof selectionOutline === 'boolean' ) api.setSelectionOutline( selectionOutline );

	},
} );

/** What setClipping() changes: the section tool and its cuts. */
export interface Clipping {
	/** the section tool on or off */
	enabled?: boolean;
	/**
	 * the section planes, in the form the viewer gives them; [] removes every
	 * plane
	 */
	planes?: unknown[];
}

/**
 * Turns the section tool on or off, and sets or removes the cuts. Only the keys given change.
 *
 * @param clipping - the section tool and the cuts: only the keys given change
 *
 * @example
 * ```ts
 * import { createContext, createEngine, loadModel, setClipping } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * setClipping( context, { enabled: true } );   // the user can now drag a section plane
 * setClipping( context, { planes: [] } );      // remove every cut
 * ```
 *
 * @function
 */
export const setClipping = /* @__PURE__ */ defineOperation( {
	id: 'setClipping',
	label: 'Set Clipping',
	available: needsViewer,
	run: ( context: Context, { enabled, planes }: Clipping ): void => {

		const api = viewerOf( context );
		setFlag( enabled, () => api.sectionActive(), () => api.toggleSection() );
		if ( planes && ! planes.length ) api.clearSection();
		else if ( planes ) api.setSectionPlanes( planes );

	},
} );

/** The settings groups of the viewer that setShading() merges, by the name of their getter. */
const GROUPS = {
	shading: 'getShading',
	edges: 'getEdges',
	ambientOcclusion: 'getAmbientOcclusion',
	sky: 'getSky',
	ground: 'getGround',
	shadows: 'getShadows',
	sectionCapStyle: 'getSectionCapStyle',
} as const;

type Group = keyof typeof GROUPS;

/** The groups that a render mode sets to its own look. */
const MODE_GROUPS: readonly Group[] = [ 'shading', 'edges', 'ambientOcclusion' ];

/** What setShading() changes: the render mode and its settings. */
export interface Shading {
	/** the style; it sets shading, edges and ambient occlusion to its own look */
	mode?: RenderMode;
	/** partial settings, merged into the saved ones: surface, light, tone map, smooth normals */
	shading?: Record<string, unknown>;
	edges?: Record<string, unknown>;
	ambientOcclusion?: Record<string, unknown>;
	/** the sky gradient behind the models */
	sky?: Record<string, unknown>;
	/** the ground plane that catches the shadows */
	ground?: Record<string, unknown>;
	shadows?: Record<string, unknown>;
	/** order-independent transparency for overlapping translucent layers */
	transparency?: boolean;
	/** hide the back faces of closed solids */
	backfaceCulling?: boolean;
	/** fill the cut of a section plane */
	sectionCaps?: boolean;
	/** the hatch and outline of the section caps */
	sectionCapStyle?: Record<string, unknown>;
	/** x-ray display, for this page only */
	xray?: boolean;
}

/**
 * Sets the render mode and changes its settings. Only the keys given change.
 * A new mode drops the saved shading, edges and ambient occlusion, so the look
 * of the mode shows; give them in the same call to change them on top of it.
 * The context saves all the settings except x-ray.
 *
 * @param shading - the render mode and its settings: only the keys given change
 *
 * @example
 * ```ts
 * import { createContext, createEngine, loadModel, setShading } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * await setShading( context, { mode: 'technical' } );   // shaded, shadedEdges, technical, clay or xray
 * await setShading( context, { shadows: { enabled: true, strength: 0.6 } } );
 * await setShading( context, { xray: true } );          // for this page only: not saved
 * ```
 *
 * @function
 */
export const setShading = /* @__PURE__ */ defineOperation( {
	id: 'setShading',
	label: 'Set Shading',
	undoable: true,
	available: needsViewer,
	run: async ( context: Context, { mode, xray, transparency, backfaceCulling, sectionCaps, ...groups }: Shading ): Promise<void> => {

		const api = viewerOf( context );
		setFlag( xray, () => api.xrayActive(), () => api.toggleXray() );
		const render = context.render;
		const changes: Partial<Render> = {};
		if ( mode !== undefined && mode !== render.mode ) {

			changes.mode = mode;
			for ( const group of MODE_GROUPS ) changes[ group ] = null;

		}

		for ( const [ group, getter ] of Object.entries( GROUPS ) as Array<[ Group, ( typeof GROUPS )[ Group ] ]> ) {

			const given = groups[ group ];
			if ( ! given ) continue;
			const saved = ( group in changes ? changes[ group ] : render[ group ] ) as Record<string, unknown> | null;
			// after a new mode, the viewer has the look of the old one: the new look comes once the mode is applied
			changes[ group ] = { ...( saved ?? ( changes.mode ? {} : api[ getter ]() ) ), ...given };

		}

		if ( transparency !== undefined ) changes.transparency = transparency;
		if ( backfaceCulling !== undefined ) changes.backfaceCulling = backfaceCulling;
		if ( sectionCaps !== undefined ) changes.sectionCaps = sectionCaps;
		if ( ! Object.keys( changes ).length ) return;
		update( context, ( draft ) => {

			Object.assign( draft.render, changes );

		} );
		await whenSettled( context.engine! );

	},
} );

/**
 * The size and the background of a snapshot. A key that is not given comes from
 * the preferences.
 */
export interface SnapshotOptions {
	width?: number;
	height?: number;
	scale?: number;
	transparent?: boolean;
	/** #rrggbb */
	background?: string;
	/** image MIME type */
	type?: string;
	quality?: number;
}

/**
 * Renders the current view to an image, offscreen. With no options, it uses the
 * size and the background of the preferences.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, download, loadModel, snapshot } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * const image = await snapshot( context, { width: 1920, height: 1080, transparent: true } );
 * download( image, 'view.png' );
 * ```
 *
 * @function
 */
export const snapshot = /* @__PURE__ */ defineOperation( {
	id: 'snapshot',
	label: 'Snapshot',
	available: needsViewer,
	run: ( context: Context, options?: SnapshotOptions ): Promise<Blob> => {

		const api = viewerOf( context );
		const { size, transparent } = context.snapshot;
		return api.snapshot( options ? { ...options } : { ...SNAPSHOT_SIZES[ size ], transparent } );

	},
} );
