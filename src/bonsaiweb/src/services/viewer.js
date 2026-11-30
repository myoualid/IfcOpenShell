// This file was generated with the assistance of an AI coding tool.

// bonsai.viewer: the session's IfcViewer, and the only code that talks to it
// about what the document holds.
//
//   bonsai.viewer.api          the raw IfcViewer api, or null before start()
//   await bonsai.viewer.ready() resolves with it
//   await bonsai.viewer.settled() once the viewer shows the current document
//
// The viewer follows the document. When bonsai.state.doc changes, reconcile()
// compares it with the previous one and applies the difference: unit, false
// origin, model transforms, which models and objects are visible, colours and
// render settings. A model that finishes loading gets its part of the
// document the same way. Commands change the document, never the viewer, for
// anything the project saves.
//
// Clicks, box selections and finished loads come from the viewer. They set
// session state (selection, active object) and emit events.
//
// The wasm looks up #viewer-canvas and #marquee by id, so one page holds one
// viewer.

import viewerGlueUrl from '@aeco-dev/viewer/dist/IfcViewerWeb.js?url';
import viewerApiUrl from '@aeco-dev/viewer/dist/ifcviewer.js?url';
import { objectState, isObjectVisible, modelVisible } from '../core/document.js';
import { sidecarFromIfcMeshes } from '../pipeline/ifcview/index.js';
import { viewerTransform } from '../persistence/ifcfed.js';
import { elementAssemblies } from './ifc.js';
import { resolvePick } from './measure.js';
import { createLogger } from '../util/log.js';

const log = createLogger( 'viewer' );

// Must match IFCVIEW_VERSION. IfcViewer.create refuses to start without it.
const SIDECAR_FORMAT_VERSION = 19;
const NAV_PRESET = 'blender';

// Snapshot size presets, in the options viewer.snapshot takes.
export const SNAPSHOT_SIZES = Object.freeze( {
	viewport: {},
	viewport2x: { scale: 2 },
	hd: { width: 1920, height: 1080 },
	uhd: { width: 3840, height: 2160 },
	uhd8k: { width: 7680, height: 4320 },
} );

const RENDER_SETTERS = {
	background: 'setBackground',
	mode: 'setRenderMode',
	fog: 'setFog',
	shading: 'setShading',
	edges: 'setEdges',
	ambientOcclusion: 'setAmbientOcclusion',
};

let scriptsLoading = null;

function appendScript( src ) {

	return new Promise( ( resolve, reject ) => {

		const script = document.createElement( 'script' );
		script.src = src;
		script.onload = () => resolve();
		script.onerror = () => reject( new Error( `Failed to load ${ src }` ) );
		document.head.appendChild( script );

	} );

}

function loadViewerScripts() {

	if ( typeof globalThis.createIfcViewer === 'function' && globalThis.IfcViewer ) return Promise.resolve();
	scriptsLoading ??= ( async () => {

		for ( const src of [ viewerGlueUrl, viewerApiUrl ] ) await appendScript( src );

	} )();
	return scriptsLoading;

}

// The tool flags the ribbon shows.
export function readControls( api ) {

	return {
		section: api.sectionActive(),
		fly: api.flyActive(),
		ortho: api.projectionIsOrtho(),
		grid: api.gridVisible(),
		axes: api.originAxesVisible(),
		fog: api.fogVisible(),
		xray: api.xrayActive(),
		outline: api.selectionOutlineEnabled(),
	};

}

const json = ( value ) => JSON.stringify( value ?? null );

export class ViewerService {

	constructor( bonsai ) {

		this.bonsai = bonsai;
		this.api = null;
		this.overlays = [];
		this.loadWaiters = new Set();
		// An opened project owns the false origin: it is applied again after
		// every model is queued, because the first load clears the scene.
		this.projectPlacement = false;
		this.queue = Promise.resolve();
		this.pickGeneration = 0;
		this.viewportPickSerial = 0;
		this.boxGeneration = 0;
		this.unbindOriginReadout = null;
		this._resetReady();

	}

