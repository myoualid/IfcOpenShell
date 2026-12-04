// This file was generated with the assistance of an AI coding tool.
//
// A whole project: open one, describe it, start an empty one.
//
//   const { modelIds, warnings } = await openProject( project, zipFile );
//   await openZip( project, zipFile );      // a project, or one model zip
//   clearProject( project );
//
// An open replaces the saved branch and every model. Undo (undo/) forgets
// its history on projectOpened.

import { applyPlacement, applyProject, whenDrawn, untrackModel } from '../engine/engine.js';
import { loadIfcLayer } from '../engine/access.js';
import type { Engine } from '../engine/types.js';
import type { FileEntry } from '../project/files/ifcfed.js';
import { basename, isProjectPath, lookupFile, sidecarPath } from '../project/paths.js';
import { blankSaved } from '../project/saved.js';
import { bonsaiError } from '../project/errors.js';
import { createLogger } from '../project/log.js';
import { emit } from '../project/signals.js';
import { isDirty, markSaved, replaceSaved, update } from '../project/project.js';
import type { Project } from '../project/types.js';
import { addModel, loadIfc, loadView, sidecarName } from './load.js';
import type { LoadedFiles, Opened } from './load.js';

const log = /* @__PURE__ */ createLogger( 'model' );

// Removes every model from the engine and the viewer.
function clearModels( project: Project, engine: Engine ): void {

	for ( const modelId of [ ...engine.models.keys() ] ) untrackModel( project, modelId );
	engine.early.clear();
	const api = engine.viewer;
	if ( ! api ) return;
	// clearScene keeps the hidden ids; a new model reuses none of them
	api.showAll();
	api.clearScene();
	api.clearAssemblies();

}

// The files of a project: those given, a zip's, or one .ifcfed.
async function entriesOf( source: FileEntry[] | ( Blob & { name: string } ) ): Promise<FileEntry[]> {

	if ( Array.isArray( source ) ) return source;
	const bytes = new Uint8Array( await source.arrayBuffer() );
	if ( ! source.name.toLowerCase().endsWith( '.zip' ) ) return [ { path: source.name, bytes } ];
	const { listZipEntries, readZipEntry } = await import( '../project/files/zip.js' );
	const entries: FileEntry[] = [];
	for ( const entry of listZipEntries( bytes ) ) {

		if ( entry.name && ! entry.name.endsWith( '/' ) ) entries.push( { path: entry.name, bytes: await readZipEntry( bytes, entry ) } );

	}

	return entries;

}

// One model of a project: its .ifcview alone, its .ifc with the .ifcview
// beside it, or its .ifc alone. null when the files do not have it.
async function loadEntry( engine: Engine, files: Map<string, Uint8Array>, path: string ): Promise<LoadedFiles | null> {

	const main = lookupFile( files, path );
	if ( ! main ) return null;
	const name = basename( path );
	const file = new File( [ main.bytes as BlobPart ], name );
	if ( /\.ifcview$/i.test( name ) ) return loadView( engine, file );
	const side = lookupFile( files, sidecarPath( path ) );
	return loadIfc( engine, file, { view: side ? { name: sidecarName( name ), data: side.bytes } : null } );

}

/** What openProject() takes besides the files. */
export interface OpenOptions {
	/** the project name when the files have none */
	label?: string;
}

/**
 * Opens a project: the files of a dropped folder as [ { path, bytes } ], a
 * zip, or an .ifcfed. Replaces the saved branch and every model.
 */
