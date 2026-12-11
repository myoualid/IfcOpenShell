// This file was generated with the assistance of an AI coding tool.
//
// The engine of a page: the viewer, the open IFC files and the worker.
//
// The viewer follows the context: a change of the federation, the objects
// or the render goes to reconcile(), in order; a change of the selection,
// the tool flags or the mouse preset goes to the viewer at once. Clicks,
// box selections and finished draws come from the viewer: they change the
// context (the selection, the active object, a model's `drawn`) and emit
// signals. A headless engine (createEngine( null )) has no
// viewer: IFC files open as live files only.

import { createLogger } from '../context/log.js';
import { emit } from '../context/signals.js';
import { dataOf, replaceData, same, subscribe, update } from '../context/context.js';
import type { Context, ContextData, LoadedModel, Pick } from '../context/types.js';
import { createConvertWorker, stopGeometry } from './geometry.js';
import { createIfcViewer } from './load-viewer.js';
import { syncVolume } from './measurement.js';
import { applyModel, applyPage, applyRender, reconcile, setOrigin } from './reconcile.js';
import type { Drawn } from './reconcile.js';
import type { Engine, EngineModel, EngineOptions } from './types.js';
import type { ObjectRow, ViewerApi, ViewerPick } from './viewer-api.js';

const log = /* @__PURE__ */ createLogger( 'engine' );

// The engine models the viewer draws.
function drawnModels( engine: Engine ): Drawn[] {

	const drawn: Drawn[] = [];
	for ( const model of engine.models.values() ) if ( model.sourceId != null ) drawn.push( { modelId: model.modelId, sourceId: model.sourceId } );
	return drawn;

}

export const engineModel = ( engine: Engine, modelId: string ): EngineModel | null => engine.models.get( modelId ) ?? null;

export function modelIdOfSource( engine: Engine, sourceId: number | null | undefined ): string | null {

	if ( sourceId == null ) return null;
	for ( const model of engine.models.values() ) if ( model.sourceId === sourceId ) return model.modelId;
	return null;

}

/**
 * Every element row: { objectId, guid, name, type, sourceId }. Empty until a
 * model is drawn, and with no viewer.
 */
export async function objectRows( engine: Engine ): Promise<ObjectRow[]> {

	return engine.viewer ? engine.viewer.getObjects() : [];

}

/**
 * Resolves when the viewer shows every change made so far. It waits one task
 * before it reads the queue. Thus a subscriber that calls it also waits for the
 * change that started the subscriber.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, loadModel, snapshot, update, whenSettled } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * update( context, ( draft ) => {
 *
 * 	draft.render.background = '#ffffff';
 *
 * } );
 * await whenSettled( engine );    // the viewer shows the change
 * const image = await snapshot( context );
 * ```
 */
export async function whenSettled( engine: Engine ): Promise<void> {

	await null;
	return engine.queue;

}

export function reportFailure( engine: Engine, source: string, error: unknown ): void {

	log.error( `${ source }:`, error );
	if ( engine.context ) emit( engine.context, 'error', { source: `viewer.${ source }`, message: ( error as Error | null )?.message ?? String( error ) } );

}

function enqueue( engine: Engine, source: string, step: ( api: ViewerApi ) => Promise<void> | void ): Promise<void> {

	engine.queue = engine.queue.then( async () => {

		if ( engine.viewer && engine.alive ) await step( engine.viewer );

	} ).catch( ( error ) => reportFailure( engine, source, error ) );
	return engine.queue;

}

// THE VIEWER REPORTS

// The element row of an object: its guid, name and class are in the element
// table, which getObjects() builds for every drawn model.
async function elementRow( api: ViewerApi, objectId: number ): Promise<ObjectRow | undefined> {

	const find = () => api.getSelectedObjects().find( ( row ) => row.objectId === objectId );
	const row = find();
	if ( row && ( row.guid || row.name || row.type ) ) return row;
	try {

		// an object made active by a panel need not be selected
		const rows = await api.getObjects();
		return find() ?? rows.find( ( item ) => item.objectId === objectId );

	} catch {

		// the element table is not built yet: the pick keeps what the click gave
		return row;

	}

}

function setActive( engine: Engine, pick: ( Partial<ObjectRow> & { modelId?: unknown } ) | null ): void {

	const context = engine.context;
	if ( ! context ) return;
	// an element is its GlobalId: a pick of a mesh with none makes nothing active
	const active: Pick | null = pick?.guid && ( engine.selectable?.( pick.guid ) ?? true ) ? {
		guid: pick.guid,
		modelId: typeof pick.modelId === 'string' ? pick.modelId : modelIdOfSource( engine, pick.sourceId ),
		...( typeof pick.name === 'string' ? { name: pick.name } : {} ),
		...( typeof pick.type === 'string' ? { type: pick.type } : {} ),
	} : null;
	update( context, ( draft ) => {

		draft.active = active;

	} );

}

