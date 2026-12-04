// This file was generated with the assistance of an AI coding tool.
//
// The model.* and project.* operations: the catalog entries of the model
// domain. project.save belongs to the page that chose a storage.

import { defineOperation, needsEngine, needsViewer } from '../catalog/operation.js';
import { p } from '../catalog/params.js';
import { loadModel, newModel } from './load.js';
import { exportModel, listModels, removeModel, renameModel, setModelHidden, setModelTransform } from './models.js';
import { clearProject, describeProject, openProject } from './project.js';

// The sample model, a small house with a window and a wall: copied beside the library in the build (dist/ is flat).
export const SAMPLE_IFC_URL = new URL( './window_wall.ifc', import.meta.url ).href;

const modelId = () => p.string().describe( 'the model id, as model.list gives it' );

export default [
	defineOperation( {
		id: 'model.load',
		label: 'Load Model',
		description: 'Load a model or a project from a File or a URL: .ifc, .ifcview, .ifcfed or .zip. A model is added; a project replaces what is there.',
		params: { source: p.file().describe( 'a File, or a URL the page can fetch' ) },
		available: needsEngine,
		run: ( project, { source } ) => loadModel( project, source ),
	} ),
	defineOperation( {
		id: 'model.loadSample',
		label: 'Load Sample',
		description: 'Load the sample model, a small house with a window and a wall.',
		available: needsEngine,
		run: ( project ) => loadModel( project, SAMPLE_IFC_URL ),
	} ),
	defineOperation( {
		id: 'model.new',
		label: 'New Model',
		description: 'Add an empty IFC4 model (project, site, building, storey) to the project.',
		available: needsEngine,
		run: ( project ) => newModel( project ),
	} ),
	defineOperation( {
		id: 'model.setHidden',
		label: 'Hide Model',
		description: 'Hide or show one whole model, and remember it in the project.',
		undoable: true,
		params: { modelId: modelId(), hidden: p.boolean().default( true ).describe( 'true hides the model, false shows it' ) },
		run: ( project, args ) => setModelHidden( project, args.modelId, args.hidden ),
	} ),
	defineOperation( {
		id: 'model.rename',
		label: 'Rename Model',
		description: 'Give one model the name that the project shows. The file name does not change.',
		undoable: true,
		params: { modelId: modelId(), name: p.string().describe( 'the new name' ) },
		run: ( project, args ) => renameModel( project, args.modelId, args.name ),
	} ),
	defineOperation( {
		id: 'model.remove',
		label: 'Remove Model',
		description: 'Take one model out of the project and the viewer, and close its live file. Undo does not bring it back: load it again.',
		params: { modelId: modelId() },
		run: ( project, args ) => removeModel( project, args.modelId ),
	} ),
	defineOperation( {
		id: 'model.export',
		label: 'Export Model',
		description: 'One model as a File: its .ifc (with every edit), its .ifcview, or both in one zip.',
		params: { modelId: modelId(), format: p.enum( [ 'ifc', 'view', 'zip' ] ).describe( 'which file' ) },
		run: ( project, args ) => exportModel( project, args.modelId, args.format ),
	} ),
	defineOperation( {
		id: 'model.list',
		label: 'List Models',
		description: 'The loaded models: { modelId, name, visible, live, edited }. visible is the project setting; live means an IFC file is open.',
		kind: 'query',
		run: ( project ) => listModels( project ),
	} ),
	defineOperation( {
		id: 'model.setTransform',
		label: 'Set Model Transform',
		description: 'Move, rotate or re-pivot one model: rotate about pivot, then slide so point a lands on b. Without a transform, the model goes back where its file puts it.',
		undoable: true,
		params: {
			modelId: modelId(),
			transform: p.object( {
				aFrame: p.enum( [ 'local', 'global' ] ).optional(),
				a: p.array( p.number() ).optional().describe( '[x, y, z]' ),
				b: p.array( p.number() ).optional().describe( '[x, y, z]' ),
				rotationDeg: p.array( p.number() ).optional().describe( 'degrees about X, then Y, then Z' ),
				pivot: p.array( p.number() ).optional().describe( '[x, y, z]' ),
			} ).optional().describe( 'the placement of the model; without it, the model goes back where its file puts it' ),
		},
		available: needsViewer,
		run: ( project, args ) => setModelTransform( project, args.modelId, ( args.transform ?? null ) as Parameters<typeof setModelTransform>[ 2 ] ),
	} ),
	defineOperation( {
		id: 'project.open',
		label: 'Open Project Files',
		description: 'Open a project (.ifcfed) from the files of a dropped folder or an archive. Replaces what is there.',
		params: {
			entries: p.array( p.object() ).describe( 'the files, as [ { path, bytes } ]' ),
			label: p.string().optional().describe( 'the project name' ),
		},
		available: needsEngine,
		run: ( project, args ) => openProject( project, args.entries as unknown as Parameters<typeof openProject>[ 1 ], { label: args.label } ),
	} ),
	defineOperation( {
		id: 'project.clear',
		label: 'New Project',
		description: 'Remove every model and start an empty, untitled project. Forgets the undo history.',
		run: ( project ) => clearProject( project ),
	} ),
	defineOperation( {
		id: 'project.describe',
		label: 'Describe Project',
		description: 'What is loaded, in counts and names: each model with its schema, project name and product classes, the size of the selection, and the active element. Call it first.',
		kind: 'query',
		run: ( project ) => describeProject( project ),
	} ),
];
