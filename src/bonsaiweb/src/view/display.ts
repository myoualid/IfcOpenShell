// This file was generated with the assistance of an AI coding tool.
//
// What the viewport draws: overlays and section cuts (the page's, not
// saved), the render mode and its settings (saved), and snapshots.
//
//   setOverlay( project, { grid: false } );
//   await setShading( project, { mode: 'clay' } );
//   const png = await snapshot( project );

import { SNAPSHOT_SIZES } from '../engine/types.js';
import { setFlag, viewerOf } from '../engine/access.js';
import { whenSettled } from '../engine/engine.js';
import { bonsaiError } from '../project/errors.js';
import { update } from '../project/project.js';
import type { Project, Render } from '../project/types.js';

/** How the viewer draws the models, as the render menu of BonsaiViewer names it. */
export type RenderMode = 'shaded' | 'shadedEdges' | 'technical' | 'clay' | 'xray';

const RENDER_MODES: readonly RenderMode[] = /* @__PURE__ */ Object.freeze( [ 'shaded', 'shadedEdges', 'technical', 'clay', 'xray' ] );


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
export function setOverlay( project: Project, { grid, originAxes, selectionOutline }: Overlays ): void {

	const api = viewerOf( project );
	if ( typeof grid === 'boolean' ) api.setGridVisible( grid );
	if ( typeof originAxes === 'boolean' ) api.setOriginAxesVisible( originAxes );
	if ( typeof selectionOutline === 'boolean' ) api.setSelectionOutline( selectionOutline );

}

/** What setClipping() changes: the section tool and its cuts. */
export interface Clipping {
	/** the section tool on or off */
	enabled?: boolean;
	/** the cuts, as the viewer gives them; [] removes every cut */
	planes?: unknown[];
}

/** Turns the section tool on or off, and sets or removes the cuts. Only the keys given change. */
export function setClipping( project: Project, { enabled, planes }: Clipping ): void {

	const api = viewerOf( project );
	if ( planes !== undefined && ! Array.isArray( planes ) ) throw bonsaiError( 'INVALID_ARGUMENT', 'planes is a list' );
	setFlag( enabled, () => api.sectionActive(), () => api.toggleSection() );
	if ( planes && ! planes.length ) api.clearSection();
	else if ( planes ) api.setSectionPlanes( planes );

}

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
 * given change. The project keeps all but x-ray.
 */
export async function setShading( project: Project, { mode, shading, edges, ambientOcclusion, xray }: Shading ): Promise<void> {

	const api = viewerOf( project );
	if ( mode !== undefined && ! RENDER_MODES.includes( mode ) ) throw bonsaiError( 'INVALID_ARGUMENT', `unknown mode "${ String( mode ) }"` );
	setFlag( xray, () => api.xrayActive(), () => api.toggleXray() );
	const render = project.saved.render;
	const changes: Partial<Render> = {};
	if ( mode !== undefined ) changes.mode = mode;
	const merge = ( saved: unknown, now: () => Record<string, unknown>, given: Record<string, unknown> ) => ( { ...( ( saved as Record<string, unknown> | null ) ?? now() ), ...given } );
	if ( shading ) changes.shading = merge( render.shading, () => api.getShading(), shading );
	if ( edges ) changes.edges = merge( render.edges, () => api.getEdges(), edges );
	if ( ambientOcclusion ) changes.ambientOcclusion = merge( render.ambientOcclusion, () => api.getAmbientOcclusion(), ambientOcclusion );
	if ( ! Object.keys( changes ).length ) return;
	update( project, ( draft ) => {

		Object.assign( draft.saved.render, changes );

	} );
	await whenSettled( project.engine! );

}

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
export function snapshot( project: Project, options?: SnapshotOptions ): Promise<Blob> {

	const api = viewerOf( project );
	const { size, transparent } = project.current.snapshot;
	return api.snapshot( options ? { ...options } : { ...SNAPSHOT_SIZES[ size ], transparent } );

}
