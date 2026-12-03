// This file was generated with the assistance of an AI coding tool.

// The viewer of the session. api() is the IfcViewer adapter, or null before
// the viewer is up and in a session with no viewport.
//
// The viewer follows the document: the session sends each change of
// state.doc to reconcile() (src/viewer/reconcile.js). Clicks, box selections
// and finished loads come from the viewer: they set session state (the
// selection, the active object, models[].drawn) and emit events.
//
// A model is named by its document model id. The viewer's sourceId stays in
// this tool and in the loads of tool.Files.
//
// The resources of the viewer are static fields of the bound class: the
// adapter, the queue of document changes, the false origin guess, and the
// counters that drop a slow lookup of an earlier click.

import { Aggregate } from './aggregate.js';
import { SessionTool } from './base.js';
import { fromViewerTransform } from '../files/ifcfed.js';
import { createIfcViewer, SNAPSHOT_SIZES } from '../viewer/load.js';
import { applyModel, applyRender, objectIdsOf, reconcile, setOrigin } from '../viewer/reconcile.js';
import { createLogger } from '../core/log.js';

const log = createLogger( 'viewer' );

function deferred() {

	let resolve;
	const promise = new Promise( ( done ) => {

		resolve = done;

	} );
	return { promise, resolve };

}

export class Viewer extends SessionTool {

	static adapter = null;
	static disposeAdapter = null;
	static queue = Promise.resolve();
	static guessedOrigin = null;
	static pickSerial = 0;
	static boxSerial = 0;
	static waiters = null;
	static readyGate = null;

	static _gate() {

		this.readyGate ??= deferred();
		return this.readyGate;

	}

	static api() {

		return this.adapter;

	}

	// Resolves with the adapter, or with null in a session with no viewport.
	static ready() {

		return this._gate().promise;

	}

	// Resolves once every document change so far is on screen. It reads the
	// queue a turn later, so a panel that asks from its own state subscriber
	// waits for the change it was told about.
	static async settled() {

		await null;
		return this.queue;

	}

	// LIFECYCLE

	// `options.viewerApi` replaces the IfcViewer: an object with the same
	// methods, such as the fake one the tests use.
	static async create( viewport ) {

		if ( this.adapter ) throw new Error( 'bonsai: the viewer is already created' );
		const given = this.bonsai.options.viewerApi;
		const { api, dispose } = given
			? { api: given, dispose: () => given.destroy() }
			: await createIfcViewer( viewport, ( viewerFlags ) => this.bonsai.state.setSession( { viewerFlags } ) );
		api.onSelect( ( pick ) => this.publishPick( pick ) );
		api.onSelectionChange( ( ids ) => this._onSelection( ids ) );
		api.onModelLoaded( ( payload ) => this._onModelLoaded( payload ) );
		this.adapter = api;
		this.disposeAdapter = dispose;
		this.bonsai.state.setSession( { navPreset: api.navPreset() } );
		this._gate().resolve( api );
		return api;

	}

	// A session with no viewport has no viewer: ready() resolves with null.
	static none() {

		this._gate().resolve( null );

	}

	// Ends the viewer: its frame loop, its listeners, the WebGPU device and
	// the wasm instance.
	static destroy() {

		this.disposeAdapter?.();
		this.adapter = null;
		this.disposeAdapter = null;
		this.readyGate = null;

	}

	// VIEWER EVENTS

	// The element row of an object: guid, name and class are in the element
	// table, which getObjects() builds for every loaded model.
	static async _elementRow( objectId ) {

		const api = this.adapter;
		const find = () => api.getSelectedObjects().find( ( row ) => row.objectId === objectId );
		let row = find();
		if ( ! row || ! ( 'guid' in row || 'name' in row || 'type' in row ) ) {

			try {

				await api.getObjects();
				row = find();

			} catch { /* the element table is not built yet: the pick keeps what the click gave */ }

		}

		return row;

	}

	// The active object of a pick: what the click gave, the element row
	// (guid, name, type) and the model id. Clicks can overlap: a slower lookup
	// for an earlier pick does not publish after a later one.
	static async publishPick( pick ) {

		const serial = ++ this.pickSerial;
		const row = pick?.objectId ? await this._elementRow( pick.objectId ) : null;
		if ( serial === this.pickSerial ) this.setActive( pick && { ...pick, ...row } );

	}

