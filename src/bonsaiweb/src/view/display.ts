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

/** Shows or hides what the viewport draws over the models. Only the keys given change. */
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
	/** the cuts, as the viewer gives them; [] removes every cut */
	planes?: unknown[];
}

/** Turns the section tool on or off, and sets or removes the cuts. Only the keys given change. */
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

/** What setShading() changes: the render mode and its settings. */
export interface Shading {
	mode?: RenderMode;
	/** partial settings, merged into the saved ones */
	shading?: Record<string, unknown>;
	edges?: Record<string, unknown>;
	ambientOcclusion?: Record<string, unknown>;
	/** x-ray display, for this page only */
	xray?: boolean;
}

/**
 * Chooses how surfaces are drawn and changes their settings. Only the keys
 * given change. The context keeps all but x-ray.
 */
export const setShading = /* @__PURE__ */ defineOperation( {
	id: 'setShading',
	label: 'Set Shading',
	undoable: true,
	available: needsViewer,
	run: async ( context: Context, { mode, shading, edges, ambientOcclusion, xray }: Shading ): Promise<void> => {

		const api = viewerOf( context );
		setFlag( xray, () => api.xrayActive(), () => api.toggleXray() );
		const render = context.render;
		const changes: Partial<Render> = {};
		if ( mode !== undefined ) changes.mode = mode;
		const merge = ( saved: unknown, now: () => Record<string, unknown>, given: Record<string, unknown> ) => ( { ...( ( saved as Record<string, unknown> | null ) ?? now() ), ...given } );
		if ( shading ) changes.shading = merge( render.shading, () => api.getShading(), shading );
		if ( edges ) changes.edges = merge( render.edges, () => api.getEdges(), edges );
		if ( ambientOcclusion ) changes.ambientOcclusion = merge( render.ambientOcclusion, () => api.getAmbientOcclusion(), ambientOcclusion );
		if ( ! Object.keys( changes ).length ) return;
		update( context, ( draft ) => {

			Object.assign( draft.render, changes );

		} );
		await whenSettled( context.engine! );

	},
} );

/** The size and background of a snapshot. Without them, the preferences say. */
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
 * Renders the view offscreen. Without options, the size and background of
 * the preferences.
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
