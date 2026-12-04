// This file was generated with the assistance of an AI coding tool.

// The IfcViewer of @aeco-dev/viewer: its scripts, its canvas and its
// constants. src/viewer is the only code that imports the viewer package.

import { BonsaiError } from '../core/errors.js';
import viewerGlueUrl from '@aeco-dev/viewer/dist/IfcViewerWeb.js?url';
import viewerApiUrl from '@aeco-dev/viewer/dist/ifcviewer.js?url';

// Must match IFCVIEW_VERSION. IfcViewer.create refuses to start without it,
// and the .ifcview cache drops files of another version.
export const SIDECAR_FORMAT_VERSION = 19;
const NAV_PRESET = 'blender';

// Snapshot size presets, in the options view.snapshot takes.
export const SNAPSHOT_SIZES = Object.freeze( {
	viewport: {},
	viewport2x: { scale: 2 },
	hd: { width: 1920, height: 1080 },
	uhd: { width: 3840, height: 2160 },
	uhd8k: { width: 7680, height: 4320 },
} );

// The viewer scripts load once for the page; every session uses them.
let scriptsLoading = null;

function appendScript( src ) {

	return new Promise( ( resolve, reject ) => {

		const script = document.createElement( 'script' );
		script.src = src;
		script.onload = () => resolve();
		script.onerror = () => reject( new Error( `Failed to load ${ src }` ) );
		document.head.appendChild( script );

	} );

}

function loadViewerScripts() {

	if ( typeof globalThis.createIfcViewer === 'function' && globalThis.IfcViewer ) return Promise.resolve();
	scriptsLoading ??= ( async () => {

		for ( const src of [ viewerGlueUrl, viewerApiUrl ] ) await appendScript( src );

	} )();
	return scriptsLoading;

}

// The tool flags the ribbon shows.
function readControls( api ) {

	return {
		section: api.sectionActive(),
		fly: api.flyActive(),
		ortho: api.projectionIsOrtho(),
		grid: api.gridVisible(),
		axes: api.originAxesVisible(),
		fog: api.fogVisible(),
		xray: api.xrayActive(),
		outline: api.selectionOutlineEnabled(),
	};

}

// A div over the canvas, classed bonsai-<name>.
function overlay( viewport, name ) {

	const el = document.createElement( 'div' );
	el.className = `bonsai-${ name }`;
	viewport.appendChild( el );
	return el;

}

// Creates an IfcViewer in `viewport`. onControls( flags ) runs when the
// tool flags change. Resolves { api, dispose }: dispose removes the canvas
// and the overlays, then ends the viewer.
export async function createIfcViewer( viewport, onControls ) {

	// The viewer draws with WebGPU only. Without it the page gets a reason
	// it can show, not a failure from inside the wasm.
	if ( ! globalThis.navigator?.gpu ) {

		throw new BonsaiError( 'NOT_SUPPORTED', 'This browser has no WebGPU, which the viewer needs. Use a current Chrome, Edge or Safari, or make a session with viewport: false.' );

	}

	const canvas = document.createElement( 'canvas' );
	// The wasm reads this element's CSS box every frame and sizes the WebGPU
	// surface from it. Do not set canvas.width / height here.
	canvas.className = 'bonsai-viewer-canvas';
	canvas.style.cssText = 'position:absolute;inset:0;display:block;width:100%;height:100%;outline:none;';
	viewport.appendChild( canvas );
	const marquee = overlay( viewport, 'marquee' );

	await loadViewerScripts();

	let x, y, controls = '';
	const api = await globalThis.IfcViewer.create( {
		canvas,
		marquee,
		sidecarFormatVersion: SIDECAR_FORMAT_VERSION,
		navPreset: NAV_PRESET,
		moduleFactory: globalThis.createIfcViewer,
		onFrame: ( frameApi ) => {

			if ( frameApi.isLive() ) {

				const state = readControls( frameApi );
				const key = JSON.stringify( state );
				if ( key !== controls ) {

					controls = key;
					onControls( state );

				}

			}

			// A window move can discard the bitmap with no event.
			if ( x === screenX && y === screenY ) return;
			x = screenX; y = screenY;
			frameApi.requestRedraw();

		},
	} );

	await api.ready;
	api.setOriginAxes( { size: 1000, visible: true } );
	const readout = overlay( viewport, 'origin-readout' );
	readout.hidden = true;
	const unbindReadout = api.bindOriginReadout( readout );
	api.requestRedraw();
	const dispose = () => {

		unbindReadout();
		readout.remove();
		marquee.remove();
		api.destroy();
		canvas.remove();

	};

	return { api, dispose };

}
