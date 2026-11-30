// This file was generated with the assistance of an AI coding tool.
//
// The IFC Library Editor of one Bonsai session: libraryOf( bonsai ). It holds
// a LibraryDocument (src/library) for the library being edited and, while one
// type is edited on its own, its sandbox document. The viewer shows whichever
// is active: after a command that changes geometry the active document is
// reloaded into the viewer (debounced), as the ConstructionProtocol library
// viewer does.
//
// The document is a working copy, not the viewer's live file: project.clear
// disposes live files on every reload, and the library keeps its own undo.
//
//   bonsai.plugins.runtime( 'library' ) = { document, sandbox, selection: { kind, id }, report, busy, autoPreview }

import { LibraryDocument, openIfc } from './core/index.js';
import { download } from '../../src/persistence/storage.js';

const libraries = new WeakMap();

// The library session of a Bonsai session, made the first time it is asked for.
export function libraryOf( bonsai ) {

	if ( ! libraries.has( bonsai ) ) libraries.set( bonsai, new Library( bonsai ) );
	return libraries.get( bonsai );

}

export class Library {

	constructor( bonsai ) {

		this.bonsai = bonsai;
		// The plugin runtime object, so panels read the same this._state.
		this._state = Object.assign( bonsai.plugins.runtime( 'library' ), {
			document: null,
			sandbox: null,
			selection: null,
			report: null,
			busy: false,
			autoPreview: true,
			previewTimer: 0,
			previewing: null,
			unsubscribe: [],
		} );

	}

	_changed( detail ) {

		this.bonsai.emit( 'libraryChanged', detail );

	}

	_watch( doc ) {

		return doc.onChange( ( event ) => {

			if ( event.geometry && this._state.autoPreview ) this.schedulePreview();
			this._changed( { kind: event.kind, command: event.command, result: event.result } );

		} );

	}

	get state() {

		return this._state;

	}

	get document() {

		return this._state.document;

	}

	get sandbox() {

		return this._state.sandbox;

	}

	/** The document commands go to: the sandbox while a type is edited, else the library. */
	active() {

		return this._state.sandbox ?? this._state.document;

	}

	_adopt( doc ) {

		for ( const off of this._state.unsubscribe ) off();
		this._state.unsubscribe = [ this._watch( doc ) ];
		this._state.document = doc;
		this._state.sandbox = null;
		this._state.selection = null;
		this._state.report = null;
		this._changed( { kind: 'open', name: doc.name } );
		return doc;

	}

	/** Start from the model in the viewer (or the one named by id or name). */
	async fromModel( key ) {

		const file = this.bonsai.ifc.get( key );
		if ( ! file ) throw new Error( 'No IFC model is open: load one, or start a new library' );
		const entry = this.bonsai.models.bySource( this.bonsai.state.get().session.active?.sourceId ) ?? this.bonsai.models.find( key );
		const name = ( entry?.name ?? 'library' ).replace( /\.ifcview$/i, '.ifc' );
		return this._adopt( new LibraryDocument( await openIfc( file.toString(), name ), { name } ) );

	}

	async create( options = {} ) {

		const doc = this._adopt( await LibraryDocument.create( options ) );
		await this.preview();
		return doc;

	}

	async open( data, name = 'library.ifc' ) {

		const doc = this._adopt( await LibraryDocument.open( data, name ) );
		await this.preview();
		return doc;

	}

	async run( command, args = {} ) {

		const doc = this.active();
		if ( ! doc ) throw new Error( 'No library is open' );
		this._state.busy = true;
		try {

			return await doc.run( command, args );

		} finally {

			this._state.busy = false;

		}

	}

	select( kind, id ) {

		this._state.selection = kind ? { kind, id } : null;
		this._changed( { kind: 'select', selection: this._state.selection } );

	}

	setReport( report ) {

		this._state.report = report;
		this._changed( { kind: 'report', report } );

	}

	async undo() {

		const doc = this.active();
		if ( ! doc || ! ( await doc.undo() ) ) return false;
		return true;

	}

	async redo() {

		const doc = this.active();
		if ( ! doc || ! ( await doc.redo() ) ) return false;
		return true;

	}