	static setActive( pick ) {

		const active = pick?.objectId || pick?.guid
			? { ...pick, modelId: pick.modelId ?? this.bonsai.tool.Models.modelIdOf( pick.sourceId ) }
			: null;
		this.bonsai.state.setSession( { active } );

	}

	static _onSelection( ids ) {

		this.bonsai.state.setSession( { selection: ids ?? [] } );
		// A click runs this, then publishPick, in the same turn. A marquee
		// only runs this: publish its active object here.
		const pickSerial = this.pickSerial;
		const boxSerial = ++ this.boxSerial;
		const stale = () => pickSerial !== this.pickSerial || boxSerial !== this.boxSerial;
		queueMicrotask( async () => {

			// The viewer can end before this runs.
			if ( stale() || ! this.adapter ) return;
			if ( ! ids?.length ) {

				this.setActive( null );
				return;

			}

			const activeId = this.adapter.getActiveObject() || ids[ 0 ];
			const pick = await this._elementRow( activeId ) ?? { objectId: activeId };
			if ( ! stale() && this.adapter ) this.setActive( pick );

		} );

	}

	static _onModelLoaded( { sourceId } ) {

		const { Models } = this.bonsai.tool;
		// A source can draw before addFile() resolves and Files records it.
		// Files.addSource() calls adopt() for it then.
		const known = Models.bySource( sourceId );
		if ( ! known ) {

			( this.early ??= new Set() ).add( sourceId );
			return;

		}

		for ( const waiter of [ ...( this.waiters ?? [] ) ] ) waiter( sourceId );
		const record = Models.set( known.modelId, { drawn: true } );
		// The first load of an opened project clears the scene and its origin.
		if ( this.bonsai.state.get().doc.project.origin ) this.applyPlacement();
		this.queue = this.queue.then( () => this._applyModel( record.modelId ) );
		this.bonsai.events.emit( 'modelLoaded', { modelId: record.modelId } );

	}

	// A source that drew before it had a record (see onModelLoaded).
	static adopt( sourceId ) {

		if ( this.early?.delete( sourceId ) ) this._onModelLoaded( { sourceId } );

	}

	// Resolves once a model is drawn, or after the timeout.
	static drawn( modelId, timeoutMs = 10000 ) {

		const record = this.bonsai.tool.Models.get( modelId );
		if ( ! record || record.drawn ) return Promise.resolve();
		this.waiters ??= new Set();
		return new Promise( ( resolve ) => {

			const done = () => {

				clearTimeout( timer );
				this.waiters.delete( onLoaded );
				resolve();

			};

			const onLoaded = ( sourceId ) => {

				if ( sourceId === record.sourceId ) done();

			};

			const timer = setTimeout( done, timeoutMs );
			this.waiters.add( onLoaded );

		} );

	}

	// OBJECTS

	// Every element row: { objectId, guid, name, type, sourceId }. Empty
	// until a model is drawn. IfcViewer keeps the table and builds it again
	// when the scene changes.
	static async objects() {

		return this.adapter ? this.adapter.getObjects() : [];

	}

	static _sourceOf( modelId ) {

		return this.bonsai.tool.Models.get( modelId )?.sourceId ?? null;

	}

	// Viewer objectIds of GlobalIds in one model.
	static async objectIds( modelId, guids ) {

		if ( ! guids?.length ) return [];
		return objectIdsOf( await this.objects(), this._sourceOf( modelId ), guids );

	}

	// GlobalIds of the selected objects in one model.
	static async selectedGuids( modelId ) {

		if ( ! this.adapter ) return [];
		await this.objects();
		const sourceId = this._sourceOf( modelId );
		return [ ...new Set( this.adapter.getSelectedObjects()
			.filter( ( row ) => row.sourceId === sourceId && row.guid )
			.map( ( row ) => row.guid ) ) ];

	}

