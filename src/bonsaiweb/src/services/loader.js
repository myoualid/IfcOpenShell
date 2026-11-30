// This file was generated with the assistance of an AI coding tool.

// bonsai.loader: models into the scene.
//
//   .ifc       already in the scene: open the live file beside it. Otherwise
//              convert in the worker, stream the .ifcview, open the live file.
//   .ifcview   stream it (nothing when that model is already in the scene).
//   .glb/.gltf convert, stream, no live file.
//   .zip       with an .ifcfed: a project (openBag). Else one .ifc/.ifcview pair.
//   .ifcfed    a project with no model bytes.
//   URL        fetched, then the same.
//
// Loads are additive. Every model gets an entry in doc.project.models, so a
// save includes it. Progress goes out as modelLoadStarted, the live file as
// liveIfcReady.

import { addLocalModel } from '../core/document.js';
import { listZipEntries, readZipEntriesByExtension, readZipEntry } from '../pipeline/zip.js';
import { basename, bagFromEntries, isProjectPath, isStepBytes, lookupFile, sidecarPath } from '../persistence/ifcfed.js';
import { readProject } from '../persistence/project.js';
import { initIfcOpenShell } from '../runtime.js';
import { createLogger } from '../util/log.js';

const log = createLogger( 'loader' );

const sidecarName = ( ifcName ) => String( ifcName ).replace( /\.(ifc|glb|gltf)$/i, '.ifcview' );

export class Loader {

	constructor( bonsai ) {

		this.bonsai = bonsai;
		// True while a project is opening: its models are already in the document.
		this.opening = false;
		this.homePending = 0;

	}

	get viewer() {

		return this.bonsai.viewer.api;

	}

	get models() {

		return this.bonsai.models;

	}

	// Hooks for one load: the geometry overrides { kernel, thread, delivery },
	// plus conversion progress, re-sent as modelLoadStarted.
	_hooks( options = {} ) {

		return {
			...options,
			onConvertProgress: ( progress ) => {

				options.onConvertProgress?.( progress );
				this.bonsai.emit( 'modelLoadStarted', { source: 'convert', ...progress } );

			},
		};

	}

	// SOURCES

	// Adds a file to the viewer. Resolves with its source id at once, before
	// it has streamed. The first model replaces the viewer's embedded sample.
	async addFile( file, options = {} ) {

		const opts = { ...options };
		if ( opts.replace || ! this.models.list().length ) {

			this.models.clear();
			opts.replace = true;

		}

		const sourceId = await this.viewer.addFile( file, opts );
		const name = file?.name;
		if ( typeof name === 'string' && /\.ifcview$/i.test( name ) ) {

			this.models.set( sourceId, { name } ).view = { name, file };

		}

		this._track( sourceId, name );
		return sourceId;

	}

	// The document entry of a model added outside a project.
	_track( sourceId, name ) {

		if ( sourceId == null || this.opening ) return;
		const record = this.models.set( sourceId, { name } );
		let modelId = record.modelId;
		this.bonsai.state.updateDoc( ( doc ) => {

			modelId = addLocalModel( doc, name || `model-${ sourceId }.ifc`, modelId );

		} );
		record.modelId = modelId;

	}

	// The source already in the scene for this file name.
	_sourceBeside( name ) {

		return this.models.byName( name )?.sourceId ?? null;

	}

	canStream() {

		// The current wasm may not export the stream calls: feeding parts
		// through load_ifcview_from_source_c would leave the camera empty.
		const module = this.viewer?.module;
		return Boolean( module?._ifcv_begin_stream_c && module._ifcv_append_part_c && module._ifcv_end_stream_c );

	}

	_startStream( ifcName ) {

		if ( ! this.models.list().length ) this.viewer.clearScene();
		const name = sidecarName( ifcName );
		const sourceId = this.viewer.beginStream( { name } );
		this.models.set( sourceId, { name } );
		this._track( sourceId, name );
		return sourceId;

	}

