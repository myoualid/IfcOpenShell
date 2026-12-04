// This file was generated with the assistance of an AI coding tool.
//
// The engine of a page: the viewer, the open IFC files and the worker.
//
//   const engine = await createEngine( container );
//   const project = createProject( engine );
//   …
//   destroyEngine( engine );
//
// The viewer follows project.saved: each change goes to reconcile(), in
// order. Clicks, box selections and finished draws come from the viewer:
// they change project.current (the selection, the active object, a model's
// `drawn`) and emit signals. A headless engine (createEngine( null )) has no
// viewer: IFC files open as live files only.

import { createLogger } from '../project/log.js';
import { emit } from '../project/signals.js';
import { same, subscribe, update } from '../project/project.js';
import type { LoadedModel, Pick, Project } from '../project/types.js';
import { createConvertWorker, stopGeometry, warmGeometry } from './geometry.js';
import { createIfcViewer } from './load-viewer.js';
import { syncVolume } from './measurement.js';
import { applyModel, applyRender, reconcile, setOrigin } from './reconcile.js';
import type { Drawn } from './reconcile.js';
import type { Engine, EngineModel, EngineOptions } from './types.js';
import type { ObjectRow, ViewerApi, ViewerPick } from './viewer-api.js';

const log = /* @__PURE__ */ createLogger( 'engine' );

function dispose( model: EngineModel ): void {

	try {

		model.file?.dispose();

	} catch { /* disposed already */ }

}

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
 * Resolves once every change so far is on screen. It reads the queue a turn
 * later, so a caller in a subscriber waits for the change it was told about.
 */
export async function whenSettled( engine: Engine ): Promise<void> {

	await null;
	return engine.queue;

}