	// objectIds or GlobalIds → Map of model id → GlobalIds. Objects of a
	// source with no model (meshes) are left out.
	static async guidsByModel( ids ) {

		const rows = await this.objects();
		const byId = new Map( rows.map( ( row ) => [ row.objectId, row ] ) );
		const out = new Map();
		const add = ( row ) => {

			const modelId = this.bonsai.tool.Models.modelIdOf( row?.sourceId );
			if ( ! modelId || ! row.guid ) return;
			if ( ! out.has( modelId ) ) out.set( modelId, new Set() );
			out.get( modelId ).add( row.guid );

		};

		for ( const id of ids ?? [] ) {

			if ( typeof id === 'number' ) add( byId.get( id ) );
			else if ( typeof id === 'string' ) for ( const row of rows ) if ( row.guid === id ) add( row );
			else if ( id && typeof id === 'object' ) add( id.objectId ? byId.get( id.objectId ) : rows.find( ( row ) => row.guid === id.guid ) );

		}

		return new Map( [ ...out ].map( ( [ modelId, guids ] ) => [ modelId, [ ...guids ]] ) );

	}

	// The model ids of every loaded model.
	static loadedModelIds() {

		return this.bonsai.tool.Models.list().map( ( record ) => record.modelId );

	}

	// THE DOCUMENT

	// Applies the change from `previous` to `next`, after the changes before
	// it. A failure is reported as the error event: the screen no longer
	// matches the document.
	static reconcile( previous, next ) {

		this.queue = this.queue.then( async () => {

			if ( ! this.adapter ) return;
			this.guessedOrigin = await reconcile( this.adapter, this.bonsai.tool.Models.list(), () => this.objects(), previous, next, this.guessedOrigin );

		} ).catch( ( error ) => this.failed( 'reconcile', error ) );
		return this.queue;

	}

	static failed( source, error ) {

		log.error( `${ source }:`, error );
		this.bonsai.events.emit( 'error', { source: `viewer.${ source }`, message: error?.message ?? String( error ) } );

	}

	static async _applyModel( modelId ) {

		const record = this.bonsai.tool.Models.get( modelId );
		if ( ! record || ! this.adapter ) return;
		try {

			await applyModel( this.adapter, this.bonsai.tool.Models.list(), () => this.objects(), record, this.bonsai.state.get().doc );

		} catch ( error ) {

			this.failed( 'applyModel', error );

		}

	}

	// The unit and the false origin of the document, applied now.
	static applyPlacement() {

		if ( ! this.adapter ) return;
		const { unit, origin } = this.bonsai.state.get().doc.project;
		this.adapter.setFederationUnit( unit );
		this.guessedOrigin = setOrigin( this.adapter, origin, this.guessedOrigin );

	}

	// Everything the document says, applied from scratch. A project open calls it.
	static async applyDocument() {

		await this.settled();
		if ( ! this.adapter ) return;
		const { doc } = this.bonsai.state.get();
		this.applyPlacement();
		applyRender( this.adapter, null, doc.render );
		for ( const record of this.bonsai.tool.Models.list() ) await this._applyModel( record.modelId );
		if ( doc.sections ) this.adapter.setSectionPlanes( doc.sections );

	}

	// What the document cannot follow as it happens: the camera, the false
	// origin and the section planes. A save reads them.
	static capture() {

		const api = this.adapter;
		if ( ! api ) return {};
		const sections = api.sectionActive() ? api.getSectionPlanes() : null;
		return { camera: api.getCamera(), origin: api.getFalseOrigin(), sections };

	}

	// Removes every model from the scene.
	static clear() {

		const api = this.adapter;
		if ( ! api ) return;
		// clearScene keeps the hidden ids; a new model reuses none of them.
		this.early = null;
		api.showAll();
		api.clearScene();
		api.clearAssemblies();

	}

	// MESHES AND OBJECTS