	async _finishStream( sourceId, ifcName, sidecarBytes ) {

		const file = sidecarBytes instanceof File ? sidecarBytes : new File( [ sidecarBytes ], sidecarName( ifcName ) );
		this.models.set( sourceId ).view = { name: file.name, file };
		// Parts are the session geometry. If none flushed (a tiny model),
		// load the final sidecar as part 0.
		const stream = this.viewer._streams?.get?.( sourceId );
		if ( ! stream?.parts?.length ) await this.viewer.appendPart( sourceId, file );
		this.viewer.endStream( sourceId );
		return sourceId;

	}

	// Stream the sidecar unless this model is in the scene, then attach the
	// live file, which may already be opening.
	async _pairLive( liveBytes, ifcName, sidecarBytes, hooks, liveTask ) {

		const file = sidecarBytes instanceof File ? sidecarBytes : new File( [ sidecarBytes ], sidecarName( ifcName ) );
		let sourceId = this._sourceBeside( ifcName );
		if ( sourceId == null ) sourceId = await this.addFile( file, { replace: false } );
		if ( sourceId != null ) this.models.set( sourceId ).view = { name: file.name, file };
		if ( liveBytes ) await this._attachLive( sourceId, liveBytes, ifcName, hooks, liveTask );
		return sourceId;

	}

	// Drops every model and the scene. The document's model list is cleared
	// too, unless a project is opening.
	clear() {

		// clearScene keeps the hidden ids; a new model reuses none of them.
		this.viewer?.showAll?.();
		this.viewer?.clearScene();
		this.viewer?.clearAssemblies?.();
		this.models.clear();
		this.bonsai.viewer.projectPlacement = false;
		this.homePending = 0;

	}

	// FILES

	// Any file the user picks or drops. Resolves with the source id, or with
	// the project result for a project.
	async loadFile( file, options = {} ) {

		if ( ! file ) return null;
		const hooks = this._hooks( options );
		const lower = file.name.toLowerCase();
		if ( lower.endsWith( '.ifcview' ) ) {

			return this._sourceBeside( file.name ) ?? this.addFile( file, { replace: false } );

		}

		if ( lower.endsWith( '.glb' ) || lower.endsWith( '.gltf' ) ) {

			const existing = this._sourceBeside( file.name );
			if ( existing != null ) return existing;
			return this._convertAndPair( new Uint8Array( await file.arrayBuffer() ), null, file.name, hooks );

		}

		if ( lower.endsWith( '.zip' ) ) {

			const zipBytes = new Uint8Array( await file.arrayBuffer() );
			const named = listZipEntries( zipBytes )
				.filter( ( entry ) => entry.name && ! entry.name.endsWith( '/' ) )
				.map( ( entry ) => ( { path: entry.name, entry } ) );
			const bag = bagFromEntries( named.map( ( row ) => ( { path: row.path, bytes: null } ) ) );
			if ( bag.projects.length ) {

				const entries = [];
				for ( const row of named ) entries.push( { path: row.path, bytes: await readZipEntry( zipBytes, row.entry ) } );
				return this.openBag( entries, options, file.name );

			}

			return this._openModelZip( zipBytes, hooks, file.name );

		}

		if ( isProjectPath( file.name ) ) {

			const bytes = new Uint8Array( await file.arrayBuffer() );
			return this.openBag( [ { path: file.name, bytes } ], options, file.name );

		}

		if ( ! lower.endsWith( '.ifc' ) ) {

			log.log( `skipped unsupported type: ${ file.name }` );
			return null;

		}

		const bytes = new Uint8Array( await file.arrayBuffer() );
		// Keep a main-thread copy before postMessage transfers the buffer.
		const liveBytes = bytes.slice();
		const existing = this._sourceBeside( file.name );
		if ( existing != null ) {

			await this._attachLive( existing, liveBytes, file.name, hooks );
			return existing;

		}

		return this._convertAndPair( bytes, liveBytes, file.name, hooks );

	}

	// Fetch a URL and load it like a file.
	async loadUrl( url, options = {} ) {

		const res = await fetch( url );
		if ( ! res.ok ) throw new Error( `fetch ${ url } failed: ${ res.status }` );
		const bytes = new Uint8Array( await res.arrayBuffer() );
		const name = options.name ?? decodeURIComponent( String( url ).split( '?' )[ 0 ].split( '/' ).pop() || '' ) ?? 'model.ifc';
		return this.loadFile( new File( [ bytes ], name || 'model.ifc' ), options );

	}

