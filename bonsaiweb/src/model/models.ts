// This file was generated with the assistance of an AI coding tool.
//
// The models of a context: list, show, place, group, rename, export and
// remove them. Placement, visibility and groups are saved; the viewer follows.

import { fromViewerTransform } from '../engine/reconcile.js';
import { modelBytes } from '../engine/access.js';
import { objectIdsOf } from '../engine/objects.js';
import { objectRows, whenSettled, untrackModel } from '../engine/engine.js';
import type { ViewerTransform } from '../engine/viewer-api.js';
import { bonsaiError } from '../context/errors.js';
import { findModel } from '../context/data.js';
import { newId } from '../context/paths.js';
import { update } from '../context/context.js';
import type { Group, ModelEntry, Context } from '../context/types.js';
import { defineOperation, needsViewer } from '../context/operation.js';

const done = ( context: Context ): Promise<void> => ( context.engine ? whenSettled( context.engine ) : Promise.resolve() );

function entryOf( context: Context, modelId: string ): ModelEntry {

	const model = findModel( context, modelId );
	if ( ! model ) throw bonsaiError( 'NOT_FOUND', `no model "${ modelId }"` );
	return model;

}

// Changes the entry of one model.
function changeModel( context: Context, modelId: string, change: ( model: ModelEntry ) => void ): void {

	entryOf( context, modelId );
	update( context, ( draft ) => {

		const model = draft.federation.models.find( ( item ) => item.id === modelId );
		if ( model ) change( model );

	} );

}

/** One model as listModels() gives it. */
export interface ModelListRow {
	modelId: string;
	name: string;
	/** false when the model is hidden in the context */
	visible: boolean;
	/** its live file is open */
	live: boolean;
	/** it has an .ifc: openLiveFile() can open its live file */
	ifc: boolean;
	/** its IFC file was edited */
	edited: boolean;
}

/**
 * The loaded models.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, listModels, loadModel } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * for ( const row of listModels( context ) ) console.log( row.name, row.visible ? 'shown' : 'hidden', row.live ? 'live' : '' );
 * ```
 */
export function listModels( context: Context ): ModelListRow[] {

	return context.models.map( ( model ) => {

		const entry = findModel( context, model.id );
		return { modelId: model.id, name: entry?.displayName ?? model.name, visible: entry?.visible !== false, live: model.live, ifc: !! context.engine?.models.get( model.id )?.ifc, edited: model.revision > 0 };

	} );

}

/**
 * Hides a whole model, or shows it with hidden false.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, loadModel, setModelHidden } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * const modelId = ( await loadModel( context, '/model.ifc' ) ).modelIds[ 0 ];
 *
 * await setModelHidden( context, modelId );          // hide
 * await setModelHidden( context, modelId, false );   // show
 * ```
 *
 * @function
 */
export const setModelHidden = /* @__PURE__ */ defineOperation( {
	id: 'setModelHidden',
	label: 'Hide Model',
	undoable: true,
	run: async ( context: Context, modelId: string, hidden = true ): Promise<void> => {

		changeModel( context, modelId, ( model ) => {

			model.visible = ! hidden;

		} );
		await done( context );

	},
} );

/**
 * Moves or rotates a model: it turns the model about `pivot`, then moves it so
 * that point `a` goes to point `b`. null puts the model back at the position in
 * its file.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, loadModel, setModelTransform } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * const modelId = ( await loadModel( context, '/model.ifc' ) ).modelIds[ 0 ];
 *
 * // turn 90 degrees about the origin, then move 10 m along x
 * await setModelTransform( context, modelId, { rotationDeg: [ 0, 0, 90 ], a: [ 0, 0, 0 ], b: [ 10, 0, 0 ] } );
 * await setModelTransform( context, modelId, null );   // back to where the file puts it
 * ```
 *
 * @function
 */
export const setModelTransform = /* @__PURE__ */ defineOperation( {
	id: 'setModelTransform',
	label: 'Set Model Transform',
	undoable: true,
	available: needsViewer,
	run: async ( context: Context, modelId: string, transform: Partial<ViewerTransform> | null ): Promise<void> => {

		changeModel( context, modelId, ( model ) => {

			model.transform = fromViewerTransform( transform );

		} );
		await done( context );

	},
} );

