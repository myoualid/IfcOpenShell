// This file was generated with the assistance of an AI coding tool.
//
// The IFC Library Editor of one Bonsai session. The plugin makes one per
// session: bonsai.tool.Library.library(). It holds
// a LibraryDocument (src/library) for the library being edited and, while one
// type is edited on its own, its sandbox document. The viewer shows whichever
// is active. A document is loaded into the viewer once; after a command that
// changes geometry (debounced), only the products that the edits changed are
// drawn again (core/changes.js), and the rest of the scene stays as it is.
//
// The document is a working copy, not the viewer's live file: project.clear
// disposes live files on every reload, and the library keeps its own undo.
//
// What panels show is bonsai.plugins.context( 'library' ):
//   { document, sandbox, selection: { kind, id }, report, busy, autoPreview, revision }
// `revision` counts changes of the documents (commands, undo, save), which
// change in place. The timers and subscriptions stay on this object.
//
// Undo: each document keeps the text before each edit. An edit made by a
// library.* command adds { undo, redo } of that document to the command's
// step, so Ctrl+Z in Bonsai undoes library edits with everything else.

import { COMMANDS, LibraryDocument, changedProducts, openIfc } from './core/index.js';
import { download } from '@aeco-dev/bonsaiweb';

// The library of a session, which tool.Library keeps.
export function libraryOf( bonsai ) {

	return bonsai.tool.Library.library();

}

// Above this a whole load is the better deal: the changed products are
// meshed on the main thread.
const REDRAW_LIMIT = 200;

export class Library {

	constructor( bonsai ) {

		this.bonsai = bonsai;
		this._timer = 0;
		this._previewing = null;
		this._previewAgain = false;
		this._previewFull = false;
		// What the viewer draws: { doc, text, modelId }, or null.
		this._shown = null;
		this._offs = [];
		// undo and redo of the documents, one at a time: each reopens a file.
		this._queue = Promise.resolve();
		this.set( { document: null, sandbox: null, selection: null, report: null, busy: false, autoPreview: true, revision: 0 } );

	}

	// Changes what the panels show.
	set( patch ) {

		this.bonsai.plugins.setContext( 'library', patch );

	}

	_touch() {

		this.set( { revision: ( this.state.revision ?? 0 ) + 1 } );

	}

	_watch( doc ) {

		return doc.onChange( ( event ) => {

			if ( event.geometry && this.state.autoPreview ) this.schedulePreview();
			this._touch();

		} );

	}

	get state() {

		return this.bonsai.plugins.context( 'library' );

	}

	get document() {

		return this.state.document;

	}

	get sandbox() {

		return this.state.sandbox;

	}

	/** The document commands go to: the sandbox while a type is edited, else the library. */
	active() {

		return this.state.sandbox ?? this.state.document;

	}

	_adopt( doc ) {

		for ( const off of this._offs ) off();
		this._offs = [ this._watch( doc ) ];
		this.set( { document: doc, sandbox: null, selection: null, report: null } );
		return doc;

	}

	/** Start from a model in the viewer: the one with this model id, else the active object's, else the only one. */
	async fromModel( modelId ) {

		const { Ifc, Models } = this.bonsai.tool;
		const key = modelId ?? Ifc.activePick()?.modelId ?? Ifc.only();
		const file = Ifc.get( key );
		if ( ! file ) throw new Error( 'No IFC model is open, or several are: load one, start a new library, or give the model id' );
		const name = ( Models.get( key )?.name ?? 'library' ).replace( /\.ifcview$/i, '.ifc' );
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
		this.set( { busy: true } );
		try {

			const result = await doc.run( command, args );
			if ( COMMANDS[ command ]?.mutates ) this._reversible( doc );
			return result;

		} finally {

			this.set( { busy: false } );

		}

	}

	// The last edit of `doc` joins the undo step of the command running.
	// Undo does nothing once `doc` is closed (a sandbox finished or cancelled).
	_reversible( doc ) {

		const open = () => doc === this.state.document || doc === this.state.sandbox;
		const step = ( direction ) => () => {

			this._queue = this._queue.then( () => ( open() ? doc[ direction ]() : false ) ).catch( ( error ) => console.error( `library ${ direction }:`, error ) );
			return this._queue;

		};

		this.bonsai.ops.addUndo( { undo: step( 'undo' ), redo: step( 'redo' ) } );

	}

	/** Waits for the undo and redo that are running. */
	settled() {

		return this._queue;

	}

	select( kind, id ) {

		this.set( { selection: kind ? { kind, id } : null } );

	}

	setReport( report ) {

		this.set( { report } );

	}

	// --- Sandbox -------------------------------------------------------------------

