// This file was generated with the assistance of an AI coding tool.

// The model.* operations.

import { Operation } from '../../core/operations.js';
import { BonsaiError } from '../../core/errors.js';
import { viewerReady, ViewerOperation } from '../../core/viewer-operation.js';

const SAMPLE_IFC_URL = new URL( './window_wall.' + 'ifc', import.meta.url ).href;

const isFile = ( value ) => typeof Blob !== 'undefined' && value instanceof Blob;

/**
 * @typedef {object} ModelLoadArgs
 * @property {File|string} source a File, or an http(s) URL or a path that the page can fetch
 */
class ModelLoad extends Operation {

	static id = 'model.load';
	static label = 'Load Model';
	static description = 'Load a model or a project from a File or a URL: .ifc, .ifcview, .ifcfed or .zip. A model is added to the scene; a project replaces it. Resolves when it is drawn.';

	/** @param {ModelLoadArgs} args */
	poll( { source } ) {

		return Boolean( isFile( source ) || ( typeof source === 'string' && source ) ) || 'a File or a URL is required';

	}

	/**
	 * @param {ModelLoadArgs} args
	 * @returns {Promise<Opened>} the ids of the models added
	 */
	async execute( { source }, { tool, signals } ) {

		signals.emit( 'modelLoadStarted', { source: isFile( source ) ? 'file' : 'url', name: source?.name ?? source } );
		return tool.Federation.open( source );

	}

}

class ModelLoadSample extends Operation {

	static id = 'model.loadSample';
	static label = 'Load Sample';
	static description = 'Load the sample model, a small house with a window and a wall.';

	/** @returns {Promise<Opened>} the id of the model added */
	execute( args, { ops } ) {

		return ops.run( 'model.load', { source: SAMPLE_IFC_URL } );

	}

}

class ModelNew extends Operation {

	static id = 'model.new';
	static label = 'New Model';
	static description = 'Add an empty IFC4 model (project, site, building, storey) to the project.';

	poll( args, { tool } ) {

		return tool.Viewer.api() ? true : 'the viewer is not ready';

	}

	/** @returns {Promise<{ modelId: string, name: string }>} the new model */
	async execute( args, { tool, signals } ) {

		const used = new Set( tool.Models.list().map( ( record ) => record.name.toLowerCase() ) );
		let index = 1;
		while ( used.has( `${ index === 1 ? 'project' : `project ${ index }` }.ifc` ) ) index ++;
		const stem = index === 1 ? 'Project' : `Project ${ index }`;
		const file = await tool.Ifc.createBlank( stem );
		// Reserve the next viewer source id without streaming it, so a later
		// load does not reuse this model's id.
		const sourceId = tool.Viewer.api().registerFileSource( new Blob() );
		const name = `${ stem }.ifc`;
		const { modelId } = tool.Models.add( { sourceId, name, file } );
		signals.emit( 'liveIfcReady', { modelId, name, file } );
		return { modelId, name };

	}

}

/**
 * @typedef {object} ModelSetHiddenArgs
 * @property {string} modelId the model id, as model.list gives it
 * @property {boolean} [hidden=true] true hides the model, false shows it
 */
class ModelSetHidden extends Operation {

	static id = 'model.setHidden';
	static label = 'Hide Model';
	static description = 'Hide or show one whole model, and remember it in the project.';
	static undoable = true;

	/** @param {ModelSetHiddenArgs} args */
	poll( { modelId }, { tool } ) {

		return Boolean( tool.Models.get( modelId ) ) || `no model "${ modelId }"`;

	}

	/** @param {ModelSetHiddenArgs} args */
	async execute( { modelId, hidden }, { tool, state } ) {

		state.update( ( draft ) => {

			const model = draft.project.models.find( ( item ) => item.id === modelId );
			if ( model ) model.visible = ! hidden;

		} );
		await tool.Viewer.settled();

	}

}

/**
 * @typedef {object} ModelExportArgs
 * @property {string} modelId the model id, as model.list gives it
 * @property {'ifc'|'view'|'zip'} format which file
 */
class ModelExport extends Operation {

