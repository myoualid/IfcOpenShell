// This file was generated with the assistance of an AI coding tool.
//
// A whole context: open one, describe it, start an empty one.
//
// An open replaces the data and every model. Undo (undo/) forgets its
// history on contextOpened.

import { applyPlacement, applyContext, untrackModel } from '../engine/engine.js';
import { loadIfcLayer } from '../engine/access.js';
import type { Engine } from '../engine/types.js';
import type { FileEntry } from '../context/files/ifcfed.js';
import { basename, isContextPath, lookupFile, sidecarPath } from '../context/paths.js';
import { blankData } from '../context/data.js';
import { bonsaiError } from '../context/errors.js';
import { createLogger } from '../context/log.js';
import { emit } from '../context/signals.js';
import { isDirty, markSaved, replaceData, update } from '../context/context.js';
import type { Context, ContextData } from '../context/types.js';
import { addModel, loadIfc, loadView, sidecarName } from './load.js';
import type { LoadedFiles, Opened } from './load.js';
import { defineOperation, needsEngine } from '../context/operation.js';

const log = /* @__PURE__ */ createLogger( 'model' );

// Removes every model from the engine and the viewer.
function clearModels( context: Context, engine: Engine ): void {

	for ( const modelId of [ ...engine.models.keys() ] ) untrackModel( context, modelId );
	engine.early.clear();
	engine.homeView = null;
	const api = engine.viewer;
	if ( ! api ) return;
	// clearScene keeps the hidden ids; a new model reuses none of them
	api.showAll();
	api.clearScene();
	api.clearAssemblies();

}

// The files of a context: those given, a zip's, or one .ifcfed.
async function entriesOf( source: FileEntry[] | ( Blob & { name: string } ) ): Promise<FileEntry[]> {

	if ( Array.isArray( source ) ) return source;
	const bytes = new Uint8Array( await source.arrayBuffer() );
	if ( ! source.name.toLowerCase().endsWith( '.zip' ) ) return [ { path: source.name, bytes } ];
	const { listZipEntries, readZipEntry } = await import( '../context/files/zip.js' );
	const entries: FileEntry[] = [];
	for ( const entry of listZipEntries( bytes ) ) {

		if ( entry.name && ! entry.name.endsWith( '/' ) ) entries.push( { path: entry.name, bytes: await readZipEntry( bytes, entry ) } );

	}

	return entries;

}

// One model of a context: its .ifcview alone, its .ifc with the .ifcview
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

/** What openContext() takes besides the files. */
export interface OpenOptions {
	/** the context name when the files have none */
	label?: string;
}

/**
 * Opens a context from the files of a dropped folder ([ { path, bytes } ]), a
 * zip, or an .ifcfed. It replaces the data and every model. The selection, the
 * views and the plugin data come back as they were saved.
 *
 * @param source - a context .zip or .ifcfed File, or a list of files as { path, bytes }
 * @param options - `label`: the context name when the files have none
 *
 * @example
 * ```ts
 * import { createContext, createEngine, openContext, pickFile } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 *
 * const file = await pickFile( '.zip,.ifcfed' );
 * if ( file ) {
 *
 * 	const opened = await openContext( context, file, { label: 'Site review' } );   // replaces all models
 * 	console.log( opened.name, opened.warnings );
 *
 * }
 * ```
 *
 * @function
 */
export const openContext = /* @__PURE__ */ defineOperation( {
	id: 'openContext',
	label: 'Open Federation',
	available: needsEngine,
	run: async ( context: Context, source: FileEntry[] | ( Blob & { name: string } ), { label }: OpenOptions = {} ): Promise<Opened> => {

		const engine = context.engine;
		if ( ! engine?.alive ) throw new Error( 'openContext: the context has no engine' );
		const name = label ?? ( Array.isArray( source ) ? 'federation.ifcfed' : source.name );
		emit( context, 'modelLoadStarted', { source: 'federation', name } );
		const entries = await entriesOf( source );
		const { readContextFiles } = await import( '../context/files/context-files.js' );
		const { data, files, warnings } = readContextFiles( entries, name );
		clearModels( context, engine );
		replaceData( context, data, { revision: 0 } );
		// the engine sets it when the viewer has drawn and framed the first model
		engine.homeView = data.federation.homeView;
		applyPlacement( engine );
		const modelIds: string[] = [];
		for ( const model of data.federation.models ) {

			if ( model.connector !== 'local' ) {

				warnings.push( `${ model.displayName }: connector '${ model.connector }' is not loaded in the browser.` );
				continue;

			}

			const loaded = await loadEntry( engine, files, model.path );
			if ( ! loaded ) {

				warnings.push( `${ model.displayName }: missing ${ model.path }.` );
				continue;

			}

			modelIds.push( addModel( context, loaded, { modelId: model.id } ) );
			applyPlacement( engine );

		}

		await applyContext( engine );
		markSaved( context );
		if ( warnings.length ) log.warn( warnings.join( '\n' ) );
		emit( context, 'contextOpened', { name: data.federation.name, warnings } );
		return { name: data.federation.name, modelIds, warnings };

	},
} );