	async editType( typeId ) {

		if ( ! this.state.document ) throw new Error( 'No library is open' );
		if ( this.state.sandbox ) throw new Error( `Finish editing ${ this.state.sandbox.name } first` );
		const sandbox = await this.state.document.editType( typeId );
		this._offs.push( this._watch( sandbox ) );
		this.set( { sandbox, selection: { kind: 'type', id: sandbox.typeId } } );
		await this.preview();
		return sandbox;

	}

	async finish( { mode = 'replace', name = null } = {} ) {

		const sandbox = this.state.sandbox;
		if ( ! sandbox ) return null;
		const result = await sandbox.commit( { mode, name } );
		this._reversible( this.state.document );
		this.set( { sandbox: null, selection: { kind: 'type', id: result.type } } );
		await this.preview();
		return result;

	}

	async cancel() {

		if ( ! this.state.sandbox ) return false;
		this.set( { sandbox: null, selection: null } );
		await this.preview();
		return true;

	}

	// --- Viewer --------------------------------------------------------------------

	schedulePreview( delay = 250 ) {

		clearTimeout( this._timer );
		this._timer = setTimeout( () => void this.preview(), delay );

	}

	/**
	 * Show the active document in the viewer. A document that is shown already
	 * has only its changed products drawn again; `full` loads it all again.
	 */
	async preview( { full = false } = {} ) {

		const doc = this.active();
		if ( ! doc ) return;
		// One at a time; a request during a preview runs after it.
		if ( this._previewing ) {

			this._previewAgain = true;
			this._previewFull ||= full;
			return this._previewing;

		}

		this._previewing = this._show( doc, full );
		try {

			await this._previewing;

		} catch ( error ) {

			console.error( 'library preview:', error );

		} finally {

			this._previewing = null;

		}

		if ( this._previewAgain ) {

			const again = this._previewFull;
			this._previewAgain = this._previewFull = false;
			await this.preview( { full: again } );

		}

	}

	async _show( doc, full ) {

		const text = doc.toString();
		const name = doc.name.endsWith( '.ifc' ) ? doc.name : `${ doc.name }.ifc`;
		const file = new File( [ text ], name, { type: 'application/x-step' } );
		const shown = this._shown;
		const record = shown?.doc === doc && ! full ? this.bonsai.tool.Models.get( shown.modelId ) : null;
		if ( record?.file && this.bonsai.tool.Models.byName( name ) === record ) {

			// Read from the document now, before an edit can follow.
			const change = changedProducts( doc.file, shown.text, text );
			try {

				if ( await this._redraw( shown, file, text, change ) ) return;

			} catch ( error ) {

				console.warn( 'library preview: could not draw the changes alone, loading the document again:', error );

			}

		}

		await this._load( doc, file, text );

	}

	// Draws again the products that changed since `shown.text`. False when a
	// whole load is needed.
	async _redraw( shown, file, text, change ) {

		if ( text === shown.text ) return true;
		if ( ! change || change.products.length > REDRAW_LIMIT ) return false;
		// The model stays drawn: this renews its live file only.
		await this.bonsai.tool.Federation.attachLive( shown.modelId, new TextEncoder().encode( text ), file.name );
		await this.bonsai.tool.Viewer.redraw( shown.modelId, change.products, change.removed );
		shown.text = text;
		return true;

	}

	// Clears the scene and loads the document.
	async _load( doc, file, text ) {

		this._shown = null;
		const { Models, Viewer } = this.bonsai.tool;
		await Viewer.ready();
		// A view of the library: the session's undo history stays.
		await this.bonsai.ops.run( 'project.clear', { keepHistory: true } );
		const { modelIds: [ modelId ] } = await this.bonsai.ops.run( 'model.load', { source: file } );
		await Viewer.drawn( modelId, 30000 );
		if ( Models.get( modelId )?.drawn ) this._shown = { doc, text, modelId };

	}

	/** The active document as a downloadable .ifc. */
	async save( name = null ) {

		const doc = this.state.document;
		if ( ! doc ) throw new Error( 'No library is open' );
		const filename = name ?? ( doc.name.endsWith( '.ifc' ) ? doc.name : `${ doc.name }.ifc` );
		download( new File( [ doc.toString() ], filename, { type: 'application/x-step' } ), filename );
		doc.dirty = false;
		this._touch();
		return filename;

	}

	/** The library entity behind a viewer pick: its type when it has one. */
	entityForPick( pick = this.bonsai.context.get().active ) {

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

	// The session ends: stop the preview timer and the document subscriptions.
	dispose() {

		clearTimeout( this._timer );
		for ( const off of this._offs ) off();
		this._offs = [];

	}

	reset() {

		for ( const off of this._offs ) off();
		this._offs = [];
		this._shown = null;
		this.set( { document: null, sandbox: null, selection: null, report: null } );

	}

}
