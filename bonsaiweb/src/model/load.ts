// This file was generated with the assistance of an AI coding tool.
//
// Loading a model: the engine draws it, then the context takes it. The live
// file of a drawn model opens on request: openLiveFile(), closeLiveFile().
//
//   .ifc       the worker streams its geometry into the viewer, which writes
//              an .ifcview of it. With no viewer, the live file opens: it is
//              all there is of the model.
//   .ifcview   the viewer draws it.
//   .zip       a context: an .ifcfed and the files it names (./open.ts);
//              with no .ifcfed, one model: an .ifc and its .ifcview.
//   .ifcfed    a context with no model bytes.

import { engineModel, reportFailure, setModelAssemblies, trackModel } from '../engine/engine.js';
import { loadIfcLayer, modelBytes } from '../engine/access.js';
import { streamGeometry } from '../engine/geometry.js';
import type { Engine, NamedBytes } from '../engine/types.js';
import type { File as IfcFile } from '@aeco-dev/ifcopenshell';
import { findModel } from '../context/data.js';
import { bonsaiError } from '../context/errors.js';
import { createLogger } from '../context/log.js';
import { emit } from '../context/signals.js';
import { basename, isContextPath, newId, normalizeRelativePath } from '../context/paths.js';
import { update } from '../context/context.js';
import type { Context, ContextData, ModelEntry } from '../context/types.js';
import { defineOperation, needsEngine } from '../context/operation.js';

/**
 * The entry of a file added outside a context: a local model whose path is
 * the file name. A `.ifc` arriving after its `.ifcview` takes over the path.
 * Returns the model id.
 */
export function addLocalModel( data: ContextData, filename: string, modelId: string | null = null ): string {

	const path = normalizeRelativePath( filename ) || 'model.ifc';
	const existing = modelId ? findModel( data, modelId ) : null;
	if ( existing ) {

		if ( /\.ifc$/i.test( path ) && /\.ifcview$/i.test( existing.path ) ) {

			if ( existing.displayName === basename( existing.path ) ) existing.displayName = basename( path );
			existing.path = path;

		}

		return existing.id;

	}

	const model: ModelEntry = {
		id: modelId ?? newId(),
		displayName: basename( path ) || path,
		connector: 'local',
		path,
		sourceData: {},
		transform: null,
		visible: true,
		groupId: '',
	};
	data.federation.models.push( model );
	return model.id;

}


const log = /* @__PURE__ */ createLogger( 'model' );

/** A model the engine has loaded, before a context takes it (addModel). */
export interface LoadedFiles {
	/** the file name, .ifc or .ifcview */
	name: string;
	/** @internal the viewer's handle, or null with no viewer */
	sourceId: number | null;
	/** the live IFC file, or null (an .ifcview alone, or a file ifcopenshell cannot open) */
	file: IfcFile | null;
	ifc: NamedBytes | null;
	view: NamedBytes | null;
	/** @internal the .ifcview the viewer is still writing, or null */
	pendingView: Promise<NamedBytes | null> | null;
}

/**
 * What an open gives: the context name, the ids of the models it added, and the
 * warnings.
 */
export interface Opened {
	name: string;
	modelIds: string[];
	warnings: string[];
}

/** What loadIfc() takes besides the file. */
export interface LoadIfcOptions {
	/**
	 * an .ifcview made from these bytes, for example from a context or a cache.
	 * The viewer draws it and does not stream the geometry.
	 */
	view?: NamedBytes | null;
	/** called as the viewer streams the geometry, from 0 to 1 */
	onProgress?: ( ratio: number ) => void;
}

const bytesOf = async ( blob: Blob ): Promise<Uint8Array> => new Uint8Array( await blob.arrayBuffer() );

export const sidecarName = ( ifcName: string ): string => ifcName.replace( /\.ifc$/i, '' ) + '.ifcview';

// The first model replaces the sample scene of the viewer.
const firstModel = ( engine: Engine ): boolean => engine.models.size === 0;

function progress( engine: Engine, ratio: number ): void {

	if ( engine.context ) emit( engine.context, 'modelLoadStarted', {
		source: 'convert',
		phase: ratio < 1 ? 'tessellating' : 'complete',
		message: ratio < 1 ? `Tessellating… ${ Math.round( ratio * 100 ) }%` : 'Geometry ready',
		ratio,
	} );

}