	// PROJECTS

	// A project bag: an `.ifcfed` plus the files it names, as { path, bytes }.
	// Replaces the scene and the document.
	async openBag( entries, options = {}, label = 'project.ifcfed' ) {

		const hooks = this._hooks( options );
		const { doc, files, warnings } = readProject( entries, label );
		this.opening = true;
		try {

			this.clear();
			this.bonsai.state.replaceDoc( doc, { revision: 0 } );
			this.bonsai.commands.clearHistory();
			this.bonsai.viewer.projectPlacement = true;
			this.bonsai.viewer.applyPlacement();
			const loaded = [];
			for ( const model of doc.project.models ) {

				if ( model.connector !== 'local' ) {

					warnings.push( `${ model.displayName }: connector '${ model.connector }' is not loaded in the browser.` );
					continue;

				}

				if ( doc.project.homeView ) this.homePending += 1;
				const sourceId = await this._loadBagModel( files, model, hooks ).catch( ( error ) => {

					this._modelArrived();
					throw error;

				} );
				if ( sourceId == null ) {

					this._modelArrived( true );
					warnings.push( `${ model.displayName }: missing ${ model.path }.` );
					continue;

				}

				this.models.set( sourceId, { modelId: model.id } );
				this.bonsai.viewer.applyPlacement();
				loaded.push( sourceId );

			}

			if ( ! loaded.length && doc.project.homeView ) this.viewer.setCamera( doc.project.homeView );
			await this.bonsai.viewer.applyDocument( this.bonsai.state.get().doc );
			this.bonsai.state.setSession( { savedRevision: this.bonsai.state.get().revision, modelRevision: 0, savedModelRevision: 0 } );
			if ( warnings.length ) log.warn( warnings.join( '\n' ) );
			this.bonsai.emit( 'projectOpened', { name: doc.project.name, warnings } );
			return { sourceIds: loaded, warnings, name: doc.project.name };

		} finally {

			this.opening = false;

		}

	}

	// The camera of an opened project is set when its last model has loaded,
	// after the viewer's own framing.
	_modelArrived( missing = false ) {

		if ( this.homePending <= 0 ) return;
		this.homePending -= 1;
		const home = this.bonsai.state.get().doc.project.homeView;
		if ( this.homePending === 0 && home && ! missing ) this.viewer?.setCamera( home );

	}

	// Called by the session on modelLoaded.
	modelLoaded() {

		this._modelArrived();

	}

	async _loadBagModel( files, model, hooks ) {

		const main = lookupFile( files, model.path );
		if ( ! main ) return null;
		const fileName = basename( model.path );
		const step = isStepBytes( main.bytes );
		if ( /\.ifcview$/i.test( model.path ) && ! step ) {

			return this.addFile( new File( [ main.bytes ], fileName ), { replace: false } );

		}

		const ifcName = step && /\.ifcview$/i.test( fileName ) ? fileName.replace( /\.ifcview$/i, '.ifc' ) : fileName;
		const sideName = sidecarPath( ifcName );
		const side = sideName && sideName.toLowerCase() !== model.path.toLowerCase() ? lookupFile( files, sideName ) : null;
		if ( side && ! isStepBytes( side.bytes ) ) return this._pairLive( main.bytes, ifcName, side.bytes, hooks );
		if ( step || /\.ifc$/i.test( model.path ) ) return this._convertAndPair( main.bytes, main.bytes.slice(), ifcName, hooks );
		return null;

	}