	static id = 'model.export';
	static label = 'Export Model';
	static description = 'One model as a File: its .ifc (with every edit), its .ifcview, or both in one zip.';

	/** @param {ModelExportArgs} args */
	poll( { modelId, format }, { tool } ) {

		if ( ! tool.Models.get( modelId ) ) return `no model "${ modelId }"`;
		return [ 'ifc', 'view', 'zip' ].includes( format ) || `unknown format "${ format }"`;

	}

	/**
	 * @param {ModelExportArgs} args
	 * @returns {Promise<File>} the .ifc, the .ifcview or the zip
	 */
	async execute( { modelId, format }, { tool } ) {

		const record = tool.Models.get( modelId );
		const ifc = tool.Models.ifcBytes( record );
		const view = tool.Models.view( record );
		if ( format === 'ifc' ) {

			if ( ! ifc ) throw new BonsaiError( 'NOT_FOUND', 'the model has no .ifc' );
			return new File( [ ifc.data ], ifc.name );

		}

		if ( format === 'view' ) {

			if ( ! view ) throw new BonsaiError( 'NOT_FOUND', 'the model has no up-to-date .ifcview' );
			return view.file;

		}

		if ( ! ifc || ! view ) throw new BonsaiError( 'NOT_FOUND', 'a zip needs both the .ifc and the .ifcview' );
		const data = tool.Federation.zip( [
			{ name: ifc.name, data: ifc.data },
			{ name: view.name, data: new Uint8Array( await view.file.arrayBuffer() ) },
		] );
		return new File( [ data ], `${ ifc.name.replace( /\.ifc$/i, '' ) }.zip`, { type: 'application/zip' } );

	}

}

class ModelList extends Operation {

	static id = 'model.list';
	static label = 'List Models';
	static description = 'The loaded models: { modelId, name, visible, live, edited }. visible is the project setting; live means an IFC file is open.';
	static kind = 'query';

	/** @returns {Array<{ modelId: string, name: string, visible: boolean, live: boolean, edited: boolean }>} one entry per loaded model */
	execute( args, { tool, state } ) {

		const { models } = state.get().project;
		return tool.Models.list().map( ( record ) => {

			const model = models.find( ( item ) => item.id === record.modelId );
			return {
				modelId: record.modelId,
				name: model?.displayName ?? record.name,
				visible: model?.visible !== false,
				live: Boolean( record.file ),
				edited: record.revision > 0,
			};

		} );

	}

}

/**
 * @typedef {object} ModelSetTransformArgs
 * @property {string} modelId the model id, as model.list gives it
 * @property {object} [transform=null] The placement of the model. null puts it back where its file puts it.
 * @property {'local'|'global'} [transform.aFrame]
 * @property {number[]} [transform.a] [x, y, z]
 * @property {number[]} [transform.b] [x, y, z]
 * @property {number[]} [transform.rotationDeg] degrees about X, then Y, then Z
 * @property {number[]} [transform.pivot] [x, y, z]
 */
class ModelSetTransform extends ViewerOperation {

	static id = 'model.setTransform';
	static label = 'Set Model Transform';
	static description = 'Move, rotate or re-pivot one model: rotate about pivot, then slide so point a lands on b. Without a transform, the model goes back where its file puts it.';
	static undoable = true;

	/** @param {ModelSetTransformArgs} args */
	poll( { modelId }, { tool } ) {

		const ready = viewerReady( tool );
		if ( ready !== true ) return ready;
		return Boolean( tool.Models.get( modelId ) ) || `no model "${ modelId }"`;

	}

	/** @param {ModelSetTransformArgs} args */
	async execute( { modelId, transform }, { tool, state } ) {

		state.update( ( draft ) => {

			const model = draft.project.models.find( ( item ) => item.id === modelId );
			if ( model ) model.transform = tool.Viewer.fromViewerTransform( transform );

		} );
		await tool.Viewer.settled();

	}

}

export default [ ModelLoad, ModelLoadSample, ModelNew, ModelSetHidden, ModelExport, ModelList, ModelSetTransform ];
