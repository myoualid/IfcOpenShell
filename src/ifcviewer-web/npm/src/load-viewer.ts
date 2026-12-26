// This file was generated with the assistance of an AI coding tool.
//
// The IfcViewer: its scripts, its canvas and its overlays.

import { loadIfcView } from './ifc-view.js';
import type { ViewerEngine } from './ifc-view.js';
import { addComingSoon } from './viewer-api.js';
import type { ViewerApi } from './viewer-api.js';

/** The version of the .ifcview files that this viewer reads. */
export const SIDECAR_FORMAT_VERSION = 19;

/** The mouse controls that a new viewer has. */
export const NAV_PRESET = 'blender';

// The real viewer: the engine's ViewerApi and what the loader alone uses.
interface IfcViewerApi extends ViewerEngine {
	ready: Promise<void>;
	isLive(): boolean;
	sectionActive(): boolean;
	flyActive(): boolean;
	projectionIsOrtho(): boolean;
	gridVisible(): boolean;
	originAxesVisible(): boolean;
	fogVisible(): boolean;
	xrayActive(): boolean;
	selectionOutlineEnabled(): boolean;
	bindOriginReadout( element: HTMLElement ): () => void;
}

interface ViewerGlobals {
	createIfcViewer?: unknown;
	IfcViewer?: { create( options: Record<string, unknown> ): Promise<IfcViewerApi> };
}

const viewerGlobals = (): ViewerGlobals => globalThis as unknown as ViewerGlobals;

// The scripts of the viewer, beside each other in dist/ of this package.
const SCRIPTS = [ 'IfcViewerWeb.js', 'ifcviewer.js' ];

function appendScript( src: string ): Promise<void> {

	return new Promise( ( resolve, reject ) => {

		const script = document.createElement( 'script' );
		script.src = src;
		script.onload = () => resolve();
		script.onerror = () => reject( new Error( `Failed to load ${ src }` ) );
		document.head.appendChild( script );

	} );

}

// The scripts are globals of the page, so their loading is too: it is kept
// on the page, not in this module, and every engine waits for the same one.
const LOADING = /* @__PURE__ */ Symbol.for( 'bonsai.viewerScripts' );

async function loadViewerScripts( assets: string | URL ): Promise<NonNullable<ViewerGlobals[ 'IfcViewer' ]>> {

	const globals = viewerGlobals();
	if ( typeof globals.createIfcViewer !== 'function' || ! globals.IfcViewer ) {

		const page = globalThis as unknown as Record<symbol, Promise<void> | undefined>;
		page[ LOADING ] ??= ( async () => {

			for ( const src of SCRIPTS ) await appendScript( new URL( src, assets ).href );

		} )();
		await page[ LOADING ];

	}

	if ( ! globals.IfcViewer ) throw new Error( 'the IfcViewer scripts loaded but did not define IfcViewer' );
	return globals.IfcViewer;

}

// The tool flags the ribbon shows.
const readFlags = ( api: IfcViewerApi ): Record<string, boolean> => ( {
	section: api.sectionActive(),
	fly: api.flyActive(),
	ortho: api.projectionIsOrtho(),
	grid: api.gridVisible(),
	axes: api.originAxesVisible(),
	fog: api.fogVisible(),
	xray: api.xrayActive(),
	outline: api.selectionOutlineEnabled(),
} );

function overlay( container: HTMLElement, name: string ): HTMLElement {

	const element = document.createElement( 'div' );
	element.className = `bonsai-${ name }`;
	container.appendChild( element );
	return element;

}

/** What createIfcViewer() takes. */
export interface IfcViewerOptions {
	/** the folder that holds IfcViewerWeb.js and ifcviewer.js; the default is dist/ of this package */
	assets?: string | URL;
	/** runs when a tool goes on or off: section, fly, ortho, grid, axes, fog, xray, outline */
	onFlags?: ( flags: Record<string, boolean> ) => void;
}

/**
 * Creates an IfcViewer that fills `container`. Resolves { api, dispose }:
 * dispose removes the canvas and the overlays, then ends the viewer.
 */
export async function createIfcViewer( container: HTMLElement, { assets = new URL( '../dist/', import.meta.url ), onFlags }: IfcViewerOptions = {} ): Promise<{ api: ViewerApi, dispose: () => void }> {

	// The viewer draws with WebGPU only: say so, rather than fail in the wasm.
	if ( ! ( globalThis.navigator as { gpu?: unknown } | undefined )?.gpu ) {

		throw Object.assign( new Error( 'This browser has no WebGPU, which the viewer needs. Use a current Chrome, Edge or Safari.' ), { name: 'IfcViewerError', code: 'NOT_SUPPORTED' } );

	}

	const canvas = document.createElement( 'canvas' );
	// The wasm reads this element's CSS box every frame and sizes the WebGPU
	// surface from it: do not set canvas.width or height.
	canvas.className = 'bonsai-viewer-canvas';
	canvas.style.cssText = 'position:absolute;inset:0;display:block;width:100%;height:100%;outline:none;';
	container.appendChild( canvas );
	const marquee = overlay( container, 'marquee' );
	const IfcViewer = await loadViewerScripts( assets );

	let x = 0;
	let y = 0;
	let flags = '';
	const api = await IfcViewer.create( {
		canvas,
		marquee,
		sidecarFormatVersion: SIDECAR_FORMAT_VERSION,
		navPreset: NAV_PRESET,
		moduleFactory: viewerGlobals().createIfcViewer,
		onFrame: ( frame: IfcViewerApi ) => {

			if ( frame.isLive() ) {

				const now = readFlags( frame );
				const key = JSON.stringify( now );
				if ( key !== flags ) {

					flags = key;
					onFlags?.( now );

				}

			}

			// a window move can discard the bitmap with no event
			if ( x === screenX && y === screenY ) return;
			x = screenX;
			y = screenY;
			frame.requestRedraw();

		},
	} );

	await api.ready;
	const readout = overlay( container, 'origin-readout' );
	readout.hidden = true;
	const unbindReadout = api.bindOriginReadout( readout );
	api.requestRedraw();
	const dispose = (): void => {

		unbindReadout();
		readout.remove();
		marquee.remove();
		api.destroy();
		canvas.remove();

	};

	return { api: Object.assign( addComingSoon( api ), { load: ( ...args: Parameters<ViewerApi[ 'load' ]> ) => loadIfcView( api, ...args ) } ), dispose };

}
