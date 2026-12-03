// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later
//
// A library document: one live IFC file, its command history and, while a
// type is being edited on its own, a sandbox document under it.
//
//   const doc = await LibraryDocument.open( text, 'walls.ifc' );
//   await doc.run( 'layer.edit', { layer: 42, thickness: 0.25 } );
//   await doc.undo();
//   const sandbox = await doc.editType( 120 );      // "Edit family"
//   await sandbox.run( 'item.add', { type: sandbox.typeId, kind: 'box', size: [ 1, 1, 1 ] } );
//   await sandbox.commit();                          // "Load into project"
//
// The file has no transactions, so undo keeps STEP snapshots and reopens the
// one before a command. Entity ids survive that, so ids held by a UI stay valid.

import { COMMANDS, run } from './commands.js';
import { commitSandbox, openSandbox, refreshPreview } from './assets.js';
import { createLibraryFile, openIfc } from './runtime.js';

export class LibraryDocument {

	constructor( file, { name = 'library.ifc', historyLimit = 50 } = {} ) {

		this.file = file;
		this.name = name;
		this.historyLimit = historyLimit;
		this.undos = [];
		this.redos = [];
		this.listeners = new Set();
		this.parent = null;
		this.typeId = null;
		this.guid = null;
		this.dirty = false;

	}

	static async open( data, name = 'library.ifc', options = {} ) {

		return new LibraryDocument( await openIfc( data, name ), { name, ...options } );

	}

	static async create( options = {} ) {

		return new LibraryDocument( await createLibraryFile( options ), { name: `${ options.name ?? 'library' }.ifc` } );

	}

	get isSandbox() {

		return Boolean( this.parent );

	}

	/** Listen to changes: fn({ command, args, result, geometry, kind }). Returns an unsubscribe. */
	onChange( fn ) {

		this.listeners.add( fn );
		return () => this.listeners.delete( fn );

	}

	_emit( event ) {

		for ( const fn of this.listeners ) fn( { document: this, ...event } );

	}

	commands() {

		return Object.entries( COMMANDS ).map( ( [ name, c ] ) => ( { name, label: c.label, args: c.args ?? null, mutates: Boolean( c.mutates ), geometry: Boolean( c.geometry ) } ) );

	}

	async run( name, args = {} ) {

		const command = COMMANDS[ name ];
		if ( ! command ) throw new Error( `Unknown library command ${ name }` );
		if ( ! command.mutates ) return run( this.file, name, args );
		const before = this.file.toString();
		let result;
		try {

			result = await run( this.file, name, args );

		} catch ( error ) {

			// A failed command may have half-written the file: put it back.
			this.file = await openIfc( before, this.name );
			throw error;

		}

		this.undos.push( { name, before } );
		if ( this.undos.length > this.historyLimit ) this.undos.shift();
		this.redos.length = 0;
		this.dirty = true;
		if ( this.isSandbox && command.geometry ) this._refreshPreview();
		this._emit( { kind: 'command', command: name, args, result, geometry: Boolean( command.geometry ) } );
		return result;

	}

	_refreshPreview() {

		const type = this.file.byId( this.typeId );
		if ( type ) refreshPreview( this.file, type );

	}

	async undo() {

		const step = this.undos.pop();
		if ( ! step ) return false;
		this.redos.push( { name: step.name, after: this.file.toString() } );
		this.file = await openIfc( step.before, this.name );
		this._emit( { kind: 'undo', command: step.name, geometry: true } );
		return true;

	}

	async redo() {

		const step = this.redos.pop();
		if ( ! step ) return false;
		this.undos.push( { name: step.name, before: this.file.toString() } );
		this.file = await openIfc( step.after, this.name );
		this._emit( { kind: 'redo', command: step.name, geometry: true } );
		return true;

	}

	get canUndo() {

		return this.undos.length > 0;

	}

	get canRedo() {

		return this.redos.length > 0;

	}

	toString() {

		return this.file.toString();

	}

	/** Open one type of this document in a sandbox document. */
	async editType( typeId ) {

		const { file, type, guid } = await openSandbox( this.file, typeId );
		const sandbox = new LibraryDocument( file, { name: `${ file.byId( type ).Name ?? 'type' }.ifc`, historyLimit: this.historyLimit } );
		sandbox.parent = this;
		sandbox.typeId = type;
		sandbox.guid = guid;
		this._emit( { kind: 'sandbox.open', type: typeId } );
		return sandbox;

	}

	/** Write the sandbox type back into its parent (mode 'replace' or 'new'). */
	async commit( { mode = 'replace', name = null } = {} ) {

		if ( ! this.parent ) throw new Error( 'Not a sandbox' );
		const parent = this.parent;
		const before = parent.file.toString();
		const result = await commitSandbox( parent.file, this.file, { type: this.typeId, guid: this.guid, mode, name } );
		parent.undos.push( { name: 'sandbox.commit', before } );
		parent.redos.length = 0;
		parent.dirty = true;
		const summary = { type: result.type.id(), replaced: result.replaced, occurrences: result.occurrences };
		parent._emit( { kind: 'command', command: 'sandbox.commit', result: summary, geometry: true } );
		this.dirty = false;
		return summary;

	}

}