/**
 * Makes a pick the active object, with the name and class of its element
 * row. A click calls it; so does a panel row. Clicks can overlap: a slower
 * lookup for an earlier one does not publish after a later one.
 */
export async function publishPick( engine: Engine, pick: ViewerPick | null ): Promise<void> {

	const serial = ++ engine.pickSerial;
	const row = ! engine.viewer ? undefined
		: pick?.objectId ? await elementRow( engine.viewer, pick.objectId )
			: pick?.guid ? ( await engine.viewer.getObjects() ).find( ( item ) => item.guid === pick.guid ) : undefined;
	if ( serial === engine.pickSerial && engine.alive ) setActive( engine, pick && { ...pick, ...row } );

}

// The GlobalIds of the selected viewer objects, once each, in their order.
function selectedGuids( api: ViewerApi, ids: readonly number[] ): string[] {

	const want = new Set( ids );
	const guids = api.getSelectedObjects().filter( ( row ) => want.has( row.objectId ) && row.guid ).map( ( row ) => row.guid );
	return [ ...new Set( guids ) ];

}

function onSelection( engine: Engine, ids: number[] | null ): void {

	const context = engine.context;
	if ( ! context || ! engine.viewer ) return;
	// objects a click must not select leave the selection of the viewer: it reports again
	const refused = engine.selectable ? engine.viewer.getSelectedObjects().filter( ( row ) => row.guid && ! engine.selectable!( row.guid ) ).map( ( row ) => row.objectId ) : [];
	if ( refused.length ) return engine.viewer.removeFromSelection( refused );
	const guids = selectedGuids( engine.viewer, ids ?? [] );
	// the viewer reports back the selection the context gave it (an open, an undo): no change
	if ( same( guids, context.selection ) ) return;
	update( context, ( draft ) => {

		draft.selection = guids;

	} );
	// in volume mode, the measurement follows the selection
	syncVolume( context, ids ?? [] );

	// A click runs this, then publishPick, in the same turn. A box selection runs
	// only this: its active object is published here.
	const pickSerial = engine.pickSerial;
	const boxSerial = ++ engine.boxSerial;
	const stale = () => pickSerial !== engine.pickSerial || boxSerial !== engine.boxSerial || ! engine.viewer || ! engine.alive;
	queueMicrotask( async () => {

		if ( stale() ) return;
		if ( ! ids?.length ) {

			setActive( engine, null );
			return;

		}

		const activeId = engine.viewer!.getActiveObject() || ids[ 0 ]!;
		const row = await elementRow( engine.viewer!, activeId );
		if ( ! stale() ) setActive( engine, row ?? null );

	} );

}

/** Applies the unit and the false origin of the context to the viewer now. */
export function applyPlacement( engine: Engine ): void {

	const api = engine.viewer;
	const federation = engine.context?.federation;
	if ( ! api || ! federation ) return;
	api.setFederationUnit( federation.unit );
	setOrigin( api, federation.origin );

}

function onModelLoaded( engine: Engine, sourceId: number ): void {

	if ( ! engine.alive ) return;
	const modelId = modelIdOfSource( engine, sourceId );
	// a source can draw before its model is tracked: trackModel adopts it
	if ( ! modelId ) {

		engine.early.add( sourceId );
		return;

	}

	const context = engine.context;
	if ( ! context ) return;
	update( context, ( draft ) => {

		const model = draft.models.find( ( item ) => item.id === modelId );
		if ( model ) model.drawn = true;

	} );
	// the first draw of an opened context clears the scene and its origin
	if ( context.federation.origin ) applyPlacement( engine );
	const data = dataOf( context );
	void enqueue( engine, 'applyModel', async ( api ) => {

		await applyModel( api, () => api.getObjects(), { modelId, sourceId }, data );
		// the element table now knows the objects of the model: select the saved ones
		if ( context.selection.length ) applyPage( api, pageOf( context ) );

	} );
	const model = engine.models.get( modelId );
	if ( model?.assemblies ) void enqueue( engine, 'assemblies', ( api ) => applyAssemblies( api, model ) );
	// The viewer frames the first model of a scene: the home view of an open goes on after it.
	if ( engine.homeView ) {

		engine.viewer?.setCamera( engine.homeView );
		engine.homeView = null;

	}

	emit( context, 'modelLoaded', { modelId } );

}

