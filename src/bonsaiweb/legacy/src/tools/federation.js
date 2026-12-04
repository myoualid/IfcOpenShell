// This file was generated with the assistance of an AI coding tool.

// Federation: open models and projects, and save the project.
//
//   .ifc       as the desktop viewer opens it: the cached .ifcview of these
//              bytes when there is one, else stream the geometry from the
//              worker, draw it, and cache the .ifcview the viewer makes of it.
//              The live file opens alongside either way.
//   .ifcview   stream it.
//   .zip       a project: an .ifcfed and the files it names.
//   .ifcfed    a project with no model bytes.
//   URL        fetched, then the same.
//
// Every open resolves with { name, modelIds, warnings }. A model is added to
// the scene; a project replaces it. A file of another type rejects with
// INVALID_ARGUMENT. Progress goes out as modelLoadStarted, a live file as
// liveIfcReady.
//
// The library never decides where bytes go: options.storage does, with
// write( { filename, blob } ) and read() (core/storage.js).

import { BonsaiError } from '../core/errors.js';
import { createLogger } from '../core/log.js';
import { basename, isProjectPath, lookupFile, sidecarPath } from '../core/paths.js';
import { ifcviewCache } from '../core/storage.js';
import { pack, unpack } from '../formats/project.js';
import { listZipEntries, readZipEntry, writeStoredZip } from '../formats/zip.js';
import { SIDECAR_FORMAT_VERSION } from '../viewer/load.js';
import { Tool } from '../core/tool.js';

const log = createLogger( 'files' );

const sidecarName = ( ifcName ) => String( ifcName ).replace( /\.ifc$/i, '.ifcview' );

const NO_VIEWER = 'a session with no viewer opens .ifc files only';

export class Federation extends Tool {

	static ifcviewCache = null;

	static _cache() {

		this.ifcviewCache ??= ifcviewCache( SIDECAR_FORMAT_VERSION );
		return this.ifcviewCache;

	}

	// OPEN

	// A File (any model or project type), a URL, or project entries
	// [ { path, bytes } ]. Resolves with { name, modelIds, warnings }.
	// options: { label } names a project given as entries, { name } a URL.
	static async open( source, options = {} ) {

		await this.bonsai.tool.Viewer.ready();
		if ( Array.isArray( source ) ) return this._openProject( source, options.label );
		if ( typeof source === 'string' ) return this._openUrl( source, options.name );
		return this._openFile( source );

	}

	// Reads the storage of the page and opens what it gives. null when it gives nothing.
	static async read( storage = this.bonsai.options.storage ) {

		const source = await storage?.read?.();
		return source ? this.open( source ) : null;

	}

	static async _openUrl( url, given ) {

		const res = await fetch( url );
		if ( ! res.ok ) throw new Error( `fetch ${ url } failed: ${ res.status }` );
		const bytes = new Uint8Array( await res.arrayBuffer() );
		const name = given ?? decodeURIComponent( String( url ).split( '?' )[ 0 ].split( '/' ).pop() || '' );
		return this._openFile( new File( [ bytes ], name || 'model.ifc' ) );

	}

	// Any file the user picks or drops.
	static async _openFile( file ) {

		const lower = file.name.toLowerCase();
		const model = ( modelId ) => ( { name: file.name, modelIds: [ modelId ], warnings: [] } );
		if ( lower.endsWith( '.ifcview' ) ) return model( await this._addSource( file ) );
		if ( lower.endsWith( '.zip' ) ) {

			const zipBytes = new Uint8Array( await file.arrayBuffer() );
			const entries = [];
			for ( const entry of listZipEntries( zipBytes ) ) {

				if ( entry.name && ! entry.name.endsWith( '/' ) ) entries.push( { path: entry.name, bytes: await readZipEntry( zipBytes, entry ) } );

			}

			if ( ! entries.some( ( entry ) => isProjectPath( entry.path ) ) ) throw new BonsaiError( 'INVALID_ARGUMENT', `${ file.name }: this zip has no project (.ifcfed)` );
			return this._openProject( entries, file.name );

		}

		if ( isProjectPath( file.name ) ) {

			return this._openProject( [ { path: file.name, bytes: new Uint8Array( await file.arrayBuffer() ) } ], file.name );

		}

		if ( ! lower.endsWith( '.ifc' ) ) throw new BonsaiError( 'INVALID_ARGUMENT', `${ file.name }: not a model or a project (.ifc, .ifcview, .ifcfed, .zip)` );
		const bytes = new Uint8Array( await file.arrayBuffer() );
		// A main-thread copy, before postMessage transfers the buffer.
		return model( await this._openIfc( bytes, bytes.slice(), file.name ) );

	}