/**
 * Reads the data of a saved context (a context .zip or an .ifcfed) and opens
 * no model: for example, to put the plugin data of the last visit on a model
 * that the page loads again.
 *
 * @param source - a context .zip or .ifcfed File, or a list of files as { path, bytes }
 *
 * @example
 * ```ts
 * import { createContext, createEngine, loadModel, opfsStorage, readContextData, update } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( null );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );   // the file as it is on the server now
 *
 * const copy = await opfsStorage( 'review' ).read();
 * if ( copy ) {
 *
 * 	const saved = await readContextData( copy );
 * 	update( context, ( draft ) => {
 *
 * 		draft.plugins = saved.plugins;   // the plugin data of the last visit
 *
 * 	} );
 *
 * }
 * ```
 */
export async function readContextData( source: FileEntry[] | ( Blob & { name: string } ) ): Promise<ContextData> {

	const { readContextFiles } = await import( '../context/files/context-files.js' );
	const name = Array.isArray( source ) ? 'federation.ifcfed' : source.name;
	return readContextFiles( await entriesOf( source ), name ).data;

}

/**
 * Opens a zip: a context when it holds an .ifcfed, which replaces what is
 * there; else one model, an .ifc with the .ifcview beside it or an .ifcview
 * alone, which is added as a model is. "Export model" writes such a zip.
 */
export async function openZip( context: Context, file: Blob & { name: string } ): Promise<Opened> {

	const engine = context.engine;
	if ( ! engine?.alive ) throw bonsaiError( 'NOT_ALLOWED', 'the context has no engine' );
	const entries = await entriesOf( file );
	if ( entries.some( ( entry ) => isContextPath( entry.path ) ) ) return openContext( context, entries, { label: file.name } );
	const main = entries.find( ( entry ) => /\.ifc$/i.test( entry.path ) ) ?? entries.find( ( entry ) => /\.ifcview$/i.test( entry.path ) );
	if ( ! main ) throw bonsaiError( 'INVALID_ARGUMENT', `${ file.name }: no .ifcfed, .ifc or .ifcview inside` );
	const loaded = await loadEntry( engine, new Map( entries.map( ( entry ) => [ entry.path, entry.bytes ] ) ), main.path );
	return { name: file.name, modelIds: [ addModel( context, loaded! ) ], warnings: [] };

}

/**
 * Removes every model and starts an empty, untitled context.
 *
 * @example
 * ```ts
 * import { clearContext, createContext, createEngine, loadModel } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * clearContext( context );   // no models, no views: a new context
 * ```
 *
 * @function
 */
export const clearContext = /* @__PURE__ */ defineOperation( {
	id: 'clearContext',
	label: 'New Federation',
	run: ( context: Context ): void => {

		if ( context.engine ) clearModels( context, context.engine );
		replaceData( context, blankData(), { revision: 0 } );
		update( context, ( draft ) => {

			draft.active = null;
			draft.selection = [];
			draft.measure = null;

		} );
		markSaved( context );
		emit( context, 'contextOpened', { name: context.federation.name, warnings: [] } );

	},
} );

/**
 * One model in names and counts: its schema, IfcProject name, and products by class.
 * null where its IFC file is not open.
 */
export interface ModelSummary {
	modelId: string;
	name: string;
	schema: string | null;
	/** the Name of its IfcProject */
	project: string | null;
	products: number | null;
	types: Record<string, number> | null;
}

/** What describeContext() gives: the context in names and counts. */
export interface ContextDescription {
	/** the name of the federation */
	name: string;
	dirty: boolean;
	models: ModelSummary[];
	views: Array<{ id: string, name: string }>;
	selected: number;
	active: { guid: string, type: string | null, name: string | null } | null;
}

/**
 * What is loaded, in names and counts: each model with its schema, IfcProject
 * name and product classes, the views, the selection and the active element.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, describeContext, loadModel } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * const { name, models, selected } = await describeContext( context );
 * console.log( name, models.length, 'models', selected, 'selected' );
 * ```
 */
export async function describeContext( context: Context ): Promise<ContextDescription> {

	const live = context.models.some( ( model ) => model.live );
	const layer = live ? await loadIfcLayer() : null;
	const models = context.models.map( ( model ): ModelSummary => {

		const file = context.engine?.models.get( model.id )?.file;
		const summary = file && layer ? layer.summarizeFile( file ) : { schema: null, project: null, products: null, types: null };
		return { modelId: model.id, name: model.name, ...summary };

	} );
	const { active } = context;
	return {
		name: context.federation.name,
		dirty: isDirty( context ),
		models,
		views: context.views.map( ( view ) => ( { id: view.id, name: view.name } ) ),
		selected: context.selection.length,
		active: active?.guid ? { guid: active.guid, type: active.type ?? null, name: active.name ?? null } : null,
	};

}