// Opens the live file. A file ifcopenshell cannot open stays drawn with no
// live file: the error signal says why.
async function openLive( engine: Engine, bytes: Uint8Array, name: string ): Promise<IfcFile | null> {

	try {

		return await ( await loadIfcLayer() ).openIfc( bytes, name, { lazy: true } );

	} catch ( error ) {

		reportFailure( engine, 'live', new Error( `${ name }: ${ ( error as Error )?.message ?? error }` ) );
		return null;

	}

}

/**
 * Fetches a URL as a File.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, fetchFile, loadModel } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 *
 * const file = await fetchFile( '/files/model.ifc' );   // a File named model.ifc
 * await loadModel( context, file );
 * ```
 */
export async function fetchFile( url: string, name?: string ): Promise<File> {

	const response = await fetch( url );
	if ( ! response.ok ) throw bonsaiError( 'FAILED', `fetch ${ url } failed: ${ response.status }` );
	const fallback = decodeURIComponent( url.split( '?' )[ 0 ]!.split( '/' ).pop() || '' );
	return new File( [ await response.arrayBuffer() ], name ?? ( fallback || 'model.ifc' ) );

}

/**
 * Draws an .ifc. When `view` is given, the viewer draws that .ifcview. Else the
 * worker converts the geometry, and the viewer draws it as it comes. With no
 * viewer, loadIfc() only opens the live file.
 *
 * @param source - the .ifc File
 * @param options - `view`: an .ifcview of these bytes, drawn in place of a new conversion; `onProgress`: called from 0 to 1
 *
 * @example
 * ```ts
 * import { addModel, createContext, createEngine, fetchFile, loadIfc } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 *
 * // the steps of loadModel(), for a progress bar of your own
 * const loaded = await loadIfc( engine, await fetchFile( '/model.ifc' ), {
 * 	onProgress: ( ratio ) => console.log( Math.round( ratio * 100 ), '%' ),
 * } );
 * const modelId = addModel( context, loaded );
 * ```
 */
export async function loadIfc( engine: Engine, source: Blob & { name: string }, { view: given = null, onProgress }: LoadIfcOptions = {} ): Promise<LoadedFiles> {

	const name = source.name;
	const bytes = await bytesOf( source );
	const ifc = { name, data: bytes };
	const api = engine.viewer;
	if ( ! api ) return { name, sourceId: null, file: await openLive( engine, bytes, name ), ifc, view: given, pendingView: null };

	const cache = engine.viewCache;
	const view = given ?? await cache?.get( bytes ).catch( () => null ) ?? null;
	if ( view ) {

		const sourceId = await api.addFile( new File( [ view.data as BlobPart ], view.name ), { replace: firstModel( engine ) } );
		return { name, sourceId, file: null, ifc, view, pendingView: null };

	}

	if ( firstModel( engine ) ) api.clearScene();
	const viewName = sidecarName( name );
	const { sourceId, sessionModelId } = api.streamBegin( { name: viewName } );
	// streamGeometry transfers the bytes it is given
	const result = await streamGeometry( engine, bytes.slice(), name, {
		onShapes: ( shapes ) => api.streamShapes( sessionModelId, shapes ),
		onProgress: ( ratio ) => {

			progress( engine, ratio );
			onProgress?.( ratio );

		},
	} ).catch( ( error: unknown ) => {

		api.streamCancel( sessionModelId );
		throw error;

	} );
	// the model is drawn now; the viewer writes its .ifcview in the background
	const pendingView = api.streamEnd( sessionModelId, { georef: result.georef, sidecar: true } )
		.then( async ( data ) => {

			if ( ! data ) return null;
			const written = { name: viewName, data };
			// a failed cache write only costs the next open
			await cache?.put( bytes, written ).catch( ( error: unknown ) => log.warn( `${ name }: .ifcview cache write failed:`, error ) );
			return written;

		} )
		.catch( ( error: unknown ) => {

			log.warn( `${ name }: no .ifcview:`, error );
			return null;

		} );
	return { name, sourceId, file: null, ifc, view: null, pendingView };

}

/**
 * Draws an .ifcview. It has no live file.
 *
 * @example
 * ```ts
 * import { addModel, createContext, createEngine, fetchFile, loadView } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 *
 * // an .ifcview draws at once: it has the geometry, not the IFC data
 * const loaded = await loadView( engine, await fetchFile( '/model.ifcview' ) );
 * addModel( context, loaded );
 * ```
 */