	_resetReady() {

		this.readyPromise = new Promise( ( resolve ) => {

			this.resolveReady = resolve;

		} );

	}

	// The raw api, or null. Same as `.api`.
	get() {

		return this.api;

	}

	ready() {

		return this.readyPromise;

	}

	// Resolves once every document change so far is on screen.
	settled() {

		return this.queue;

	}

	// LIFECYCLE

	// `options.viewerApi` replaces the IfcViewer: an object with the same
	// methods, such as the fake one the tests use.
	async create( viewport ) {

		if ( this.api ) throw new Error( 'bonsai: the viewer is already created' );
		const api = this.bonsai.options.viewerApi ?? await this._createIfcViewer( viewport );
		api.onSelect( ( pick ) => this.publishPick( pick ) );
		api.onSelectionChange( ( ids ) => this._onSelection( ids ) );
		api.onModelLoaded( ( payload ) => this._onModelLoaded( payload ) );

		this.api = api;
		this.bonsai.state.setSession( { navPreset: api.navPreset?.() ?? NAV_PRESET } );
		this.resolveReady( api );
		return api;

	}

	async _createIfcViewer( viewport ) {

		const canvas = document.createElement( 'canvas' );
		// The wasm reads this element's CSS box every frame and sizes the
		// WebGPU surface from it. Do not set canvas.width / height here.
		canvas.id = 'viewer-canvas';
		canvas.style.cssText = 'position:absolute;inset:0;display:block;width:100%;height:100%;outline:none;';
		viewport.appendChild( canvas );
		this._overlay( viewport, 'marquee' );

		await loadViewerScripts();

		let x, y, controls = '';
		const api = await globalThis.IfcViewer.create( {
			canvas,
			sidecarFormatVersion: SIDECAR_FORMAT_VERSION,
			navPreset: NAV_PRESET,
			moduleFactory: globalThis.createIfcViewer,
			onFrame: ( frameApi ) => {

				if ( frameApi.isLive() ) {

					const state = readControls( frameApi );
					const key = JSON.stringify( state );
					if ( key !== controls ) {

						controls = key;
						this.bonsai.state.setSession( { tools: state } );
						this.bonsai.emit( 'viewerToolsChanged', state );

					}

				}

				// A window move can discard the bitmap with no event.
				if ( x === screenX && y === screenY ) return;
				x = screenX; y = screenY;
				frameApi.requestRedraw();

			},
		} );

		await api.ready;
		api.setOriginAxes( { size: 1000, visible: true } );
		const readout = this._overlay( viewport, 'origin-readout' );
		readout.hidden = true;
		this.unbindOriginReadout = api.bindOriginReadout( readout );
		api.canvas ??= canvas;
		api.requestRedraw();
		return api;

	}

	destroy() {

		this.unbindOriginReadout?.();
		this.unbindOriginReadout = null;
		for ( const el of this.overlays ) el.remove();
		this.overlays = [];
		this.api?.canvas?.remove?.();
		this.api = null;
		this._resetReady();

	}

	_overlay( viewport, id ) {

		const el = document.createElement( 'div' );
		el.id = id;
		viewport.appendChild( el );
		this.overlays.push( el );
		return el;

	}

	// VIEWER EVENTS

	// The element row of an object: guid, name and class live in the element
	// table, which getObjects() builds for every loaded model.
	async _elementRow( objectId ) {

		const api = this.api;
		const find = () => api.getSelectedObjects().find( ( row ) => row.objectId === objectId );
		let row = find();
		if ( ! row || ! ( 'guid' in row || 'name' in row || 'type' in row ) ) {

			try {

				await api.getObjects();
				row = find();

			} catch { /* element table is not resident yet */ }

		}

		return row;

	}