export function reportFailure( engine: Engine, source: string, error: unknown ): void {

	log.error( `${ source }:`, error );
	if ( engine.project ) emit( engine.project, 'error', { source: `viewer.${ source }`, message: ( error as Error | null )?.message ?? String( error ) } );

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

	const project = engine.project;
	if ( ! project ) return;
	// an element is its GlobalId: a pick of a mesh with none makes nothing active
	const active: Pick | null = pick?.guid ? {
		guid: pick.guid,
		modelId: typeof pick.modelId === 'string' ? pick.modelId : modelIdOfSource( engine, pick.sourceId ),
		...( typeof pick.name === 'string' ? { name: pick.name } : {} ),
		...( typeof pick.type === 'string' ? { type: pick.type } : {} ),
	} : null;
	update( project, ( draft ) => {

		draft.current.active = active;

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

	const project = engine.project;
	if ( project && engine.viewer ) {

		const guids = selectedGuids( engine.viewer, ids ?? [] );
		if ( ! same( guids, project.current.selection ) ) update( project, ( draft ) => {

			draft.current.selection = guids;

		} );
		// in volume mode, the measurement follows the selection
		syncVolume( project, ids ?? [] );

	}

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

/** The unit and the false origin of the project, applied now. */
export function applyPlacement( engine: Engine ): void {

	const api = engine.viewer;
	const federation = engine.project?.saved.federation;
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

	for ( const waiter of [ ...engine.waiters ] ) waiter( sourceId );
	const project = engine.project;
	if ( ! project ) return;
	update( project, ( draft ) => {

		const model = draft.current.models.find( ( item ) => item.id === modelId );
		if ( model ) model.drawn = true;

	} );
	// the first draw of an opened project clears the scene and its origin
	if ( project.saved.federation.origin ) applyPlacement( engine );
	void enqueue( engine, 'applyModel', ( api ) => applyModel( api, () => api.getObjects(), { modelId, sourceId }, project.saved ) );
	emit( project, 'modelLoaded', { modelId } );

}

function listen( engine: Engine, api: ViewerApi ): void {

	api.onSelect( ( pick ) => void publishPick( engine, pick ) );
	api.onSelectionChange( ( ids ) => onSelection( engine, ids ) );
	api.onModelLoaded( ( { sourceId } ) => onModelLoaded( engine, sourceId ) );

}

// THE PROJECT

// The viewer follows `project`, and reports into it. One project at a time:
// a second one replaces the first.
function attach( engine: Engine, project: Project ): void {

	for ( const cleanup of engine.cleanups.splice( 0 ) ) cleanup();
	engine.project = project;
	const api = engine.viewer;
	if ( api ) update( project, ( draft ) => {

		draft.current.navPreset = api.navPreset();

	} );
	engine.cleanups.push( subscribe( project, ( p ) => p.saved, ( next, previous ) => {

		void enqueue( engine, 'reconcile', ( viewer ) => reconcile( viewer, drawnModels( engine ), () => viewer.getObjects(), previous, next ) );

	} ) );

}

/** Everything the project says, applied from scratch: an open calls it. */
export async function applyProject( engine: Engine ): Promise<void> {

	await whenSettled( engine );
	const api = engine.viewer;
	const project = engine.project;
	if ( ! api || ! project ) return;
	applyPlacement( engine );
	applyRender( api, null, project.saved.render );
	for ( const drawn of drawnModels( engine ) ) await applyModel( api, () => api.getObjects(), drawn, project.saved );
	if ( project.saved.sections ) api.setSectionPlanes( project.saved.sections );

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
 * Records a loaded model: its resources in the engine, its record in
 * project.current.models. The model is already in project.saved.
 */
export function trackModel( project: Project, { modelId, name, sourceId = null, file = null, ifc = null, view = null }: TrackedModel ): EngineModel {

	const engine = project.engine;
	if ( ! engine ) throw new Error( 'trackModel: the project has no engine' );
	if ( engine.models.has( modelId ) ) throw new Error( `trackModel: "${ modelId }" is tracked twice` );
	const model: EngineModel = { modelId, sourceId, file, ifc, view };
	engine.models.set( modelId, model );
	const record: LoadedModel = { id: modelId, name, live: !! file, drawn: false, viewStale: false, revision: 0 };
	update( project, ( draft ) => {

		draft.current.models.push( record );

	} );
	if ( sourceId != null && engine.early.delete( sourceId ) ) onModelLoaded( engine, sourceId );
	return model;

}

/** Forgets a model: disposes its live file and drops its records. */
export function untrackModel( project: Project, modelId: string ): void {

	const engine = project.engine;
	const model = engine?.models.get( modelId );
	if ( model ) {

		dispose( model );
		engine!.models.delete( modelId );

	}

	update( project, ( draft ) => {

		draft.current.models = draft.current.models.filter( ( item ) => item.id !== modelId );

	} );

}

/** Resolves once a model is drawn, or after the timeout. */
export function whenDrawn( project: Project, modelId: string, timeoutMs = 10000 ): Promise<void> {

	const engine = project.engine;
	const model = engine?.models.get( modelId );
	const record = project.current.models.find( ( item ) => item.id === modelId );
	if ( ! engine || ! model || model.sourceId == null || ! record || record.drawn ) return Promise.resolve();
	return new Promise( ( resolve ) => {

		const done = (): void => {

			clearTimeout( timer );
			engine.waiters.delete( onDrawn );
			resolve();

		};

		const onDrawn = ( sourceId: number ): void => {

			if ( sourceId === model.sourceId ) done();

		};

		const timer = setTimeout( done, timeoutMs );
		engine.waiters.add( onDrawn );

	} );

}

// LIFECYCLE

/**
 * Makes the engine. `container` is where the viewer draws; null makes a
 * headless engine, unless options.viewerApi gives a viewer.
 */
export async function createEngine( container: HTMLElement | null, options: EngineOptions = {} ): Promise<Engine> {

	const engine: Engine = {
		alive: true,
		container,
		viewer: null,
		disposeViewer: null,
		project: null,
		models: new Map(),
		queue: Promise.resolve(),
		pickSerial: 0,
		boxSerial: 0,
		waiters: new Set(),
		early: new Set(),
		worker: null,
		spawning: null,
		jobs: new Map(),
		lastJob: 0,
		createWorker: options.createWorker ?? ( () => createConvertWorker() ),
		viewCache: options.viewCache ?? null,
		cleanups: [],
		attach: ( project ) => attach( engine, project ),
	};

	if ( options.viewerApi ) {

		const api = options.viewerApi;
		engine.viewer = api;
		engine.disposeViewer = () => api.destroy();

	} else if ( container ) {

		const onFlags = ( flags: Record<string, boolean> ): void => {

			if ( engine.project ) update( engine.project, ( draft ) => {

				draft.current.viewerFlags = flags;

			} );

		};

		const { api, dispose: disposeViewer } = await createIfcViewer( container, onFlags );
		engine.viewer = api;
		engine.disposeViewer = disposeViewer;
		warmGeometry( engine );

	}

	if ( engine.viewer ) listen( engine, engine.viewer );
	return engine;

}

/**
 * Ends the viewer, the worker and the open files, and stops following the
 * project. The project stays as it is: plain data.
 */
export function destroyEngine( engine: Engine ): void {

	if ( ! engine.alive ) return;
	engine.alive = false;
	for ( const cleanup of engine.cleanups.splice( 0 ) ) cleanup();
	stopGeometry( engine );
	for ( const model of engine.models.values() ) dispose( model );
	engine.models.clear();
	engine.waiters.clear();
	engine.early.clear();
	engine.disposeViewer?.();
	engine.viewer = null;
	engine.disposeViewer = null;
	engine.project = null;

}
