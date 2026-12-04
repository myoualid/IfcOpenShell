// This file was generated with the assistance of an AI coding tool.
//
// Loading a model: the engine draws it and opens its IFC file, then the
// project takes it.
//
//   const modelId = addModel( project, await loadIfc( engine, file ) );
//   const { modelIds } = await loadModel( project, 'https://…/house.ifc' );   // any type
//
//   .ifc       the worker streams its geometry into the viewer, which writes
//              an .ifcview of it; the live file opens alongside. With no
//              viewer, the live file only.
//   .ifcview   the viewer draws it.
//   .zip       a project: an .ifcfed and the files it names (./project.ts);
//              with no .ifcfed, one model: an .ifc and its .ifcview.
//   .ifcfed    a project with no model bytes.

import { whenDrawn, engineModel, objectRows, reportFailure, trackModel } from '../engine/engine.js';
import { loadIfcLayer } from '../engine/access.js';
import { streamGeometry } from '../engine/geometry.js';
import type { Engine, NamedBytes } from '../engine/types.js';
import type { File as IfcFile } from 'ifcopenshell';
import { addLocalModel } from '../project/saved.js';
import { bonsaiError } from '../project/errors.js';
import { createLogger } from '../project/log.js';
import { emit } from '../project/signals.js';
import { isProjectPath } from '../project/paths.js';
import { update } from '../project/project.js';
import type { Project } from '../project/types.js';

const log = /* @__PURE__ */ createLogger( 'model' );

/** A model the engine has loaded, before a project takes it (addModel). */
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

/** What an open gives. */
export interface Opened {
	name: string;
	modelIds: string[];
	warnings: string[];
}

/** What loadIfc() takes besides the file. */
export interface LoadIfcOptions {
	/** an .ifcview of these bytes (a project's, a cache's): drawn in place of a stream */
	view?: NamedBytes | null;
	/** called as the viewer streams the geometry, from 0 to 1 */
	onProgress?: ( ratio: number ) => void;
}

const bytesOf = async ( blob: Blob ): Promise<Uint8Array> => new Uint8Array( await blob.arrayBuffer() );

export const sidecarName = ( ifcName: string ): string => ifcName.replace( /\.ifc$/i, '' ) + '.ifcview';

// The first model replaces the sample scene of the viewer.
const firstModel = ( engine: Engine ): boolean => engine.models.size === 0;

function progress( engine: Engine, ratio: number ): void {

	if ( engine.project ) emit( engine.project, 'modelLoadStarted', {
		source: 'convert',
		phase: ratio < 1 ? 'tessellating' : 'complete',
		message: ratio < 1 ? `Tessellating… ${ Math.round( ratio * 100 ) }%` : 'Geometry ready',
		ratio,
	} );

}

// Opens the live file. A file ifcopenshell cannot open stays drawn with no
// live file: the error signal says why.
async function openLive( engine: Engine, task: Promise<IfcFile>, name: string ): Promise<IfcFile | null> {

	try {

		return await task;

	} catch ( error ) {

		reportFailure( engine, 'live', new Error( `${ name }: ${ ( error as Error )?.message ?? error }` ) );
		return null;

	}

}

/** Fetches a URL as a File. */
export async function fetchFile( url: string, name?: string ): Promise<File> {

	const response = await fetch( url );
	if ( ! response.ok ) throw bonsaiError( 'FAILED', `fetch ${ url } failed: ${ response.status }` );
	const fallback = decodeURIComponent( url.split( '?' )[ 0 ]!.split( '/' ).pop() || '' );
	return new File( [ await response.arrayBuffer() ], name ?? ( fallback || 'model.ifc' ) );

}

/**
 * Draws an .ifc and opens its live file. The viewer draws the .ifcview given,
 * or streams the geometry from the worker. With no viewer, the live file only.
 */