	// A project: an `.ifcfed` and the files it names, as { path, bytes }.
	// Replaces the scene and the state, and forgets the undo history.
	static async _openProject( entries, label = 'project.ifcfed' ) {

		const { Viewer } = this.bonsai.tool;
		const { state, files, warnings } = unpack( entries, label );
		this.clear();
		this.bonsai.state.replace( state, { revision: 0 } );
		this.bonsai.ops.clearUndo();
		Viewer.applyPlacement();
		const modelIds = [];
		for ( const model of state.project.models ) {

			if ( model.connector !== 'local' ) {

				warnings.push( `${ model.displayName }: connector '${ model.connector }' is not loaded in the browser.` );
				continue;

			}

			const modelId = await this._openProjectModel( files, model );
			if ( ! modelId ) {

				warnings.push( `${ model.displayName }: missing ${ model.path }.` );
				continue;

			}

			Viewer.applyPlacement();
			modelIds.push( modelId );

		}

		// The home view goes on after the viewer's own framing of the last model.
		const home = state.project.homeView;
		if ( home && this.bonsai.tool.Viewer.api() ) {

			void Promise.all( modelIds.map( ( id ) => Viewer.drawn( id ) ) ).then( () => this.bonsai.tool.Viewer.api()?.setCamera( home ) );

		}

		await Viewer.applyState();
		this.markSaved();
		if ( warnings.length ) log.warn( warnings.join( '\n' ) );
		this.bonsai.signals.emit( 'projectOpened', { name: state.project.name, warnings } );
		return { name: state.project.name, modelIds, warnings };

	}

	// Removes every model from the scene and the session.
	static clear() {

		this.bonsai.tool.Viewer.clear();
		this.bonsai.tool.Models.clear();

	}

	// THE STEPS OF AN OPEN. Each resolves with the model id.

	// The progress of a geometry stream, as the modelLoadStarted signal.
	static _progress( ratio ) {

		this.bonsai.signals.emit( 'modelLoadStarted', {
			source: 'convert',
			phase: ratio < 1 ? 'tessellating' : 'complete',
			message: ratio < 1 ? `Tessellating… ${ Math.round( ratio * 100 ) }%` : 'Geometry ready',
			ratio,
		} );

	}

	// Adds a file to the viewer before it has streamed. The first model
	// replaces the viewer's sample. `modelId` is the id a project gives it.
	static async _addSource( file, modelId ) {

		const { Models } = this.bonsai.tool;
		if ( ! this.bonsai.tool.Viewer.api() ) throw new BonsaiError( 'NOT_ALLOWED', `${ file.name }: ${ NO_VIEWER }` );
		const replace = ! Models.list().length;
		const sourceId = await this.bonsai.tool.Viewer.api().addFile( file, { replace } );
		const view = /\.ifcview$/i.test( file.name ) ? { name: file.name, file } : undefined;
		const record = Models.add( { sourceId, name: file.name, modelId, view } );
		this.bonsai.tool.Viewer.adopt( sourceId );
		return record.modelId;

	}

	// With no viewer, an .ifc is a live file only. Its .ifcview, when it has
	// one, is kept for the next save.
	static async _liveOnly( liveBytes, ifcName, modelId, view = undefined ) {

		const record = this.bonsai.tool.Models.add( { name: ifcName, modelId, view } );
		await this.attachLive( record.modelId, liveBytes, ifcName );
		return record.modelId;

	}