export async function openProject( project: Project, source: FileEntry[] | ( Blob & { name: string } ), { label }: OpenOptions = {} ): Promise<Opened> {

	const engine = project.engine;
	if ( ! engine?.alive ) throw new Error( 'openProject: the project has no engine' );
	const name = label ?? ( Array.isArray( source ) ? 'project.ifcfed' : source.name );
	emit( project, 'modelLoadStarted', { source: 'project', name } );
	const entries = await entriesOf( source );
	const { readProjectFiles } = await import( '../project/files/project-files.js' );
	const { saved, files, warnings } = readProjectFiles( entries, name );
	clearModels( project, engine );
	replaceSaved( project, saved, { revision: 0 } );
	update( project, ( draft ) => {

		draft.current.active = null;
		draft.current.selection = [];

	} );
	applyPlacement( engine );
	const modelIds: string[] = [];
	for ( const model of saved.federation.models ) {

		if ( model.connector !== 'local' ) {

			warnings.push( `${ model.displayName }: connector '${ model.connector }' is not loaded in the browser.` );
			continue;

		}

		const loaded = await loadEntry( engine, files, model.path );
		if ( ! loaded ) {

			warnings.push( `${ model.displayName }: missing ${ model.path }.` );
			continue;

		}

		modelIds.push( addModel( project, loaded, { modelId: model.id } ) );
		applyPlacement( engine );

	}

	// the home view goes on after the viewer's own framing of the last model
	const home = saved.federation.homeView;
	if ( home && engine.viewer ) void Promise.all( modelIds.map( ( id ) => whenDrawn( project, id ) ) ).then( () => engine.viewer?.setCamera( home ) );
	await applyProject( engine );
	markSaved( project );
	if ( warnings.length ) log.warn( warnings.join( '\n' ) );
	emit( project, 'projectOpened', { name: saved.federation.name, warnings } );
	return { name: saved.federation.name, modelIds, warnings };

}

/**
 * Opens a zip: a project when it holds an .ifcfed, which replaces what is
 * there; else one model, an .ifc with the .ifcview beside it or an .ifcview
 * alone, which is added as a model is. "Export model" writes such a zip.
 */
export async function openZip( project: Project, file: Blob & { name: string } ): Promise<Opened> {

	const engine = project.engine;
	if ( ! engine?.alive ) throw bonsaiError( 'NOT_ALLOWED', 'the project has no engine' );
	const entries = await entriesOf( file );
	if ( entries.some( ( entry ) => isProjectPath( entry.path ) ) ) return openProject( project, entries, { label: file.name } );
	const main = entries.find( ( entry ) => /\.ifc$/i.test( entry.path ) ) ?? entries.find( ( entry ) => /\.ifcview$/i.test( entry.path ) );
	if ( ! main ) throw bonsaiError( 'INVALID_ARGUMENT', `${ file.name }: no .ifcfed, .ifc or .ifcview inside` );
	const loaded = await loadEntry( engine, new Map( entries.map( ( entry ) => [ entry.path, entry.bytes ] ) ), main.path );
	return { name: file.name, modelIds: [ addModel( project, loaded! ) ], warnings: [] };

}

/** Removes every model and starts an empty, untitled project. */
export function clearProject( project: Project ): void {

	if ( project.engine ) clearModels( project, project.engine );
	replaceSaved( project, blankSaved(), { revision: 0 } );
	update( project, ( draft ) => {

		draft.current.active = null;
		draft.current.selection = [];
		draft.current.measure = null;

	} );
	markSaved( project );
	emit( project, 'projectOpened', { name: project.saved.federation.name, warnings: [] } );

}

/**
 * One model in names and counts: its schema, IFC project, and products by class.
 * null where its IFC file is not open.
 */
export interface ModelSummary {
	modelId: string;
	name: string;
	schema: string | null;
	project: string | null;
	products: number | null;
	types: Record<string, number> | null;
}

/** What describeProject() gives: the project in names and counts. */
export interface ProjectDescription {
	project: string;
	dirty: boolean;
	models: ModelSummary[];
	views: Array<{ id: string, name: string }>;
	selected: number;
	active: { guid: string, type: string | null, name: string | null } | null;
}

/**
 * What is loaded, in names and counts: each model with its schema, project
 * name and product classes, the views, the selection and the active element.
 */
export async function describeProject( project: Project ): Promise<ProjectDescription> {

	const { saved, current } = project;
	const live = current.models.some( ( model ) => model.live );
	const layer = live ? await loadIfcLayer() : null;
	const models = current.models.map( ( model ): ModelSummary => {

		const file = project.engine?.models.get( model.id )?.file;
		const summary = file && layer ? layer.summarizeFile( file ) : { schema: null, project: null, products: null, types: null };
		return { modelId: model.id, name: model.name, ...summary };

	} );
	const { active } = current;
	return {
		project: saved.federation.name,
		dirty: isDirty( project ),
		models,
		views: saved.views.map( ( view ) => ( { id: view.id, name: view.name } ) ),
		selected: current.selection.length,
		active: active?.guid ? { guid: active.guid, type: active.type ?? null, name: active.name ?? null } : null,
	};

}
