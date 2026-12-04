// This file was generated with the assistance of an AI coding tool.
//
// The operations of the model domain: load, add, place, hide, rename,
// remove and export models; open and clear a project.

import type { ViewerTransform } from '../engine/viewer-api.js';
import { loadModel, newModel } from '../model/load.js';
import { exportModel, removeModel, renameModel, setModelHidden, setModelTransform } from '../model/models.js';
import type { ExportFormat } from '../model/models.js';
import { clearProject, openProject } from '../model/project.js';
import type { FileEntry } from '../project/files/ifcfed.js';
import { defineOperation, needsEngine, needsViewer } from './operation.js';

/**
 * The operations on the models of a project.
 *
 * @namespace
 */
export const model = Object.freeze( {
	/** Loads a model or a project from a File or a URL: .ifc, .ifcview, .ifcfed or .zip. A model is added; a project replaces what is there. */
	load: defineOperation( {
		id: 'model.load',
		label: 'Load Model',
		available: needsEngine,
		run: ( project, { source }: { source: ( Blob & { name: string } ) | string } ) => loadModel( project, source ),
	} ),
	/** Adds an empty IFC4 model (project, site, building, storey) to the project. */
	new: defineOperation( {
		id: 'model.new',
		label: 'New Model',
		available: needsEngine,
		run: ( project ) => newModel( project ),
	} ),
	/** Hides or shows one whole model, and remembers it in the project. */
	setHidden: defineOperation( {
		id: 'model.setHidden',
		label: 'Hide Model',
		undoable: true,
		run: ( project, { modelId, hidden = true }: { modelId: string, hidden?: boolean } ) => setModelHidden( project, modelId, hidden ),
	} ),
	/** Moves, rotates or re-pivots one model. With a null transform, the model goes back where its file puts it. */
	setTransform: defineOperation( {
		id: 'model.setTransform',
		label: 'Set Model Transform',
		undoable: true,
		available: needsViewer,
		run: ( project, { modelId, transform }: { modelId: string, transform: Partial<ViewerTransform> | null } ) => setModelTransform( project, modelId, transform ),
	} ),
	/** Gives one model the name that the project shows. The file name does not change. */
	rename: defineOperation( {
		id: 'model.rename',
		label: 'Rename Model',
		undoable: true,
		run: ( project, { modelId, name }: { modelId: string, name: string } ) => renameModel( project, modelId, name ),
	} ),
	/** Takes one model out of the project and the viewer, and closes its live file. Undo does not bring it back. */
	remove: defineOperation( {
		id: 'model.remove',
		label: 'Remove Model',
		run: ( project, { modelId }: { modelId: string } ) => removeModel( project, modelId ),
	} ),
	/** One model as a File: its .ifc (with every edit), its .ifcview, or both in one zip. */
	export: defineOperation( {
		id: 'model.export',
		label: 'Export Model',
		run: ( project, { modelId, format }: { modelId: string, format: ExportFormat } ) => exportModel( project, modelId, format ),
	} ),
} );

/**
 * The operations on the project as a whole.
 *
 * @namespace
 */
export const project = Object.freeze( {
	/** Opens a project (.ifcfed) from the files of a dropped folder or an archive. Replaces what is there. */
	open: defineOperation( {
		id: 'project.open',
		label: 'Open Project',
		available: needsEngine,
		run: ( target, { entries, label }: { entries: FileEntry[], label?: string } ) => openProject( target, entries, { label } ),
	} ),
	/** Removes every model and starts an empty, untitled project. Forgets the undo history. */
	clear: defineOperation( {
		id: 'project.clear',
		label: 'New Project',
		run: ( target ) => clearProject( target ),
	} ),
} );
