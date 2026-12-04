// This file was generated with the assistance of an AI coding tool.
//
// The models of a project: list, show, place, group, rename, export and
// remove them. Placement, visibility and groups are saved; the viewer follows.
//
//   await setModelHidden( project, modelId );
//   const group = addGroup( project, 'Site' );
//   setModelGroup( project, modelId, group );
//   const file = await exportModel( project, modelId, 'ifc' );

import { fromViewerTransform } from '../engine/reconcile.js';
import { modelBytes } from '../engine/access.js';
import { objectIdsOf } from '../engine/objects.js';
import { objectRows, whenSettled, untrackModel } from '../engine/engine.js';
import type { ViewerTransform } from '../engine/viewer-api.js';
import { bonsaiError } from '../project/errors.js';
import { findModel } from '../project/saved.js';
import { newId } from '../project/paths.js';
import { update } from '../project/project.js';
import type { Group, ModelEntry, Project } from '../project/types.js';

const done = ( project: Project ): Promise<void> => ( project.engine ? whenSettled( project.engine ) : Promise.resolve() );

function entryOf( project: Project, modelId: string ): ModelEntry {

	const model = findModel( project.saved, modelId );
	if ( ! model ) throw bonsaiError( 'NOT_FOUND', `no model "${ modelId }"` );
	return model;

}

// Changes the entry of one model.
function changeModel( project: Project, modelId: string, change: ( model: ModelEntry ) => void ): void {

	entryOf( project, modelId );
	update( project, ( draft ) => {

		const model = draft.saved.federation.models.find( ( item ) => item.id === modelId );
		if ( model ) change( model );

	} );

}

/** One model as listModels() gives it. */
export interface ModelListRow {
	modelId: string;
	name: string;
	/** the project setting */
	visible: boolean;
	/** its IFC file is open */
	live: boolean;
	/** its IFC file was edited */
	edited: boolean;
}

/** The loaded models. */
export function listModels( project: Project ): ModelListRow[] {

	return project.current.models.map( ( model ) => {

		const entry = findModel( project.saved, model.id );
		return { modelId: model.id, name: entry?.displayName ?? model.name, visible: entry?.visible !== false, live: model.live, edited: model.revision > 0 };

	} );

}

/** Hides a whole model, or shows it with hidden false. */
export async function setModelHidden( project: Project, modelId: string, hidden = true ): Promise<void> {

	changeModel( project, modelId, ( model ) => {

		model.visible = ! hidden;

	} );
	await done( project );

}

/**
 * Moves, rotates or re-pivots a model: rotate about pivot, then slide so
 * point a lands on b. null puts it back where its file puts it.
 */
export async function setModelTransform( project: Project, modelId: string, transform: Partial<ViewerTransform> | null ): Promise<void> {

	changeModel( project, modelId, ( model ) => {

		model.transform = fromViewerTransform( transform );

	} );
	await done( project );

}

/** Renames a model in the federation. One revision. */
export function renameModel( project: Project, modelId: string, name: string ): void {

	const displayName = String( name ?? '' ).trim();
	if ( ! displayName ) throw bonsaiError( 'INVALID_ARGUMENT', 'a name is required' );
	changeModel( project, modelId, ( model ) => {

		model.displayName = displayName;

	} );

}

/** Takes a model out of the project and the viewer, and closes its live file. */
export async function removeModel( project: Project, modelId: string ): Promise<void> {

	entryOf( project, modelId );
	const engine = project.engine;
	const sourceId = engine?.models.get( modelId )?.sourceId;
	if ( engine?.viewer && sourceId != null ) {

		const ids = objectIdsOf( await objectRows( engine ), sourceId );
		if ( ids.length ) engine.viewer.removeObjects( ids );
		engine.viewer.clearAssemblies( sourceId );
		engine.viewer.requestRedraw();

	}

	untrackModel( project, modelId );
	update( project, ( draft ) => {

		draft.saved.federation.models = draft.saved.federation.models.filter( ( model ) => model.id !== modelId );
		delete draft.saved.objects[ modelId ];

	} );

}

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