	// --- Sandbox -------------------------------------------------------------------

	async editType( typeId ) {

		if ( ! this._state.document ) throw new Error( 'No library is open' );
		if ( this._state.sandbox ) throw new Error( `Finish editing ${ this._state.sandbox.name } first` );
		const sandbox = await this._state.document.editType( typeId );
		this._state.sandbox = sandbox;
		this._state.unsubscribe.push( this._watch( sandbox ) );
		this._state.selection = { kind: 'type', id: sandbox.typeId };
		this._changed( { kind: 'sandbox', open: true, type: typeId } );
		await this.preview();
		return sandbox;

	}

	async finish( { mode = 'replace', name = null } = {} ) {

		const sandbox = this._state.sandbox;
		if ( ! sandbox ) return null;
		const result = await sandbox.commit( { mode, name } );
		this._state.sandbox = null;
		this._state.selection = { kind: 'type', id: result.type };
		this._changed( { kind: 'sandbox', open: false, committed: result } );
		await this.preview();
		return result;

	}

	async cancel() {

		if ( ! this._state.sandbox ) return false;
		this._state.sandbox = null;
		this._state.selection = null;
		this._changed( { kind: 'sandbox', open: false, committed: null } );
		await this.preview();
		return true;

	}

	// --- Viewer --------------------------------------------------------------------

	schedulePreview( delay = 250 ) {

		clearTimeout( this._state.previewTimer );
		this._state.previewTimer = setTimeout( () => void this.preview(), delay );

	}

	/** Reload the active document into the viewer. */
	async preview() {

		const doc = this.active();
		if ( ! doc ) return;
		// One reload at a time; a request during a reload runs after it.
		if ( this._state.previewing ) {

			this._state.previewAgain = true;
			return this._state.previewing;

		}

		const text = doc.toString();
		const name = doc.name.endsWith( '.ifc' ) ? doc.name : `${ doc.name }.ifc`;
		this._state.previewing = ( async () => {

			await this.bonsai.viewer.ready();
			const loaded = new Promise( ( resolve ) => {

				const timer = setTimeout( resolve, 30000 );
				this.bonsai.once( 'modelLoaded', () => {

					clearTimeout( timer );
					resolve();

				} );

			} );
			this.bonsai.run( 'project.clear' );
			await this.bonsai.run( 'project.load', { source: new File( [ text ], name, { type: 'application/x-step' } ) } );
			await loaded;

		} )();
		try {

			await this._state.previewing;

		} catch ( error ) {

			console.error( 'library preview:', error );

		} finally {

			this._state.previewing = null;

		}

		if ( this._state.previewAgain ) {

			this._state.previewAgain = false;
			await this.preview();

		}

		this._changed( { kind: 'preview' } );

	}

	/** The active document as a downloadable .ifc. */
	async save( name = null ) {

		const doc = this._state.document;
		if ( ! doc ) throw new Error( 'No library is open' );
		const filename = name ?? ( doc.name.endsWith( '.ifc' ) ? doc.name : `${ doc.name }.ifc` );
		download( new File( [ doc.toString() ], filename, { type: 'application/x-step' } ), filename );
		doc.dirty = false;
		this._changed( { kind: 'saved', name: filename } );
		return filename;

	}

	/** The library entity behind a viewer pick: its type when it has one. */
	entityForPick( pick = this.bonsai.state.get().session.active ) {

		const doc = this.active();
		if ( ! doc || ! pick?.guid ) return null;
		let entity;
		try {

			entity = doc.file.byGuid( pick.guid );

		} catch {

			return null;

		}

		if ( ! entity ) return null;
		if ( entity.isA( 'IfcTypeObject' ) ) return entity;
		for ( const rel of entity.IsTypedBy ?? entity.IsDefinedBy ?? [] ) {

			if ( rel.isA( 'IfcRelDefinesByType' ) ) return rel.RelatingType;

		}

		return entity;

	}

	reset() {

		for ( const off of this._state.unsubscribe ) off();
		Object.assign( this._state, { document: null, sandbox: null, selection: null, report: null, unsubscribe: [] } );
		this._changed( { kind: 'open', name: null } );

	}

}
