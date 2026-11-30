// This file was generated with the assistance of an AI coding tool.

// Project commands: load models, open and save projects, the model list,
// named views. Loads are not undoable: the viewer cannot drop one model.

import { Command, cancelled } from '../../core/commands.js';
import { addView, blankDoc } from '../../core/document.js';
import { writeStoredZip } from '../../pipeline/zip.js';

// Real file is app/files/ifc/window_wall.ifc. scripts/build.mjs copies it to
// dist/window_wall.ifc. The name is split so esbuild leaves this URL relative
// to the output file.
const SAMPLE_IFC_URL = new URL( './window_wall.' + 'ifc', import.meta.url ).href;

const LOAD_OPTIONS = {
	name: 'options',
	type: 'object',
	optional: true,
	description: 'Geometry overrides for this load. The defaults come from Settings.',
	properties: {
		kernel: { type: 'string', description: 'geometry library' },
		thread: { type: 'string', description: 'auto, worker or main' },
		delivery: { type: 'string', description: 'stream or end' },
	},
};

const MODEL = { name: 'sourceId', type: 'number', description: 'the model id, as project.listModels gives it' };
const isFile = ( value ) => typeof Blob !== 'undefined' && value instanceof Blob;

class ProjectLoad extends Command {

	static id = 'project.load';
	static label = 'Load Model';
	static description = 'Load a model or a project from a File or a URL: .ifc, .ifcview, .glb, .gltf, .ifcfed or .zip. A model is added to the scene; a project replaces it. Resolves when it is drawn.';
	static params = [ { name: 'source', type: 'file', description: 'a File, or a URL string' }, LOAD_OPTIONS ];

	poll() {

		return Boolean( isFile( this.source ) || ( typeof this.source === 'string' && this.source ) ) || 'a File or a URL is required';

	}

	async execute() {

		this.bonsai.emit( 'modelLoadStarted', { source: isFile( this.source ) ? 'file' : 'url', name: this.source?.name ?? this.source } );
		await this.bonsai.project.open( this.source, this.options ?? {} );

	}

}

class ProjectLoadUrl extends Command {

	static id = 'project.loadUrl';
	static label = 'Load From URL';
	static description = 'Load a model or a project zip from a URL and add it to the scene.';
	static params = [ { name: 'url', type: 'string', description: 'an http(s) URL, or a path the page can fetch' }, LOAD_OPTIONS ];

	execute() {

		return this.bonsai.run( 'project.load', { source: String( this.url ), options: this.options } );

	}

}

class ProjectLoadSample extends Command {

	static id = 'project.loadSample';
	static label = 'Load Sample';
	static description = 'Load the sample model, a small house with a window and a wall.';
	static params = [ LOAD_OPTIONS ];

	execute() {

		return this.bonsai.run( 'project.load', { source: SAMPLE_IFC_URL, options: this.options } );

	}

}

class ProjectOpenBag extends Command {

	static id = 'project.openBag';
	static label = 'Open Project Files';
	static description = 'Open a project (.ifcfed) from the files of a dropped folder or an archive. Replaces the scene.';
	static params = [
		{ name: 'entries', type: 'file', description: 'the files, as [ { path, bytes } ]' },
		{ name: 'label', type: 'string', optional: true, description: 'the project name' },
		LOAD_OPTIONS,
	];

	poll() {

		return Boolean( this.entries?.length ) || 'no files to open';

	}

	async execute() {

		this.bonsai.emit( 'modelLoadStarted', { source: 'project', name: this.label || 'project.ifcfed' } );
		const { warnings, name } = await this.bonsai.project.open( this.entries, { ...this.options, label: this.label } );
		return { name, warnings };

	}

}

class ProjectSave extends Command {

	static id = 'project.save';
	static label = 'Save Project';
	static description = 'Save the project (every model, its placement, visibility, colours and views) as one zip, to the storage the page set. Returns { filename, warnings }.';

	poll() {

		if ( ! this.bonsai.options.storage ) return 'this page has no storage; call bonsai.project.save()';
		return this.bonsai.models.list().length > 0 || 'there is nothing to save';

	}

	async execute() {

		const written = await this.bonsai.project.write();
		return written ?? cancelled( 'the save was cancelled' );

	}

}

class ProjectClear extends Command {

	static id = 'project.clear';
	static label = 'New Project';
	static description = 'Remove every model and start an empty, untitled project. Forgets the undo history.';

