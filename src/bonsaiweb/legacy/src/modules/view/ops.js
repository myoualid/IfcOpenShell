// This file was generated with the assistance of an AI coding tool.

// The view.* operations.

import { BonsaiError } from '../../core/errors.js';
import { viewerReady, ViewerOperation, setFlag } from '../../core/viewer-operation.js';

const VIEWS = Object.freeze( { FRONT: 0, BACK: 1, LEFT: 2, RIGHT: 3, TOP: 4, BOTTOM: 5 } );

const RENDER_MODES = Object.freeze( [ 'shaded', 'shadedEdges', 'technical', 'clay', 'xray' ] );

// The render settings that merge their keys into the saved ones, and the
// viewer method of each.
const RENDER_SETTINGS = Object.freeze( {
	shading: [ 'setShading', 'getShading' ],
	edges: [ 'setEdges', 'getEdges' ],
	ambientOcclusion: [ 'setAmbientOcclusion', 'getAmbientOcclusion' ],
} );

// CAMERA

class ViewFit extends ViewerOperation {

	static id = 'view.fit';
	static label = 'Fit All';
	static description = 'Move the camera to fit every model.';

	execute( args, { tool } ) {

		tool.Viewer.api().viewAll();

	}

}

class ViewFrame extends ViewerOperation {

	static id = 'view.frame';
	static label = 'Frame Selection';
	static description = 'Move the camera to fit the selection.';

	execute( args, { tool } ) {

		tool.Viewer.api().frameSelection();

	}

}

/**
 * @typedef {object} ViewLookArgs
 * @property {'FRONT'|'BACK'|'LEFT'|'RIGHT'|'TOP'|'BOTTOM'} side a side, or its number 0 to 5
 */
class ViewLook extends ViewerOperation {

	static id = 'view.look';
	static label = 'Look From Side';
	static description = 'Look at the models from one side.';

	/** @param {ViewLookArgs} args */
	execute( { side }, { tool } ) {

		const id = typeof side === 'number' ? side : VIEWS[ side ];
		if ( id == null ) throw new BonsaiError( 'INVALID_ARGUMENT', `unknown side "${ side }"` );
		tool.Viewer.api().setStandardView( id );

	}

}

/**
 * @typedef {object} ViewSetCameraArgs
 * @property {number[]} [target] the point the camera looks at, [x, y, z]
 * @property {number} [distance] from the target
 * @property {number} [yaw] degrees
 * @property {number} [pitch] degrees
 * @property {boolean} [ortho] true is orthographic, false is perspective
 */
class ViewSetCamera extends ViewerOperation {

	static id = 'view.setCamera';
	static label = 'Set Camera';
	static description = 'Move the camera, or switch it between perspective and orthographic. Only the keys given change. view.getCamera gives the current one.';

	/** @param {ViewSetCameraArgs} args */
	execute( { target, distance, yaw, pitch, ortho }, { tool } ) {

		const given = Object.entries( { target, distance, yaw, pitch, ortho } ).filter( ( [ , value ] ) => value !== undefined );
		tool.Viewer.api().setCamera( { ...tool.Viewer.api().getCamera(), ...Object.fromEntries( given ) } );

	}

}

class ViewGetCamera extends ViewerOperation {

	static id = 'view.getCamera';
	static label = 'Get Camera';
	static description = 'The camera now: { target, distance, yaw, pitch, eye, ortho }.';
	static kind = 'query';

	/** @returns {Camera} the camera */
	execute( args, { tool } ) {

		return tool.Viewer.api().getCamera();

	}

}

// OVERLAYS AND CLIPPING: the viewport, not saved.

/**
 * @typedef {object} ViewSetOverlayArgs
 * @property {boolean} [grid] the ground grid
 * @property {boolean} [originAxes] the axes at the origin
 * @property {boolean} [selectionOutline] the outline around selected objects
 */
class ViewSetOverlay extends ViewerOperation {

	static id = 'view.setOverlay';
	static label = 'Set Overlays';
	static description = 'Show or hide what the viewport draws over the models. Only the keys given change.';

	/** @param {ViewSetOverlayArgs} args */
	execute( { grid, originAxes, selectionOutline }, { tool } ) {

		const api = tool.Viewer.api();
		if ( typeof grid === 'boolean' ) api.setGridVisible( grid );
		if ( typeof originAxes === 'boolean' ) api.setOriginAxesVisible( originAxes );
		if ( typeof selectionOutline === 'boolean' ) api.setSelectionOutline( selectionOutline );

	}

}