/**
 * Renames a model in the federation. It is one undo step.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, loadModel, renameModel } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * const modelId = ( await loadModel( context, '/model.ifc' ) ).modelIds[ 0 ];
 *
 * renameModel( context, modelId, 'Structure' );
 * ```
 *
 * @function
 */
export const renameModel = /* @__PURE__ */ defineOperation( {
	id: 'renameModel',
	label: 'Rename Model',
	undoable: true,
	run: ( context: Context, modelId: string, name: string ): void => {

		const displayName = name.trim();
		if ( ! displayName ) throw bonsaiError( 'INVALID_ARGUMENT', 'a name is required' );
		changeModel( context, modelId, ( model ) => {

			model.displayName = displayName;

		} );

	},
} );

/**
 * Takes a model out of the context and the viewer, and closes its live file.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, loadModel, removeModel } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * const modelId = ( await loadModel( context, '/model.ifc' ) ).modelIds[ 0 ];
 *
 * await removeModel( context, modelId );
 * console.log( context.federation.models.length );   // 0
 * ```
 *
 * @function
 */
export const removeModel = /* @__PURE__ */ defineOperation( {
	id: 'removeModel',
	label: 'Remove Model',
	run: async ( context: Context, modelId: string ): Promise<void> => {

		entryOf( context, modelId );
		const engine = context.engine;
		const sourceId = engine?.models.get( modelId )?.sourceId;
		if ( engine?.viewer && sourceId != null ) {

			const ids = objectIdsOf( await objectRows( engine ), sourceId );
			if ( ids.length ) engine.viewer.removeObjects( ids );
			engine.viewer.clearAssemblies( sourceId );
			engine.viewer.requestRedraw();

		}

		untrackModel( context, modelId );
		update( context, ( draft ) => {

			draft.federation.models = draft.federation.models.filter( ( model ) => model.id !== modelId );
			delete draft.objects[ modelId ];

		} );

	},
} );

// GROUPS

function findGroup( groups: Group[], groupId: string ): Group | null {

	for ( const group of groups ) {

		if ( group.id === groupId ) return group;
		const nested = findGroup( group.children, groupId );
		if ( nested ) return nested;

	}

	return null;

}

function groupIds( group: Group ): string[] {

	return [ group.id, ...group.children.flatMap( groupIds ) ];

}

/**
 * A new group, at the top or in the group `parentId`. Returns its id.
 *
 * @example
 * ```ts
 * import { addGroup, createContext, createEngine, loadModel, setModelGroup } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * const modelId = ( await loadModel( context, '/model.ifc' ) ).modelIds[ 0 ];
 *
 * const building = addGroup( context, 'Building A' );
 * const floors = addGroup( context, 'Floors', building );   // a group in a group
 * setModelGroup( context, modelId, floors );
 * ```
 */
export function addGroup( context: Context, name: string, parentId = '' ): string {

	if ( parentId && ! findGroup( context.federation.groups, parentId ) ) throw bonsaiError( 'NOT_FOUND', `no group "${ parentId }"` );
	const group: Group = { id: newId(), displayName: name.trim() || 'Group', visible: true, children: [] };
	update( context, ( draft ) => {

		const { groups } = draft.federation;
		( parentId ? findGroup( groups, parentId )!.children : groups ).push( group );

	} );
	return group.id;

}

/**
 * Removes a group and the groups in it; their models belong to no group.
 *
 * @example
 * ```ts
 * import { addGroup, createContext, removeGroup } from '@aeco-dev/bonsaiweb';
 *
 * const context = createContext();
 * const groupId = addGroup( context, 'Old' );
 * removeGroup( context, groupId );   // its models then belong to no group
 * ```
 */