function listen( engine: Engine, api: ViewerApi ): void {

	api.onSelect( ( pick ) => void publishPick( engine, pick ) );
	api.onSelectionChange( ( ids ) => onSelection( engine, ids ) );
	api.onModelLoaded( ( { sourceId } ) => onModelLoaded( engine, sourceId ) );

}

// THE CONTEXT

// The viewer follows `context`, and reports into it. One context at a time:
// a second one replaces the first.
function attach( engine: Engine, context: Context ): void {

	for ( const cleanup of engine.cleanups.splice( 0 ) ) cleanup();
	engine.context = context;
	const api = engine.viewer;
	// the preset of the viewer is the first value: it counts no revision
	if ( api && ! context.navPreset ) replaceData( context, { ...dataOf( context ), navPreset: api.navPreset() }, { revision: context.revision } );
	let last = dataOf( context );
	engine.cleanups.push(
		subscribe( context, ( p ) => [ p.federation, p.objects, p.render ], () => {

			const previous = last;
			const next = last = dataOf( context );
			void enqueue( engine, 'reconcile', ( viewer ) => reconcile( viewer, drawnModels( engine ), () => viewer.getObjects(), previous, next ) );

		} ),
		subscribe( context, ( p ) => [ p.selection, p.viewerFlags, p.navPreset ], () => {

			if ( engine.viewer ) applyPage( engine.viewer, pageOf( context ) );

		} ),
		subscribe( context, ( p ) => [ p.geo ], () => followGeo( engine ) ),
	);
	followGeo( engine );

}

// The globe follows context.geo. Its module loads the first time a context
// has a globe, so a page with none does not load it.
function followGeo( engine: Engine ): void {

	if ( ! engine.viewer || ( ! engine.context?.geo && ! engine.geo ) ) return;
	engine.geoLoading ??= import( '../geo/runtime.js' ).then( ( { createGeoRuntime } ) => ( engine.alive && engine.viewer ? engine.geo = createGeoRuntime( engine ) : null ) );
	void engine.geoLoading.then( ( runtime ) => {

		if ( ! runtime || runtime !== engine.geo || ! engine.alive ) return;
		const geo = engine.context?.geo ?? null;
		if ( geo ) return runtime.apply( geo );
		runtime.dispose();
		engine.geo = null;
		engine.geoLoading = null;

	} ).catch( ( error: unknown ) => reportFailure( engine, 'geo', error ) );

}

/**
 * Applies all the data of the context to the viewer, from the start. Open calls
 * it.
 */
export async function applyContext( engine: Engine ): Promise<void> {

	await whenSettled( engine );
	const api = engine.viewer;
	const context = engine.context;
	if ( ! api || ! context ) return;
	applyPlacement( engine );
	applyRender( api, null, context.render );
	const data = dataOf( context );
	for ( const drawn of drawnModels( engine ) ) await applyModel( api, () => api.getObjects(), drawn, data );
	if ( data.sections ) api.setSectionPlanes( data.sections );
	applyPage( api, pageOf( data ) );

}

// The selection goes to the viewer when each model of the federation is drawn.
// Before, the viewer knows no element of a model, and its report of the
// selection would drop the saved elements of that model.
function pageOf( data: ContextData ): Parameters<typeof applyPage>[ 1 ] {

	const drawn = data.federation.models.every( ( entry ) => data.models.some( ( model ) => model.id === entry.id && model.drawn ) );
	return { viewerFlags: data.viewerFlags, navPreset: data.navPreset, selection: drawn ? data.selection : undefined };

}

// MODELS

export interface TrackedModel {
	modelId: string;
	name: string;
	sourceId?: number | null;
	file?: EngineModel[ 'file' ];
	ifc?: EngineModel[ 'ifc' ];
	view?: EngineModel[ 'view' ];
}

/**
 * Records a loaded model: its resources in the engine, and its record in
 * context.models. The federation must already have the model.
 */
export function trackModel( context: Context, { modelId, name, sourceId = null, file = null, ifc = null, view = null }: TrackedModel ): EngineModel {

	const engine = context.engine;
	if ( ! engine ) throw new Error( 'trackModel: the context has no engine' );
	if ( engine.models.has( modelId ) ) throw new Error( `trackModel: "${ modelId }" is tracked twice` );
	const model: EngineModel = { modelId, sourceId, file, ifc, view, viewWritten: Promise.resolve(), assemblies: null };
	engine.models.set( modelId, model );
	const record: LoadedModel = { id: modelId, name, live: !! file, drawn: false, viewStale: false, revision: 0 };
	update( context, ( draft ) => {

		draft.models.push( record );

	} );
	if ( sourceId != null && engine.early.delete( sourceId ) ) onModelLoaded( engine, sourceId );
	return model;

}