/** A new group, at the top or in the group `parentId`. Returns its id. */
export function addGroup( project: Project, name: string, parentId = '' ): string {

	if ( parentId && ! findGroup( project.saved.federation.groups, parentId ) ) throw bonsaiError( 'NOT_FOUND', `no group "${ parentId }"` );
	const group: Group = { id: newId(), displayName: String( name ?? '' ).trim() || 'Group', visible: true, children: [] };
	update( project, ( draft ) => {

		const { groups } = draft.saved.federation;
		( parentId ? findGroup( groups, parentId )!.children : groups ).push( group );

	} );
	return group.id;

}

/** Removes a group and the groups in it; their models belong to no group. */
export function removeGroup( project: Project, groupId: string ): void {

	const group = findGroup( project.saved.federation.groups, groupId );
	if ( ! group ) throw bonsaiError( 'NOT_FOUND', `no group "${ groupId }"` );
	const gone = new Set( groupIds( group ) );
	const prune = ( groups: Group[] ): Group[] => groups.filter( ( item ) => item.id !== groupId ).map( ( item ) => ( { ...item, children: prune( item.children ) } ) );
	update( project, ( draft ) => {

		const federation = draft.saved.federation;
		federation.groups = prune( federation.groups );
		for ( const model of federation.models ) if ( gone.has( model.groupId ) ) model.groupId = '';

	} );

}

/** Hides a group and every model in it, or shows it with hidden false. */
export async function setGroupHidden( project: Project, groupId: string, hidden = true ): Promise<void> {

	if ( ! findGroup( project.saved.federation.groups, groupId ) ) throw bonsaiError( 'NOT_FOUND', `no group "${ groupId }"` );
	update( project, ( draft ) => {

		findGroup( draft.saved.federation.groups, groupId )!.visible = ! hidden;

	} );
	await done( project );

}

/** Puts a model in a group; '' takes it out of any. */
export function setModelGroup( project: Project, modelId: string, groupId: string ): void {

	if ( groupId && ! findGroup( project.saved.federation.groups, groupId ) ) throw bonsaiError( 'NOT_FOUND', `no group "${ groupId }"` );
	changeModel( project, modelId, ( model ) => {

		model.groupId = groupId;

	} );

}

// EXPORT

/** What exportModel() writes: the IFC, the .ifcview, or both in a zip. */
export type ExportFormat = 'ifc' | 'view' | 'zip';

/** One model as a File: its .ifc (with every edit), its .ifcview, or both in one zip. */
export async function exportModel( project: Project, modelId: string, format: ExportFormat ): Promise<File> {

	if ( ! project.current.models.some( ( model ) => model.id === modelId ) ) throw bonsaiError( 'NOT_FOUND', `no model "${ modelId }"` );
	const { ifc, view } = modelBytes( project, modelId );
	if ( format === 'ifc' ) {

		if ( ! ifc ) throw bonsaiError( 'NOT_FOUND', 'the model has no .ifc' );
		return new File( [ ifc.data as BlobPart ], ifc.name );

	}

	if ( format === 'view' ) {

		if ( ! view ) throw bonsaiError( 'NOT_FOUND', 'the model has no up-to-date .ifcview' );
		return new File( [ view.data as BlobPart ], view.name );

	}

	if ( format !== 'zip' ) throw bonsaiError( 'INVALID_ARGUMENT', `unknown format "${ String( format ) }"` );
	if ( ! ifc || ! view ) throw bonsaiError( 'NOT_FOUND', 'a zip needs both the .ifc and the .ifcview' );
	const { writeStoredZip } = await import( '../project/files/zip.js' );
	return new File( [ writeStoredZip( [ ifc, view ] ) as BlobPart ], `${ ifc.name.replace( /\.ifc$/i, '' ) }.zip`, { type: 'application/zip' } );

}