export async function loadIfc( engine: Engine, source: Blob & { name: string }, { view: given = null, onProgress }: LoadIfcOptions = {} ): Promise<LoadedFiles> {

	const name = source.name;
	const bytes = await bytesOf( source );
	const ifc = { name, data: bytes };
	const { openIfc } = await loadIfcLayer();
	// the parse blocks the main thread; it overlaps the stream
	const live = openIfc( bytes, name, { lazy: true } );
	live.catch( () => {} );
	const api = engine.viewer;
	if ( ! api ) return { name, sourceId: null, file: await openLive( engine, live, name ), ifc, view: given, pendingView: null };

	const cache = engine.viewCache;
	const view = given ?? await cache?.get( bytes ).catch( () => null ) ?? null;
	if ( view ) {

		const sourceId = await api.addFile( new File( [ view.data as BlobPart ], view.name ), { replace: firstModel( engine ) } );
		return { name, sourceId, file: await openLive( engine, live, name ), ifc, view, pendingView: null };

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
	return { name, sourceId, file: await openLive( engine, live, name ), ifc, view: null, pendingView };

}

/** Draws an .ifcview. It has no live file. */
export async function loadView( engine: Engine, source: Blob & { name: string } ): Promise<LoadedFiles> {

	const api = engine.viewer;
	if ( ! api ) throw bonsaiError( 'NOT_ALLOWED', `${ source.name }: with no viewer, only .ifc files open` );
	const view = { name: source.name, data: await bytesOf( source ) };
	const sourceId = await api.addFile( source instanceof File ? source : new File( [ source ], source.name ), { replace: firstModel( engine ) } );
	return { name: source.name, sourceId, file: null, ifc: null, view, pendingView: null };

}

// An element assembly (a crane, a stair) selects as a whole; Shift reaches its parts.
async function useAssemblies( project: Project, modelId: string ): Promise<void> {

	const engine = project.engine!;
	const model = engineModel( engine, modelId );
	if ( ! engine.viewer || ! model?.file || model.sourceId == null ) return;
	const nodes = ( await loadIfcLayer() ).assemblyTree( model.file );
	if ( ! nodes.length ) return void engine.viewer.clearAssemblies( model.sourceId );
	await whenDrawn( project, modelId );
	await objectRows( engine );
	engine.viewer?.setAssemblies( model.sourceId, nodes );

}

/**
 * Adds a loaded model to the project: its entry in the federation (a new
 * one, or the entry `modelId` of an opening project), its record in
 * project.current.models. Returns the model id.
 */
export function addModel( project: Project, loaded: LoadedFiles, { modelId = null }: { modelId?: string | null } = {} ): string {

	const name = loaded.ifc?.name ?? loaded.name;
	let id = '';
	update( project, ( draft ) => {

		id = addLocalModel( draft.saved, name, modelId );

	} );
	const held = trackModel( project, { modelId: id, name, sourceId: loaded.sourceId, file: loaded.file, ifc: loaded.ifc, view: loaded.view } );
	void loaded.pendingView?.then( ( view ) => {

		if ( view && project.engine?.models.get( id ) === held ) held.view = view;

	} );
	if ( loaded.file ) {

		emit( project, 'liveIfcReady', { modelId: id, name } );
		useAssemblies( project, id ).catch( ( error ) => project.engine && reportFailure( project.engine, 'assemblies', error ) );

	}

	return id;

}

/**
 * Loads a model or a project from a File or a URL: .ifc, .ifcview, .ifcfed
 * or .zip. A model is added; a project replaces what is there.
 */
export async function loadModel( project: Project, source: ( Blob & { name: string } ) | string ): Promise<Opened> {

	const engine = project.engine;
	if ( ! engine?.alive ) throw bonsaiError( 'NOT_ALLOWED', 'the project has no engine' );
	emit( project, 'modelLoadStarted', { source: typeof source === 'string' ? 'url' : 'file', name: typeof source === 'string' ? source : source.name } );
	const file = typeof source === 'string' ? await fetchFile( source ) : source;
	const lower = file.name.toLowerCase();
	const model = ( modelId: string ): Opened => ( { name: file.name, modelIds: [ modelId ], warnings: [] } );
	if ( lower.endsWith( '.ifcview' ) ) return model( addModel( project, await loadView( engine, file ) ) );
	if ( lower.endsWith( '.ifc' ) ) return model( addModel( project, await loadIfc( engine, file ) ) );
	if ( lower.endsWith( '.zip' ) ) return ( await import( './project.js' ) ).openZip( project, file );
	if ( isProjectPath( lower ) ) return ( await import( './project.js' ) ).openProject( project, file );

	throw bonsaiError( 'INVALID_ARGUMENT', `${ file.name }: not a model or a project (.ifc, .ifcview, .ifcfed, .zip)` );

}

/** Adds an empty IFC4 model (project, site, building, storey). */
export async function newModel( project: Project ): Promise<{ modelId: string, name: string }> {

	const engine = project.engine;
	if ( ! engine?.alive ) throw bonsaiError( 'NOT_ALLOWED', 'the project has no engine' );
	const used = new Set( project.current.models.map( ( model ) => model.name.toLowerCase() ) );
	let index = 1;
	while ( used.has( `${ index === 1 ? 'project' : `project ${ index }` }.ifc` ) ) index ++;
	const stem = index === 1 ? 'Project' : `Project ${ index }`;
	const file = await ( await loadIfcLayer() ).blankIfc( stem );
	// a source id of its own, so a later load does not take this model's
	const sourceId = engine.viewer?.registerFileSource( new Blob() ) ?? null;
	const name = `${ stem }.ifc`;
	const modelId = addModel( project, { name, sourceId, file, ifc: null, view: null, pendingView: null } );
	return { modelId, name };

}