	// A pick becomes the active object. Clicks can overlap: a slower lookup
	// for an earlier pick must not publish after a later one.
	async publishPick( pick ) {

		this.viewportPickSerial ++;
		const generation = ++ this.pickGeneration;
		if ( pick?.objectId ) await this._elementRow( pick.objectId );
		if ( generation === this.pickGeneration ) this._setActive( pick );

	}

	_setActive( pick ) {

		const active = pick?.objectId || pick?.guid ? pick : null;
		this.bonsai.state.setSession( { active } );
		this.bonsai.emit( 'objectPicked', active );

	}

	_onSelection( ids ) {

		this.bonsai.state.setSession( { selection: ids ?? [] } );
		const measure = this.bonsai.measure;
		if ( measure.mode() === 'volume' ) {

			measure.syncVolume( this.api, ids );
			this.bonsai.emit( 'measureChanged', measure.snapshot() );

		}

		// A click runs this, then publishPick, in the same turn. A marquee
		// only runs this: publish its active object here.
		const serial = this.viewportPickSerial;
		const generation = ++ this.boxGeneration;
		queueMicrotask( async () => {

			const stale = () => serial !== this.viewportPickSerial || generation !== this.boxGeneration;
			if ( stale() ) return;
			if ( ! ids?.length ) {

				this._setActive( null );
				return;

			}

			const activeId = this.api.getActiveObject() || ids[ 0 ];
			const pick = await this._elementRow( activeId ) ?? { objectId: activeId };
			if ( ! stale() ) this._setActive( pick );

		} );

	}

	_onModelLoaded( { sourceId, sessionModelId } ) {

		for ( const waiter of [ ...this.loadWaiters ] ) waiter( sourceId );
		if ( this.projectPlacement ) this.applyPlacement();
		this.queue = this.queue.then( () => this._applyModel( sourceId, this.bonsai.state.get().doc ) ).catch( ( error ) => log.warn( 'apply model:', error ) );
		this.bonsai.emit( 'modelLoaded', { sourceId, sessionModelId } );

	}

	// Resolves once `sourceId` has loaded, or after the timeout.
	sourceLoaded( sourceId, timeoutMs = 10000 ) {

		return new Promise( ( resolve ) => {

			const done = () => {

				clearTimeout( timer );
				this.loadWaiters.delete( onLoaded );
				resolve();

			};

			const onLoaded = ( id ) => {

				if ( id === sourceId ) done();

			};

			const timer = setTimeout( done, timeoutMs );
			this.loadWaiters.add( onLoaded );

		} );

	}

	// OBJECTS

	// Every element row: { objectId, guid, name, type, sourceId }. Empty
	// until a model is drawn. IfcViewer keeps the table itself and builds it
	// again when the scene changes.
	async objects() {

		if ( ! this.api ) return [];
		try {

			return await this.api.getObjects();

		} catch {

			return [];

		}

	}

	async objectIdsOfSource( sourceId ) {

		return ( await this.objects() )
			.filter( ( row ) => row.sourceId === sourceId && row.objectId > 0 )
			.map( ( row ) => row.objectId );

	}

	// Viewer objectIds of GlobalIds in one source. One product can be drawn
	// as several objects that share its GlobalId.
	async objectIds( sourceId, guids ) {

		if ( ! guids?.length ) return [];
		const want = new Set( guids );
		return ( await this.objects() )
			.filter( ( row ) => row.sourceId === sourceId && want.has( row.guid ) )
			.map( ( row ) => row.objectId );

	}

	// GlobalIds of the selected objects in one source.
	async selectedGuids( sourceId ) {

		if ( ! this.api ) return [];
		await this.objects();
		return [ ...new Set( this.api.getSelectedObjects()
			.filter( ( row ) => row.sourceId === sourceId && row.guid )
			.map( ( row ) => row.guid ) ) ];

	}

