// This file was generated with the assistance of an AI coding tool.
//
// The operations on the models of a project.
// One export for each operation, named after its id (model.x is modelX), so a
// bundler keeps only those a page uses.

import type { ViewerTransform } from '../engine/viewer-api.js';
import type { ExportFormat } from '../model/models.js';
import * as loading from '../model/load.js';
import * as models from '../model/models.js';
import { defineOperation, needsEngine, needsViewer } from './operation.js';

/**
 * Loads a model or a project from a File or a URL: .ifc, .ifcview, .ifcfed or .zip. A model is added; a project replaces what is there.
 *
 * @category model
 */
export const modelLoad = /* @__PURE__ */ defineOperation( {
	id: 'model.load',
	label: 'Load Model',
	available: needsEngine,
	run: ( project, { source }: { source: ( Blob & { name: string } ) | string } ) => loading.loadModel( project, source ),
} );

/**
 * Adds an empty IFC4 model (project, site, building, storey) to the project.
 *
 * @category model
 */
export const modelNew = /* @__PURE__ */ defineOperation( {
	id: 'model.new',
	label: 'New Model',
	available: needsEngine,
	run: ( project ) => loading.newModel( project ),
} );

/**
 * Hides or shows one whole model, and remembers it in the project.
 *
 * @category model
 */
export const modelSetHidden = /* @__PURE__ */ defineOperation( {
	id: 'model.setHidden',
	label: 'Hide Model',
	undoable: true,
	run: ( project, { modelId, hidden = true }: { modelId: string, hidden?: boolean } ) => models.setModelHidden( project, modelId, hidden ),
} );

/**
 * Moves, rotates or re-pivots one model. With a null transform, the model goes back where its file puts it.
 *
 * @category model
 */
export const modelSetTransform = /* @__PURE__ */ defineOperation( {
	id: 'model.setTransform',
	label: 'Set Model Transform',
	undoable: true,
	available: needsViewer,
	run: ( project, { modelId, transform }: { modelId: string, transform: Partial<ViewerTransform> | null } ) => models.setModelTransform( project, modelId, transform ),
} );

/**
 * Gives one model the name that the project shows. The file name does not change.
 *
 * @category model
 */
export const modelRename = /* @__PURE__ */ defineOperation( {
	id: 'model.rename',
	label: 'Rename Model',
	undoable: true,
	run: ( project, { modelId, name }: { modelId: string, name: string } ) => models.renameModel( project, modelId, name ),
} );

/**
 * Takes one model out of the project and the viewer, and closes its live file. Undo does not bring it back.
 *
 * @category model
 */
export const modelRemove = /* @__PURE__ */ defineOperation( {
	id: 'model.remove',
	label: 'Remove Model',
	run: ( project, { modelId }: { modelId: string } ) => models.removeModel( project, modelId ),
} );

/**
 * One model as a File: its .ifc (with every edit), its .ifcview, or both in one zip.
 *
 * @category model
 */
export const modelExport = /* @__PURE__ */ defineOperation( {
	id: 'model.export',
	label: 'Export Model',
	run: ( project, { modelId, format }: { modelId: string, format: ExportFormat } ) => models.exportModel( project, modelId, format ),
} );