	execute() {

		this.bonsai.loader.clear();
		this.bonsai.state.replaceDoc( blankDoc(), { revision: 0 } );
		this.bonsai.state.setSession( { savedRevision: 0, modelRevision: 0, savedModelRevision: 0, active: null, selection: [] } );
		this.bonsai.commands.clearHistory();
		this.bonsai.emit( 'modelCleared' );

	}

}

class ProjectAddBlankModel extends Command {

	static id = 'project.addBlankModel';
	static label = 'New Model';
	static description = 'Add an empty IFC4 model (project, site, building, storey) to the project.';

	poll() {

		return this.bonsai.viewer.api ? true : 'the viewer is not ready';

	}

	async execute() {

		const used = new Set( this.bonsai.models.list().map( ( record ) => record.name.toLowerCase() ) );
		let index = 1;
		while ( used.has( `${ index === 1 ? 'project' : `project ${ index }` }.ifc` ) ) index ++;
		const stem = index === 1 ? 'Project' : `Project ${ index }`;
		const file = await this.bonsai.ifc.createBlank( stem );
		// Reserve the next viewer source id without streaming it, so a later
		// load does not reuse this model's id.
		const sourceId = this.bonsai.viewer.api.registerFileSource( new Blob() );
		const name = `${ stem }.ifc`;
		this.bonsai.models.set( sourceId, { name, file } );
		this.bonsai.loader._track( sourceId, name );
		this.bonsai.emit( 'liveIfcReady', { sourceId, name, file } );
		return { sourceId, name };

	}

}

class ProjectSetModelVisible extends Command {

	static id = 'project.setModelVisible';
	static label = 'Set Model Visible';
	static description = 'Show or hide one whole model, and remember it in the project.';
	static undoable = true;
	static params = [ MODEL, { name: 'visible', type: 'boolean', description: 'true shows the model, false hides it' } ];

	poll() {

		return Boolean( this.bonsai.models.modelIdOf( this.sourceId ) ) || `no model with source id ${ this.sourceId }`;

	}

	async execute() {

		const modelId = this.bonsai.models.modelIdOf( this.sourceId );
		this.bonsai.state.updateDoc( ( doc ) => {

			const model = doc.project.models.find( ( item ) => item.id === modelId );
			if ( model ) model.visible = Boolean( this.visible );

		} );
		await this.bonsai.viewer.settled();

	}

}

class ProjectExportModel extends Command {

	static id = 'project.exportModel';
	static label = 'Export Model';
	static description = 'One model as a File: its .ifc (with every edit), its .ifcview, or both in one zip.';
	static params = [ MODEL, { name: 'format', type: 'enum', options: [ 'ifc', 'view', 'zip' ], description: 'which file' } ];

	poll() {

		if ( ! this.bonsai.models.bySource( this.sourceId ) ) return `no model with source id ${ this.sourceId }`;
		return [ 'ifc', 'view', 'zip' ].includes( this.format ) || `unknown format "${ this.format }"`;

	}

	async execute() {

		const record = this.bonsai.models.bySource( this.sourceId );
		const ifc = this.bonsai.models.ifcBytes( record );
		const view = this.bonsai.models.viewBytesValid( record ) ? record.view : null;
		if ( this.format === 'ifc' ) return ifc ? new File( [ ifc.data ], ifc.name ) : cancelled( 'the model has no .ifc' );
		if ( this.format === 'view' ) return view ? view.file : cancelled( 'the model has no up-to-date .ifcview' );
		if ( ! ifc || ! view ) return cancelled( 'a zip needs both the .ifc and the .ifcview' );
		const data = writeStoredZip( [
			{ name: ifc.name, data: ifc.data },
			{ name: view.name, data: new Uint8Array( await view.file.arrayBuffer() ) },
		] );
		return new File( [ data ], `${ ifc.name.replace( /\.ifc$/i, '' ) }.zip`, { type: 'application/zip' } );

	}

}

class ProjectDescribe extends Command {

	static id = 'project.describe';
	static label = 'Describe Project';
	static description = 'What is loaded, in counts and names: each model with its schema, project name and product classes, the size of the selection, and the active element. Call it first.';
	static kind = 'query';

	execute() {

		const { session, doc } = this.bonsai.state.get();
		const active = session.active;
		return {
			project: doc.project.name,
			dirty: this.bonsai.project.dirty,
			models: this.bonsai.ifc.models().map( ( record ) => this.bonsai.ifc.summary( record ) ),
			views: doc.views.map( ( view ) => ( { id: view.id, name: view.name } ) ),
			selected: session.selection.length,
			active: active?.guid ? { guid: active.guid, type: active.type ?? null, name: active.name ?? null } : null,
		};

	}

}