export function removeGroup( context: Context, groupId: string ): void {

	const group = findGroup( context.federation.groups, groupId );
	if ( ! group ) throw bonsaiError( 'NOT_FOUND', `no group "${ groupId }"` );
	const gone = new Set( groupIds( group ) );
	const prune = ( groups: Group[] ): Group[] => groups.filter( ( item ) => item.id !== groupId ).map( ( item ) => ( { ...item, children: prune( item.children ) } ) );
	update( context, ( draft ) => {

		const federation = draft.federation;
		federation.groups = prune( federation.groups );
		for ( const model of federation.models ) if ( gone.has( model.groupId ) ) model.groupId = '';

	} );

}

/**
 * Hides a group and every model in it, or shows it with hidden false.
 *
 * @example
 * ```ts
 * import { addGroup, createContext, createEngine, loadModel, setGroupHidden, setModelGroup } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * const modelId = ( await loadModel( context, '/model.ifc' ) ).modelIds[ 0 ];
 * const groupId = addGroup( context, 'Structure' );
 * setModelGroup( context, modelId, groupId );
 *
 * await setGroupHidden( context, groupId );          // hides each model in the group
 * await setGroupHidden( context, groupId, false );
 * ```
 */
export async function setGroupHidden( context: Context, groupId: string, hidden = true ): Promise<void> {

	if ( ! findGroup( context.federation.groups, groupId ) ) throw bonsaiError( 'NOT_FOUND', `no group "${ groupId }"` );
	update( context, ( draft ) => {

		findGroup( draft.federation.groups, groupId )!.visible = ! hidden;

	} );
	await done( context );

}

/**
 * Puts a model in a group; '' takes it out of any.
 *
 * @example
 * ```ts
 * import { addGroup, createContext, createEngine, loadModel, setModelGroup } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * const modelId = ( await loadModel( context, '/model.ifc' ) ).modelIds[ 0 ];
 *
 * setModelGroup( context, modelId, addGroup( context, 'Architecture' ) );
 * setModelGroup( context, modelId, '' );   // '' is the top level
 * ```
 */
export function setModelGroup( context: Context, modelId: string, groupId: string ): void {

	if ( groupId && ! findGroup( context.federation.groups, groupId ) ) throw bonsaiError( 'NOT_FOUND', `no group "${ groupId }"` );
	changeModel( context, modelId, ( model ) => {

		model.groupId = groupId;

	} );

}

// EXPORT

/** What exportModel() writes: the IFC, the .ifcview, or both in a zip. */
export type ExportFormat = 'ifc' | 'view' | 'zip';

/**
 * One model as a File: its .ifc (with every edit), its .ifcview, or both in one zip.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, download, exportModel, loadModel } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * const modelId = ( await loadModel( context, '/model.ifc' ) ).modelIds[ 0 ];
 *
 * const file = await exportModel( context, modelId, 'ifc' );   // 'ifc', 'view' or 'zip'
 * download( file, file.name );
 * ```
 *
 * @function
 */
export const exportModel = /* @__PURE__ */ defineOperation( {
	id: 'exportModel',
	label: 'Export Model',
	run: async ( context: Context, modelId: string, format: ExportFormat ): Promise<File> => {

		if ( ! context.models.some( ( model ) => model.id === modelId ) ) throw bonsaiError( 'NOT_FOUND', `no model "${ modelId }"` );
		// right after an open, the viewer can still write the .ifcview
		if ( format !== 'ifc' ) await context.engine?.models.get( modelId )?.viewWritten;
		const { ifc, view } = modelBytes( context, modelId );
		if ( format === 'ifc' ) {

			if ( ! ifc ) throw bonsaiError( 'NOT_FOUND', 'the model has no .ifc' );
			return new File( [ ifc.data as BlobPart ], ifc.name );

		}

		if ( format === 'view' ) {

			if ( ! view ) throw bonsaiError( 'NOT_FOUND', 'the model has no up-to-date .ifcview' );
			return new File( [ view.data as BlobPart ], view.name );

		}

		if ( ! ifc || ! view ) throw bonsaiError( 'NOT_FOUND', 'a zip needs both the .ifc and the .ifcview' );
		const { writeStoredZip } = await import( '../context/files/zip.js' );
		return new File( [ writeStoredZip( [ ifc, view ] ) as BlobPart ], `${ ifc.name.replace( /\.ifc$/i, '' ) }.zip`, { type: 'application/zip' } );

	},
} );