export async function loadView( engine: Engine, source: Blob & { name: string } ): Promise<LoadedFiles> {

	const api = engine.viewer;
	if ( ! api ) throw bonsaiError( 'NOT_ALLOWED', `${ source.name }: with no viewer, only .ifc files open` );
	const view = { name: source.name, data: await bytesOf( source ) };
	const sourceId = await api.addFile( source instanceof File ? source : new File( [ source ], source.name ), { replace: firstModel( engine ) } );
	return { name: source.name, sourceId, file: null, ifc: null, view, pendingView: null };

}

// An element assembly (a crane, a stair) selects as a whole; Shift reaches its parts.
async function useAssemblies( context: Context, modelId: string ): Promise<void> {

	const layer = await loadIfcLayer();
	// read the model after the wait: a close in the meantime disposes its file
	const model = context.engine && engineModel( context.engine, modelId );
	if ( ! context.engine?.viewer || ! model?.file ) return;
	setModelAssemblies( context, modelId, layer.assemblyTree( model.file ) );

}

/**
 * Adds a loaded model to the context: its entry in the federation (a new
 * one, or the entry `modelId` of an opening context), its record in
 * context.models. Returns the model id.
 *
 * @param loaded - what loadIfc() or loadView() returned
 * @param options - `modelId`: the id to give the model; a new one when not given
 *
 * @example
 * ```ts
 * import { addModel, createContext, createEngine, fetchFile, loadIfc } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 *
 * const loaded = await loadIfc( engine, await fetchFile( '/model.ifc' ) );
 * const modelId = addModel( context, loaded );     // the model is in context.federation.models
 * console.log( modelId );
 * ```
 */
export function addModel( context: Context, loaded: LoadedFiles, { modelId = null }: { modelId?: string | null } = {} ): string {

	const name = loaded.ifc?.name ?? loaded.name;
	let id = '';
	update( context, ( draft ) => {

		id = addLocalModel( draft, name, modelId );

	} );
	const held = trackModel( context, { modelId: id, name, sourceId: loaded.sourceId, file: loaded.file, ifc: loaded.ifc, view: loaded.view } );
	if ( loaded.pendingView ) held.viewWritten = loaded.pendingView.then( ( view ) => {

		if ( view && context.engine?.models.get( id ) === held ) held.view = view;

	} );
	if ( loaded.file ) liveReady( context, id, name );
	return id;

}

function liveReady( context: Context, modelId: string, name: string ): void {

	emit( context, 'liveIfcReady', { modelId, name } );
	useAssemblies( context, modelId ).catch( ( error ) => context.engine && reportFailure( context.engine, 'assemblies', error ) );

}

function setLive( context: Context, modelId: string, live: boolean ): void {

	update( context, ( draft ) => {

		const model = draft.models.find( ( item ) => item.id === modelId );
		if ( model ) model.live = live;

	} );

}

/**
 * Opens the live file of a model from its .ifc. Property sets, the spatial
 * tree, element assemblies and edits need the live file. Returns false when
 * IfcOpenShell cannot open the file; the `error` signal gives the reason.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, liveFile, loadModel, openLiveFile } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * const modelId = ( await loadModel( context, '/model.ifc' ) ).modelIds[ 0 ];
 *
 * if ( await openLiveFile( context, modelId ) ) console.log( liveFile( context, modelId )?.schema );
 * ```
 *
 * @function
 */
export const openLiveFile = /* @__PURE__ */ defineOperation( {
	id: 'openLiveFile',
	label: 'Open Live File',
	available: needsEngine,
	run: async ( context: Context, modelId: string ): Promise<boolean> => {

		const engine = context.engine!;
		const held = engineModel( engine, modelId );
		if ( ! held?.ifc ) throw bonsaiError( 'NOT_FOUND', `model "${ modelId }" has no .ifc` );
		if ( held.file ) return true;
		const file = await openLive( engine, held.ifc.data, held.ifc.name );
		// the model can go, or open, while the file parses
		if ( engine.models.get( modelId ) !== held || held.file ) {

			file?.dispose();
			return held.file !== null;

		}

		if ( ! file ) return false;
		held.file = file;
		setLive( context, modelId, true );
		liveReady( context, modelId, held.ifc.name );
		return true;

	},
} );