	// objectIds or GlobalIds → Map of document model id → GlobalIds. Objects
	// of a source with no document model (meshes, the sample) are left out.
	async guidsByModel( ids ) {

		const rows = await this.objects();
		const byId = new Map( rows.map( ( row ) => [ row.objectId, row ] ) );
		const out = new Map();
		const add = ( row ) => {

			const modelId = this.bonsai.models.modelIdOf( row?.sourceId );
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

	// Model ids of every model that is drawn.
	loadedModelIds() {

		return this.bonsai.models.list().map( ( record ) => record.modelId ).filter( Boolean );

	}

	// RECONCILE

	reconcile( previous, next ) {

		this.queue = this.queue
			.then( () => this._reconcile( previous, next ) )
			.catch( ( error ) => log.warn( 'reconcile:', error ) );
		return this.queue;

	}

	async _reconcile( previous, next ) {

		const api = this.api;
		if ( ! api ) return;
		const before = previous?.project;
		const after = next.project;
		if ( json( before?.unit ) !== json( after.unit ) ) api.setFederationUnit( after.unit );
		if ( json( before?.origin ) !== json( after.origin ) ) api.setFalseOrigin( after.origin );

		const colors = json( this._colors( previous ) ) !== json( this._colors( next ) );
		for ( const record of this.bonsai.models.list() ) {

			const { modelId, sourceId } = record;
			if ( ! modelId ) continue;
			const was = before?.models.find( ( model ) => model.id === modelId );
			const now = after.models.find( ( model ) => model.id === modelId );
			if ( ! now ) continue;
			if ( json( was?.transform ) !== json( now.transform ) ) this._applyTransform( sourceId, now );
			const visibleBefore = previous ? modelVisible( previous, modelId ) : true;
			if ( visibleBefore !== modelVisible( next, modelId ) || json( previous?.objects[ modelId ]?.base ) !== json( next.objects[ modelId ]?.base ) || json( previous?.objects[ modelId ]?.except ) !== json( next.objects[ modelId ]?.except ) ) {

				await this._applyVisibility( sourceId, modelId, next );

			}

		}

		if ( colors ) await this._applyColors( next );
		this._applyRender( previous?.render, next.render );

	}

	_colors( doc ) {

		if ( ! doc ) return null;
		return Object.fromEntries( Object.entries( doc.objects ).map( ( [ id, state ] ) => [ id, state.colors ] ) );

	}

	// The unit and false origin of the document, applied now. A project that
	// was opened calls this after each model is queued.
	applyPlacement() {

		const { unit, origin } = this.bonsai.state.get().doc.project;
		this.api?.setFederationUnit( unit );
		this.api?.setFalseOrigin( origin );

	}

	_applyTransform( sourceId, model ) {

		const xf = viewerTransform( model.transform );
		if ( xf ) this.api.setModelTransform( sourceId, xf );
		else this.api.clearModelTransform( sourceId );

	}

	async _applyVisibility( sourceId, modelId, doc ) {

		const api = this.api;
		const ids = await this.objectIdsOfSource( sourceId );
		if ( ! ids.length ) return;
		if ( ! modelVisible( doc, modelId ) ) {

			api.setVisible( ids, false );
			return;

		}

		const state = objectState( doc, modelId );
		if ( state.base === 'shown' && ! state.except.length ) {

			api.setVisible( ids, true );
			return;

		}

		const rows = ( await this.objects() ).filter( ( row ) => row.sourceId === sourceId && row.objectId > 0 );
		const shown = [];
		const hidden = [];
		for ( const row of rows ) ( isObjectVisible( state, row.guid ) ? shown : hidden ).push( row.objectId );
		if ( shown.length ) api.setVisible( shown, true );
		if ( hidden.length ) api.setVisible( hidden, false );

	}

	// clearColors() is scene-wide, so every colour is applied again.
	async _applyColors( doc ) {

		const api = this.api;
		api.clearColors();
		for ( const record of this.bonsai.models.list() ) {

			const colors = doc.objects[ record.modelId ]?.colors ?? {};
			for ( const [ color, guids ] of Object.entries( colors ) ) {

				const ids = await this.objectIds( record.sourceId, guids );
				if ( ids.length ) api.setColor( ids, color );

			}

		}

	}

	_applyRender( before, after ) {

		for ( const [ key, method ] of Object.entries( RENDER_SETTERS ) ) {

			const value = after?.[ key ];
			if ( value == null || json( before?.[ key ] ) === json( value ) ) continue;
			if ( typeof this.api[ method ] === 'function' ) this.api[ method ]( value );

		}

	}

	// Everything the document says about one model, for a model that has just
	// loaded.
	async _applyModel( sourceId, doc ) {

		const modelId = this.bonsai.models.modelIdOf( sourceId );
		if ( ! modelId || ! this.api ) return;
		const model = doc.project.models.find( ( item ) => item.id === modelId );
		if ( model?.transform ) this._applyTransform( sourceId, model );
		const state = doc.objects[ modelId ];
		if ( ! modelVisible( doc, modelId ) || ( state && ( state.base !== 'shown' || state.except.length ) ) ) {

			await this._applyVisibility( sourceId, modelId, doc );

		}

		if ( state && Object.keys( state.colors ).length ) await this._applyColors( doc );

	}

	// Everything the document says, applied from scratch. Project open calls it.
	async applyDocument( doc ) {

		await this.settled();
		this.applyPlacement();
		this._applyRender( null, doc.render );
		for ( const record of this.bonsai.models.list() ) await this._applyModel( record.sourceId, doc );
		if ( doc.sections && typeof this.api?.setSectionPlanes === 'function' ) this.api.setSectionPlanes( doc.sections );

	}

	// What the document cannot follow as it happens: the camera and the
	// section planes. The project reads them before a save.
	capture() {

		const api = this.api;
		if ( ! api ) return {};
		const camera = api.getCamera();
		let sections = null;
		try {

			sections = api.sectionActive?.() ? api.getSectionPlanes?.() ?? null : null;

		} catch { /* older viewer build */ }

		return { camera, origin: api.getFalseOrigin(), sections };

	}

	// MESHES AND ASSEMBLIES

	// Add meshes made outside an IFC file as a new viewer source, and resolve
	// its source id once it has loaded. Each mesh has the ifcopenshell geom
	// shape: { id, vertices, normals, faces, colors, materialIds, transform }.
	// `metadata` maps a mesh id to { guid, name, type }.
	async addMeshes( meshes, { name = 'meshes', metadata = new Map() } = {} ) {

		const bytes = await sidecarFromIfcMeshes( meshes, metadata );
		const file = new File( [ bytes ], `${ name.replace( /\.ifcview$/i, '' ) }.ifcview` );
		const sourceId = await this.api.addFile( file, { name } );
		await this.sourceLoaded( sourceId );
		this.api.requestRedraw();
		return sourceId;

	}

	// IfcViewer cannot drop one model. This hides its objects and frees its
	// GPU buffers, so it is no longer drawn.
	async removeSource( sourceId ) {

		const ids = await this.objectIdsOfSource( sourceId );
		if ( ids.length ) this.api.hide( ids );
		this.api.unloadModel( sourceId );
		this.api.requestRedraw();

	}

	// A click selects an element assembly as a whole; Shift reaches its parts.
	async useIfcAssemblies( sourceId, file ) {

		const api = this.api;
		if ( ! api?.setAssemblies || ! file ) return 0;
		const nodes = elementAssemblies( file );
		if ( ! nodes.length ) {

			api.clearAssemblies( sourceId );
			return 0;

		}

		const rows = await this.objects();
		if ( ! rows.some( ( row ) => row.sourceId === sourceId ) ) {

			await this.sourceLoaded( sourceId );
			await this.objects();

		}

		api.setAssemblies( sourceId, nodes );
		return nodes.length;

	}

	// The world point under canvas-relative CSS px: a surface hit when the
	// build has one, otherwise the horizontal plane through `anchor`.
	pickPoint( x, y, anchor = null ) {

		return resolvePick( this.api, { x, y }, anchor ? [ anchor ] : [] );

	}

}