	// A zip with no `.ifcfed`: one `.ifc` / `.ifcview` pair.
	async _openModelZip( zipBytes, hooks, zipName ) {

		const found = await readZipEntriesByExtension( zipBytes, [ '.ifcview', '.ifc' ] );
		const ifcview = found.find( ( f ) => f.entry.name.toLowerCase().endsWith( '.ifcview' ) );
		const ifcEntry = found.find( ( f ) => f.entry.name.toLowerCase().endsWith( '.ifc' ) );
		if ( ! ifcview && ! ifcEntry ) throw new Error( `zip ${ zipName } contains neither .ifcview nor .ifc` );

		const ifcName = ifcEntry?.entry.name.split( '/' ).pop();
		if ( ! ifcview ) {

			const existing = this._sourceBeside( ifcName );
			if ( existing != null ) {

				await this._attachLive( existing, ifcEntry.bytes.slice(), ifcName, hooks );
				return existing;

			}

			return this._convertAndPair( ifcEntry.bytes, ifcEntry.bytes.slice(), ifcName, hooks );

		}

		const viewName = ifcview.entry.name.split( '/' ).pop();
		const existing = ( ifcName && this._sourceBeside( ifcName ) ) ?? this._sourceBeside( viewName );
		if ( existing != null ) {

			if ( ifcEntry ) await this._attachLive( existing, ifcEntry.bytes, ifcName, hooks );
			return existing;

		}

		const sourceId = await this.addFile( new File( [ ifcview.bytes ], viewName ), { replace: false } );
		if ( ifcEntry ) await this._attachLive( sourceId, ifcEntry.bytes, ifcName, hooks );
		return sourceId;

	}

	// LIVE FILES

	// Opens IFC bytes with ifcopenshell on the main thread: reads FILE_SCHEMA
	// from the first 4 KB, loads that schema plugin, then opens. Resolves
	// with the file, or null when it cannot be opened.
	async parseIfc( bytes, name ) {

		try {

			const ifcopenshell = await import( 'ifcopenshell' );
			const runtime = await initIfcOpenShell();
			const stream = runtime.raw.parse.streamFromString( new TextDecoder().decode( bytes.slice( 0, 4096 ) ) );
			let header, declaration, schema;
			try {

				header = stream.header();
				declaration = header.fileSchema();
				schema = declaration.schemaIdentifiers()[ 0 ].toLowerCase();

			} finally {

				declaration?.destroy();
				header?.destroy();
				stream.destroy();

			}

			if ( ! runtime.loadedPlugins().includes( `schema:${ schema }` ) ) await runtime.loadPlugin( 'schema', schema );
			return ifcopenshell.open( bytes, name );

		} catch ( error ) {

			log.error( `live IFC open failed for ${ name }:`, error );
			return null;

		}

	}

	async _attachLive( sourceId, bytes, name, hooks, liveTask ) {

		const file = await ( liveTask ?? this.parseIfc( bytes, name ) );
		if ( ! file ) return null;
		const data = bytes instanceof Uint8Array ? bytes : new Uint8Array( bytes );
		const record = this.models.set( sourceId, { name, file } );
		record.ifc = { name, data };
		record.revision = 0;
		record.savedRevision = 0;
		this._track( sourceId, name );
		this.bonsai.emit( 'liveIfcReady', { sourceId, name, file } );
		return file;

	}

	// Convert, stream parts as they come when the viewer can, and attach the
	// live file. The live parse starts at once so it overlaps conversion.
	// `liveBytes` is null for sources with no IFC behind them (glTF).
	async _convertAndPair( bytes, liveBytes, ifcName, hooks ) {

		const liveTask = liveBytes ? this.parseIfc( liveBytes, ifcName ) : null;
		const { delivery } = this.bonsai.converter.convertOptions( hooks );
		const streaming = delivery === 'stream' && this.canStream();
		const sourceId = streaming ? this._startStream( ifcName ) : null;
		const convertHooks = streaming
			? { ...hooks, onPart: ( partBytes ) => this.viewer.appendPart( sourceId, partBytes ) }
			: hooks;
		let sidecarBytes;
		try {

			sidecarBytes = await this.bonsai.converter._convert( bytes, ifcName, convertHooks );

		} catch ( error ) {

			if ( streaming && sourceId != null ) {

				try {

					this.viewer.endStream( sourceId );

				} catch { /* source may already be gone */ }

			}

			throw error;

		}

		if ( streaming ) {

			await this._finishStream( sourceId, ifcName, sidecarBytes );
			if ( liveBytes ) await this._attachLive( sourceId, liveBytes, ifcName, hooks, liveTask );
			return sourceId;

		}

		return this._pairLive( liveBytes, ifcName, sidecarBytes, hooks, liveTask );

	}

}