/** Forgets a model: disposes its live file and drops its records. */
export function untrackModel( context: Context, modelId: string ): void {

	const engine = context.engine;
	const model = engine?.models.get( modelId );
	if ( model ) {

		model.file?.dispose();
		engine!.models.delete( modelId );

	}

	update( context, ( draft ) => {

		draft.models = draft.models.filter( ( item ) => item.id !== modelId );

	} );

}

// A GlobalId of an assembly needs the element table: getObjects() builds it.
async function applyAssemblies( api: ViewerApi, model: EngineModel ): Promise<void> {

	if ( model.sourceId == null || ! model.assemblies ) return;
	if ( ! model.assemblies.length ) return api.clearAssemblies( model.sourceId );
	await api.getObjects();
	api.setAssemblies( model.sourceId, model.assemblies );

}

/**
 * Sets the assemblies of a model. When the viewer has drawn the model, it gets
 * them now; else it gets them when it draws the model.
 */
export function setModelAssemblies( context: Context, modelId: string, assemblies: unknown[] ): void {

	const engine = context.engine;
	const model = engine?.models.get( modelId );
	if ( ! engine || ! model ) return;
	model.assemblies = assemblies;
	if ( context.models.find( ( item ) => item.id === modelId )?.drawn ) void enqueue( engine, 'assemblies', ( api ) => applyAssemblies( api, model ) );

}

// LIFECYCLE

/**
 * Makes the engine. `container` is the element where the viewer draws. With
 * null, the engine has no viewer: it only opens IFC files.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, loadModel } from '@aeco-dev/bonsaiweb';
 *
 * // in a page: the viewer fills the element; the assets are in public/bonsai/
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * // in Node or a worker: null gives an engine with no viewer
 * const headless = await createEngine( null );
 * ```
 */
export async function createEngine( container: HTMLElement | null, options: EngineOptions = {} ): Promise<Engine> {

	// the build keeps index.js and its chunks flat in dist/, beside assets/; a path is from the page
	const assets = options.assets === undefined ? new URL( './assets/', import.meta.url ) : new URL( options.assets, location.href );
	const engine: Engine = {
		alive: true,
		container,
		viewer: null,
		disposeViewer: null,
		context: null,
		models: new Map(),
		queue: Promise.resolve(),
		pickSerial: 0,
		boxSerial: 0,
		homeView: null,
		early: new Set(),
		worker: null,
		spawning: null,
		jobs: new Map(),
		lastJob: 0,
		createWorker: options.createWorker ?? ( () => createConvertWorker( new URL( 'ifc-worker.js', assets ).href ) ),
		workerCount: options.workerCount ?? 1,
		streaming: Promise.resolve(),
		viewCache: options.viewCache ?? null,
		kernels: options.kernels,
		selectable: null,
		geo: null,
		geoLoading: null,
		cleanups: [],
		attach: ( context ) => attach( engine, context ),
	};

	if ( options.viewerApi ) {

		const api = options.viewerApi;
		engine.viewer = api;
		engine.disposeViewer = () => api.destroy();

	} else if ( container ) {

		const onFlags = ( flags: Record<string, boolean> ): void => {

			const context = engine.context;
			if ( ! context ) return;
			// the first report fills the data and counts no revision
			if ( ! context.viewerFlags ) replaceData( context, { ...dataOf( context ), viewerFlags: flags }, { revision: context.revision } );
			else update( context, ( draft ) => {

				draft.viewerFlags = flags;

			} );

		};

		const { api, dispose: disposeViewer } = await createIfcViewer( container, onFlags, assets );
		engine.viewer = api;
		engine.disposeViewer = disposeViewer;

	}

	if ( engine.viewer ) listen( engine, engine.viewer );
	return engine;

}

/**
 * Ends the viewer, the workers and the open files. The engine no longer draws
 * the context. The context data does not change.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, destroyEngine, loadModel } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * destroyEngine( engine );        // the viewer and the worker stop
 * console.log( engine.alive );    // false
 * ```
 */
export function destroyEngine( engine: Engine ): void {

	if ( ! engine.alive ) return;
	engine.alive = false;
	for ( const cleanup of engine.cleanups.splice( 0 ) ) cleanup();
	stopGeometry( engine );
	for ( const model of engine.models.values() ) model.file?.dispose();
	engine.models.clear();
	engine.homeView = null;
	engine.early.clear();
	engine.geo?.dispose();
	engine.geo = null;
	engine.selectable = null;
	engine.geoLoading = null;
	engine.disposeViewer?.();
	engine.viewer = null;
	engine.disposeViewer = null;
	engine.context = null;

}