/**
 * Closes the live file of a model; the model stays drawn. The edits are not
 * lost: the model keeps the edited file as its .ifc.
 *
 * @example
 * ```ts
 * import { closeLiveFile, createContext, createEngine, liveFile, loadModel, openLiveFile } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * const modelId = ( await loadModel( context, '/model.ifc' ) ).modelIds[ 0 ];
 * await openLiveFile( context, modelId );
 *
 * closeLiveFile( context, modelId );               // frees its memory; the geometry stays
 * console.log( liveFile( context, modelId ) );     // null
 * ```
 *
 * @function
 */
export const closeLiveFile = /* @__PURE__ */ defineOperation( {
	id: 'closeLiveFile',
	label: 'Close Live File',
	available: needsEngine,
	run: ( context: Context, modelId: string ): void => {

		const held = context.engine!.models.get( modelId );
		if ( ! held?.file ) return;
		held.ifc = modelBytes( context, modelId ).ifc;
		held.file.dispose();
		held.file = null;
		setLive( context, modelId, false );

	},
} );

/**
 * Loads a model or a context from a File or a URL: .ifc, .ifcview, .ifcfed
 * or .zip. A model is added; a context replaces what is there.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, loadModel } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 *
 * // a URL, or a File: .ifc, .ifcview, .ifcfed or a context .zip
 * const opened = await loadModel( context, '/model.ifc' );
 * console.log( opened.name, opened.modelIds, opened.warnings );
 * ```
 *
 * @function
 */
export const loadModel = /* @__PURE__ */ defineOperation( {
	id: 'loadModel',
	label: 'Load Model',
	available: needsEngine,
	run: async ( context: Context, source: ( Blob & { name: string } ) | string ): Promise<Opened> => {

		const engine = context.engine;
		if ( ! engine?.alive ) throw bonsaiError( 'NOT_ALLOWED', 'the context has no engine' );
		emit( context, 'modelLoadStarted', { source: typeof source === 'string' ? 'url' : 'file', name: typeof source === 'string' ? source : source.name } );
		const file = typeof source === 'string' ? await fetchFile( source ) : source;
		const lower = file.name.toLowerCase();
		const model = ( modelId: string ): Opened => ( { name: file.name, modelIds: [ modelId ], warnings: [] } );
		if ( lower.endsWith( '.ifcview' ) ) return model( addModel( context, await loadView( engine, file ) ) );
		if ( lower.endsWith( '.ifc' ) ) return model( addModel( context, await loadIfc( engine, file ) ) );
		if ( lower.endsWith( '.zip' ) ) return ( await import( './open.js' ) ).openZip( context, file );
		if ( isContextPath( lower ) ) return ( await import( './open.js' ) ).openContext( context, file );

		throw bonsaiError( 'INVALID_ARGUMENT', `${ file.name }: not a model or a federation (.ifc, .ifcview, .ifcfed, .zip)` );

	},
} );

/**
 * Adds an empty IFC4 model (context, site, building, storey).
 *
 * @example
 * ```ts
 * import { createContext, createEngine, newModel } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 *
 * const { modelId, name } = await newModel( context );   // an empty IFC4 model: site, building, storey
 * console.log( modelId, name );
 * ```
 *
 * @function
 */
export const newModel = /* @__PURE__ */ defineOperation( {
	id: 'newModel',
	label: 'New Model',
	available: needsEngine,
	run: async ( context: Context ): Promise<{ modelId: string, name: string }> => {

		const engine = context.engine;
		if ( ! engine?.alive ) throw bonsaiError( 'NOT_ALLOWED', 'the context has no engine' );
		const used = new Set( context.models.map( ( model ) => model.name.toLowerCase() ) );
		let index = 1;
		while ( used.has( `${ index === 1 ? 'project' : `project ${ index }` }.ifc` ) ) index ++;
		const stem = index === 1 ? 'Project' : `Project ${ index }`;
		const file = await ( await loadIfcLayer() ).blankIfc( stem );
		// a source id of its own, so a later load does not take this model's
		const sourceId = engine.viewer?.registerFileSource( new Blob() ) ?? null;
		const name = `${ stem }.ifc`;
		const modelId = addModel( context, { name, sourceId, file, ifc: null, view: null, pendingView: null } );
		return { modelId, name };

	},
} );