/**
 * @typedef {object} ViewSetClippingArgs
 * @property {boolean} [enabled] true turns the section tool on
 * @property {object[]} [planes] the section cuts, as the viewer gives them. [] removes every cut.
 */
class ViewSetClipping extends ViewerOperation {

	static id = 'view.setClipping';
	static label = 'Set Clipping';
	static description = 'Turn the section tool on or off, and set or remove the section cuts. Only the keys given change.';

	/** @param {ViewSetClippingArgs} args */
	poll( { planes }, { tool } ) {

		const ready = viewerReady( tool );
		if ( ready !== true ) return ready;
		return planes === undefined || Array.isArray( planes ) || 'planes is a list';

	}

	/** @param {ViewSetClippingArgs} args */
	execute( { enabled, planes }, { tool } ) {

		const api = tool.Viewer.api();
		setFlag( api, enabled, 'sectionActive', 'toggleSection' );
		if ( Array.isArray( planes ) && ! planes.length ) api.clearSection();
		else if ( planes ) api.setSectionPlanes( planes );

	}

}

/**
 * @typedef {object} ViewSetShadingArgs
 * @property {'shaded'|'shadedEdges'|'technical'|'clay'|'xray'} [mode] how surfaces are drawn
 * @property {object} [shading] partial settings, as the setShading() of the viewer takes them
 * @property {object} [edges] partial feature-line settings. { antialias } smooths the lines.
 * @property {object} [ambientOcclusion] partial ambient occlusion settings
 * @property {boolean} [xray] x-ray display, for this session
 */
class ViewSetShading extends ViewerOperation {

	static id = 'view.setShading';
	static label = 'Set Shading';
	static description = 'Choose how surfaces are drawn, and change the shading, feature-line and ambient occlusion settings. Only the keys given change. The project remembers all but xray.';
	static undoable = true;

	/** @param {ViewSetShadingArgs} args */
	poll( { mode }, { tool } ) {

		const ready = viewerReady( tool );
		if ( ready !== true ) return ready;
		return mode === undefined || RENDER_MODES.includes( mode ) || `unknown mode "${ mode }"`;

	}

	/** @param {ViewSetShadingArgs} args */
	async execute( { mode, shading, edges, ambientOcclusion, xray }, { tool, state } ) {

		setFlag( tool.Viewer.api(), xray, 'xrayActive', 'toggleXray' );
		const render = state.get().render;
		const settings = { shading, edges, ambientOcclusion };
		const changes = {};
		if ( mode !== undefined ) changes.mode = mode;
		for ( const [ key, pair ] of Object.entries( RENDER_SETTINGS ) ) {

			if ( settings[ key ] ) changes[ key ] = { ...( render[ key ] ?? tool.Viewer.api()[ pair[ 1 ] ]() ), ...settings[ key ] };

		}

		if ( ! Object.keys( changes ).length ) return;
		state.update( ( draft ) => {

			Object.assign( draft.render, changes );

		} );
		await tool.Viewer.settled();

	}

}

/**
 * @typedef {object} ViewSnapshotArgs
 * @property {object} [options] The image to render.
 * @property {number} [options.width]
 * @property {number} [options.height]
 * @property {number} [options.scale]
 * @property {boolean} [options.transparent]
 * @property {string} [options.background] #rrggbb
 * @property {string} [options.type] image MIME type
 * @property {number} [options.quality]
 */
class ViewSnapshot extends ViewerOperation {

	static id = 'view.snapshot';
	static label = 'Snapshot';
	static description = 'Render the view offscreen and return the image Blob. Without options, the size and background chosen in Settings apply.';

	/**
	 * @param {ViewSnapshotArgs} args
	 * @returns {Promise<Blob>} the image
	 */
	execute( { options }, { tool, context } ) {

		const prefs = context.get().snapshot;
		return tool.Viewer.api().snapshot( options ?? { ...tool.Viewer.snapshotSize( prefs.size ), transparent: prefs.transparent } );

	}

}

export default [ ViewFit, ViewFrame, ViewLook, ViewSetCamera, ViewGetCamera, ViewSetOverlay, ViewSetClipping, ViewSetShading, ViewSnapshot ];
