// This file was generated with the assistance of an AI coding tool.
//
// What the domains share: the viewer of a project, the ids a function takes
// turned into GlobalIds by model, and the live IFC files.
//
//   const api = viewerOf( project );                       // NOT_ALLOWED with no viewer
//   const guids = await guidsByModelOf( project, ids );     // model id → GlobalIds
//   const found = findLive( project, guid );                // { modelId, file, entity } or null

import type { EntityInstance, File as IfcFile } from 'ifcopenshell';
import type * as ifc from '../ifc/layer.js';
import { bonsaiError } from '../project/errors.js';
import { update } from '../project/project.js';
import type { Project } from '../project/types.js';
import { modelIdOfSource, objectRows } from './engine.js';
import { guidsByModel, objectIdsOf } from './objects.js';
import type { ObjectRef } from './objects.js';
import type { Engine, NamedBytes } from './types.js';
import type { ObjectRow, ViewerApi } from './viewer-api.js';

export type IfcLayer = typeof ifc;

/**
 * The IFC layer, loaded on first use: a page that opens no IFC file never
 * downloads ifcopenshell.
 */
export const loadIfcLayer = (): Promise<IfcLayer> => import( '../ifc/layer.js' );

/**
 * The elements a function acts on: one GlobalId or a list. A GlobalId
 * names the element in every model that has it.
 */
export type Ids = string | readonly string[];

export const asList = ( ids: Ids | null | undefined ): string[] => ( ids == null ? [] : typeof ids === 'string' ? [ ids ] : [ ...ids ] );

export function engineOf( project: Project ): Engine {

	if ( ! project.engine?.alive ) throw bonsaiError( 'NOT_ALLOWED', 'the project has no engine' );
	return project.engine;

}

/** The viewer of the project's engine. */
export function viewerOf( project: Project ): ViewerApi {

	const api = project.engine?.alive ? project.engine.viewer : null;
	if ( ! api ) throw bonsaiError( 'NOT_ALLOWED', 'the viewer is not ready' );
	return api;

}

/** The ids given, or the selection when none are given. */
export function targetsOf( project: Project, ids: Ids | null | undefined ): string[] {

	const list = asList( ids );
	return list.length ? list : [ ...project.current.selection ];

}

/**
 * Every element row, with the id of the model it belongs to (null for a
 * source with no model).
 */
export async function rowsOf( project: Project ): Promise<Array<Omit<ObjectRow, 'sourceId'> & { modelId: string | null }>> {

	const engine = project.engine;
	if ( ! engine ) return [];
	return ( await objectRows( engine ) ).map( ( { sourceId, ...row } ) => ( { ...row, modelId: modelIdOfSource( engine, sourceId ) } ) );

}

/** objectIds or GlobalIds → model id → GlobalIds. */
export async function guidsByModelOf( project: Project, ids: Iterable<ObjectRef> ): Promise<Map<string, string[]>> {

	const engine = project.engine;
	if ( ! engine ) return new Map();
	return guidsByModel( await objectRows( engine ), ids, ( sourceId ) => modelIdOfSource( engine, sourceId ) );

}

/** The viewer objectIds of GlobalIds of one model. */
export async function objectIdsOfModel( project: Project, modelId: string, guids: Iterable<string> ): Promise<number[]> {

	const engine = project.engine;
	const model = engine?.models.get( modelId );
	if ( ! engine || model?.sourceId == null ) return [];
	return objectIdsOf( await objectRows( engine ), model.sourceId, guids );

}

/** The ids of the models of the project, in its order. */
export const modelIds = ( project: Project ): string[] => project.saved.federation.models.map( ( model ) => model.id );

/** The live file of a model, or null. */
export const liveFile = ( project: Project, modelId: string ): IfcFile | null => project.engine?.models.get( modelId )?.file ?? null;

/** The entity with this GlobalId in a live file, and its model, or null. */
export function findEntity( project: Project, guid: string, modelId: string | null = null ): { modelId: string, file: IfcFile, entity: EntityInstance } | null {

	if ( ! guid || ! project.engine ) return null;
	for ( const model of project.engine.models.values() ) {

		if ( ! model.file || ( modelId && model.modelId !== modelId ) ) continue;
		try {

			return { modelId: model.modelId, file: model.file, entity: model.file.byGuid( guid ) };

		} catch {

			// not in this file

		}

	}

	return null;

}

/**
 * Counts an edit of a model's live file: a save writes the file again, and
 * panels that show the model read it again.
 */
export function markFileEdited( project: Project, modelId: string ): void {

	update( project, ( draft ) => {

		const model = draft.current.models.find( ( item ) => item.id === modelId );
		if ( model ) model.revision += 1;

	} );

}

/**
 * The bytes of a model as they are now: what a save or an export writes.
 * The .ifc is the bytes as loaded while there is no edit, else the live
 * file written out; the .ifcview is there while it matches the live file.
 */
export function modelBytes( project: Project, modelId: string ): { ifc: NamedBytes | null, view: NamedBytes | null } {

	const held = project.engine?.models.get( modelId );
	const record = project.current.models.find( ( model ) => model.id === modelId );
	let ifc = held?.ifc ?? null;
	if ( held?.file && ( ! ifc || ( record?.revision ?? 0 ) > 0 ) ) {

		const name = ifc?.name || record?.name.replace( /\.ifcview$/i, '.ifc' ) || 'model.ifc';
		ifc = { name, data: new TextEncoder().encode( held.file.toString() ) };

	}

	return { ifc, view: held?.view && ! record?.viewStale ? held.view : null };

}

/** Sets a flag that the viewer can only flip: flips it when it differs. */
export function setFlag( value: boolean | undefined, read: () => boolean, flip: () => void ): void {

	if ( typeof value === 'boolean' && value !== Boolean( read() ) ) flip();

}