	// A model of a project: its .ifcview alone, its .ifc with the .ifcview
	// beside it (streams the .ifcview, then opens the live file), or its
	// .ifc alone. null when the project's files do not have it.
	static async _openProjectModel( files, model ) {

		const main = lookupFile( files, model.path );
		if ( ! main ) return null;
		const name = basename( model.path );
		if ( /\.ifcview$/i.test( name ) ) return this._addSource( new File( [ main.bytes ], name ), model.id );
		const side = lookupFile( files, sidecarPath( name ) );
		if ( ! side ) return this._openIfc( main.bytes, main.bytes.slice(), name, model.id );
		const file = new File( [ side.bytes ], sidecarName( name ) );
		if ( ! this.bonsai.tool.Viewer.api() ) return this._liveOnly( main.bytes, name, model.id, { name: file.name, file } );
		const modelId = await this._addSource( file, model.id );
		await this.attachLive( modelId, main.bytes, name );
		return modelId;

	}

	// LIVE FILES

	// Opens the live file of a model. A model that ifcopenshell
	// cannot open stays drawn with no live file: the error signal says why.
	static async attachLive( modelId, bytes, name, liveTask ) {

		const { Models } = this.bonsai.tool;
		let file;
		try {

			file = await ( liveTask ?? this.bonsai.tool.Ifc.open( bytes, name, { lazy: true } ) );

		} catch ( error ) {

			log.error( `live IFC open failed for ${ name }:`, error );
			this.bonsai.signals.emit( 'error', { source: 'federation.live', message: `${ name }: ${ error?.message ?? error }` } );
			return null;

		}

		const data = bytes instanceof Uint8Array ? bytes : new Uint8Array( bytes );
		const record = Models.set( modelId, { name, file, ifc: { name, data } } );
		this.bonsai.signals.emit( 'liveIfcReady', { modelId: record.modelId, name, file } );
		return file;

	}

	// An .ifc, as the desktop SceneLoader opens it. The cached .ifcview of
	// these bytes streams from the cache, and the IFC opens once that model
	// is drawn: the parse blocks the main thread, so it must not hold up the
	// first frame. Without a cache, the worker streams the geometry, the
	// viewer draws it when the stream ends, and the .ifcview it assembled
	// goes into the cache for the next open; the live parse overlaps the
	// stream.
	static async _openIfc( bytes, liveBytes, ifcName, givenId ) {

		const { Models, Viewer, Geometry } = this.bonsai.tool;
		const api = this.bonsai.tool.Viewer.api();
		if ( ! api ) return this._liveOnly( liveBytes, ifcName, givenId );
		const key = await this._cache().key( liveBytes );
		const cached = await this._cache().get( key );
		if ( cached ) {

			log.log( `${ ifcName }: .ifcview from the cache` );
			const modelId = await this._addSource( new File( [ cached ], sidecarName( ifcName ) ), givenId );
			await Viewer.drawn( modelId );
			await this.attachLive( modelId, liveBytes, ifcName );
			return modelId;

		}

		const liveTask = this.bonsai.tool.Ifc.open( liveBytes, ifcName, { lazy: true } );
		// The live parse is awaited below; until then its failure is not unhandled.
		liveTask.catch( () => {} );
		const name = sidecarName( ifcName );
		if ( ! Models.list().length ) api.clearScene();
		const { sourceId, sessionModelId } = api.streamBegin( { name } );
		const { modelId } = Models.add( { sourceId, name, modelId: givenId } );
		const result = await Geometry.stream( bytes, ifcName, {
			onShapes: ( shapes ) => api.streamShapes( sessionModelId, shapes ),
			onProgress: ( ratio ) => this._progress( ratio ),
		} ).catch( ( error ) => {

			api.streamCancel( sessionModelId );
			throw error;

		} );

		// The desktop writes the .ifcview in the background; so does this.
		// The model is drawn already: a failed cache write only costs the next open.
		void api.streamEnd( sessionModelId, { georef: result.georef, sidecar: true } ).then( ( sidecar ) => {

			if ( ! sidecar || ! Models.get( modelId ) ) return;
			const file = new File( [ sidecar ], name );
			Models.set( modelId, { view: { name, file } } );
			return this._cache().put( key, file );

		} ).catch( ( error ) => log.warn( `${ ifcName }: .ifcview cache write failed:`, error ) );
		await this.attachLive( modelId, liveBytes, ifcName, liveTask );
		return modelId;

	}