	// Adds meshes made outside an IFC file as a new viewer source, streamed
	// as the shapes of an IFC are. Each mesh has the ifcopenshell geom shape:
	// { id, vertices, faces, colors (rgba per material), materialIds,
	// transform (4x4 column-major) }. `metadata` maps a mesh id to
	// { guid, name, type }. Resolves with the source id once it is drawn.
	static async addMeshes( meshes, { name = 'meshes', metadata = new Map() } = {} ) {

		const api = this.adapter;
		const { sourceId, sessionModelId } = api.streamBegin( { name } );
		api.streamShapes( sessionModelId, meshes.map( ( mesh ) => {

			const row = metadata.get( mesh.id );
			return {
				geometryId: '',
				verts: Float64Array.from( mesh.vertices ?? [] ),
				faces: Int32Array.from( mesh.faces ?? [] ),
				materialIds: Int32Array.from( mesh.materialIds ?? [] ),
				materials: Float32Array.from( mesh.colors ?? [] ),
				placement: Float64Array.from( mesh.transform ),
				id: mesh.id,
				guid: row?.guid ?? '',
				name: row?.name ?? '',
				type: row?.type ?? mesh.type ?? '',
			};

		} ) );
		await api.streamEnd( sessionModelId );
		api.requestRedraw();
		return sourceId;

	}

	// Removes every object of a viewer source (from addMeshes).
	static async removeSource( sourceId ) {

		const ids = objectIdsOf( await this.objects(), sourceId );
		if ( ids.length ) this.adapter.removeObjects( ids );
		this.adapter.requestRedraw();

	}

	// Draws again the products of a model that an edit of its live file
	// changed, and leaves the rest of the scene as it is. `ids` are their
	// entity ids in the live file; `removed` are the GlobalIds of the products
	// the edit deleted. The new geometry joins the source as one more streamed
	// model, then the objects drawn before are removed, so nothing blinks. The
	// .ifcview no longer matches the model, so a save writes none.
	static async redraw( modelId, ids, removed = [] ) {

		const { Models, Geometry } = this.bonsai.tool;
		const record = Models.get( modelId );
		if ( ! record?.file || ! this.adapter ) throw new Error( 'viewer: that model is not drawn from a live IFC file' );
		const guids = [ ...removed, ...ids.map( ( id ) => record.file.byId( id ).GlobalId ).filter( Boolean ) ];
		if ( ! guids.length ) return;
		Models.set( modelId, { viewStale: true } );
		const api = this.adapter;
		const stale = new Set( await this.objectIds( modelId, guids ) );
		const selected = api.getSelectedObjects().filter( ( row ) => stale.has( row.objectId ) ).map( ( row ) => row.guid );
		let drawn = false;
		if ( ids.length ) {

			const { sessionModelId } = api.streamBegin( { sourceId: record.sourceId } );
			let result;
			try {

				result = await Geometry.streamProducts( record.file, ids, ( shapes ) => api.streamShapes( sessionModelId, shapes ) );

			} catch ( error ) {

				api.streamCancel( sessionModelId );
				throw error;

			}

			// The model is drawn and reported loaded here, which applies the
			// document to the new objects.
			await api.streamEnd( sessionModelId, { georef: result.georef } );
			drawn = result.shapeCount > 0;

		}

		if ( stale.size ) api.removeObjects( [ ...stale ] );
		if ( drawn ) {

			await this.queue;
			const again = await this.objectIds( modelId, selected );
			if ( again.length ) api.addToSelection( again );

		}

		api.requestRedraw();

	}

	// A click selects an element assembly as a whole; Shift reaches its parts.
	static async useIfcAssemblies( modelId ) {

		const api = this.adapter;
		const record = this.bonsai.tool.Models.get( modelId );
		if ( ! api?.setAssemblies || ! record?.file ) return 0;
		const nodes = Aggregate.tree( record.file );
		if ( ! nodes.length ) {

			api.clearAssemblies( record.sourceId );
			return 0;

		}

		await this.drawn( modelId );
		await this.objects();
		api.setAssemblies( record.sourceId, nodes );
		return nodes.length;

	}

	// Where the viewer placed a model from its georeferencing, or null.
	static georef( modelId ) {

		return this.adapter?.getModelGeoref( this._sourceOf( modelId ) ) ?? null;

	}

	// The canvas pixel of a world point, or null behind the camera.
	static projectPoint( xyz ) {

		return this.adapter?.projectWorld( xyz ) ?? null;

	}

	// The image size of a snapshot preset, or undefined.
	static snapshotSize( name ) {

		return SNAPSHOT_SIZES[ name ];

	}

	// A model placement as the viewer gives it, as the document keeps it.
	static fromViewerTransform( transform ) {

		return fromViewerTransform( transform );

	}

}