class ProjectListModels extends Command {

	static id = 'project.listModels';
	static label = 'List Models';
	static description = 'The loaded models: { sourceId, modelId, name, visible, live, edited }. visible is the project setting; live means an IFC file is open.';
	static kind = 'query';

	execute() {

		const { doc } = this.bonsai.state.get();
		return this.bonsai.models.list().map( ( record ) => {

			const model = doc.project.models.find( ( item ) => item.id === record.modelId );
			return {
				sourceId: record.sourceId,
				modelId: record.modelId,
				name: model?.displayName ?? record.name,
				visible: model?.visible !== false,
				live: Boolean( record.file ),
				edited: record.revision > 0,
			};

		} );

	}

}

class ProjectBenchmark extends Command {

	static id = 'project.benchmark';
	static label = 'Benchmark IFC';
	static description = 'Convert a model and time each phase. Returns the report.';
	static params = [
		{ name: 'input', type: 'file', description: 'a File, a URL, or IFC bytes' },
		{
			name: 'options',
			type: 'object',
			optional: true,
			description: 'Conversion options.',
			properties: {
				kernel: { type: 'string' },
				thread: { type: 'string' },
				numThreads: { type: 'number' },
				filename: { type: 'string' },
				keepSidecar: { type: 'boolean' },
				settings: { type: 'object' },
			},
		},
	];

	execute() {

		return this.bonsai.converter.benchmark( this.input, this.options ?? {} );

	}

}

// VIEWS

class ViewSave extends Command {

	static id = 'view.save';
	static label = 'Save View';
	static description = 'Remember the camera as a named view in the project. Returns the view.';
	static undoable = true;
	static params = [ { name: 'name', type: 'string', optional: true, description: 'the view name' } ];

	poll() {

		return this.bonsai.viewer.api ? true : 'the viewer is not ready';

	}

	execute() {

		const camera = this.bonsai.viewer.api.getCamera();
		let view = null;
		this.bonsai.state.updateDoc( ( doc ) => {

			view = addView( doc, this.name, { target: [ ...camera.target ], distance: camera.distance, yaw: camera.yaw, pitch: camera.pitch, ortho: Boolean( camera.ortho ) } );

		} );
		return view;

	}

}

class ViewRestore extends Command {

	static id = 'view.restore';
	static label = 'Restore View';
	static description = 'Move the camera to a named view, or to the home view with "home".';
	static params = [ { name: 'id', type: 'string', description: 'a view id, or home' } ];

	poll() {

		if ( ! this.bonsai.viewer.api ) return 'the viewer is not ready';
		const { doc } = this.bonsai.state.get();
		const found = this.id === 'home' ? doc.project.homeView : doc.views.find( ( view ) => view.id === this.id );
		return Boolean( found ) || `no view "${ this.id }"`;

	}

	execute() {

		const { doc } = this.bonsai.state.get();
		const camera = this.id === 'home' ? doc.project.homeView : doc.views.find( ( view ) => view.id === this.id ).camera;
		this.bonsai.viewer.api.setCamera( camera );

	}

}

class ViewRemove extends Command {

	static id = 'view.remove';
	static label = 'Remove View';
	static description = 'Forget a named view.';
	static undoable = true;
	static params = [ { name: 'id', type: 'string', description: 'the view id' } ];

	execute() {

		this.bonsai.state.updateDoc( ( doc ) => {

			doc.views = doc.views.filter( ( view ) => view.id !== this.id );

		} );

	}

}

class ViewSetHome extends Command {

	static id = 'view.setHome';
	static label = 'Set Home View';
	static description = 'Make the camera the home view of the project, the one it opens with.';
	static undoable = true;

	poll() {

		return this.bonsai.viewer.api ? true : 'the viewer is not ready';

	}

	execute() {

		const camera = this.bonsai.viewer.api.getCamera();
		this.bonsai.state.updateDoc( ( doc ) => {

			doc.project.homeView = { target: [ ...camera.target ], distance: camera.distance, yaw: camera.yaw, pitch: camera.pitch };

		} );

	}

}

export default [
	ProjectLoad, ProjectLoadUrl, ProjectLoadSample, ProjectOpenBag, ProjectSave, ProjectClear, ProjectAddBlankModel,
	ProjectSetModelVisible, ProjectExportModel, ProjectDescribe, ProjectListModels, ProjectBenchmark,
	ViewSave, ViewRestore, ViewRemove, ViewSetHome,
];