	// SAVE

	// True when the state or a model changed since the last save or open.
	static dirty() {

		const { saved, models } = this.bonsai.context.get();
		return this.bonsai.state.revision !== saved.revision || models.some( ( record ) => record.revision !== ( saved.models[ record.modelId ] ?? 0 ) );

	}

	// What a save compares with: the revision of the state and of each model.
	static markSaved() {

		const { revision } = this.bonsai.state;
		const models = Object.fromEntries( this.bonsai.context.get().models.map( ( record ) => [ record.modelId, record.revision ] ) );
		this.bonsai.context.set( { saved: { revision, models } } );

	}

	static hasStorage() {

		return Boolean( this.bonsai.options.storage );

	}

	// Reads what the state cannot follow as it happens (the camera, the
	// false origin the viewer may have guessed, the section planes) into it.
	static _capture() {

		const { camera, origin, sections } = this.bonsai.tool.Viewer.capture();
		if ( ! camera ) return;
		this.bonsai.state.update( ( draft ) => {

			draft.project.homeView = {
				target: [ ...camera.target ],
				distance: Number( camera.distance ) || 50,
				yaw: Number( camera.yaw ) || 0,
				pitch: Number( camera.pitch ) || 0,
			};
			if ( origin ) draft.project.origin = { xyz: [ ...( origin.xyz ?? [ 0, 0, 0 ] ) ], rzDeg: Number( origin.rzDeg ) || 0 };
			draft.sections = sections ?? null;

		} );

	}

	// The bytes of each model: Map of model id → { ifc, view }. The .ifc is
	// the live file when it was edited; the .ifcview is there while it matches.
	static async modelFiles() {

		const { Models } = this.bonsai.tool;
		const out = new Map();
		for ( const record of Models.list() ) {

			const view = Models.view( record );
			out.set( record.modelId, {
				ifc: Models.ifcBytes( record ),
				view: view ? { name: view.name, data: new Uint8Array( await view.file.arrayBuffer() ) } : null,
			} );

		}

		return out;

	}

	// The project as files: { name, files, warnings }. Marks it saved.
	static async save() {

		this._capture();
		const written = pack( this.bonsai.state.get(), await this.modelFiles() );
		// The model paths are now the entry names. Not an undo step.
		this.bonsai.state.replace( written.state );
		this.markSaved();
		if ( written.warnings.length ) log.warn( written.warnings.join( '\n' ) );
		this.bonsai.signals.emit( 'projectSaved', { name: written.stem, warnings: written.warnings } );
		return { name: written.stem, files: written.files, warnings: written.warnings };

	}

	// The project as one zip File: { file, warnings }. Marks it saved.
	static async saveZip() {

		const { name, files, warnings } = await this.save();
		return { file: new File( [ writeStoredZip( files ) ], `${ name }.zip`, { type: 'application/zip' } ), warnings };

	}

	// The project as one zip Blob, as it is now: { name, blob }. Nothing is
	// marked saved; autosave writes this.
	static async copy() {

		const written = pack( structuredClone( this.bonsai.state.get() ), await this.modelFiles() );
		return { name: written.stem, blob: new Blob( [ writeStoredZip( written.files ) ], { type: 'application/zip' } ) };

	}

	// Saves to options.storage (or the storage given). Resolves with
	// { filename, warnings }, or null when the user cancelled.
	static async write( storage = this.bonsai.options.storage ) {

		if ( ! storage ) throw new BonsaiError( 'NOT_ALLOWED', 'this page has no storage; pass options.storage, or call tool.Federation.save()' );
		const { file, warnings } = await this.saveZip();
		const written = await storage.write( { filename: file.name, blob: file } );
		return written === false ? null : { filename: file.name, warnings };

	}

	// A zip of { name, data } entries, stored without compression.
	static zip( entries ) {

		return writeStoredZip( entries );

	}

}
