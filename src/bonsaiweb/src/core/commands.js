// This file was generated with the assistance of an AI coding tool.

// Commands: the only way to change the session, and the catalog that a
// panel, the terminal, a script and an agent read.
//
//   class ViewerSetColor extends Command {
//
//       static id = 'viewer.setColor';             // domain.verb, camelCase
//       static label = 'Set Color';                // unique
//       static description = 'Paint objects with one colour.';
//       static kind = 'action';                    // 'action' changes, 'query' only reads
//       static undoable = true;                    // the document change can be undone
//       static params = [
//           { name: 'ids', type: 'ids', description: 'objectIds or GlobalIds' },
//           { name: 'color', type: 'color', description: '#rrggbb' },
//       ];
//
//       poll() { return this.bonsai.viewer.api ? true : 'the viewer is not ready'; }
//       execute() { … this.ids, this.color, this.bonsai … }
//
//   }
//
//   await bonsai.run( 'viewer.setColor', { ids: [ 1, 2 ], color: '#ff0000' } );
//
// Arguments are named. The constructor sets this[ name ] from them, with
// `default` when one is missing. A run returns { status, result?, message? }:
// FINISHED, CANCELLED (poll() said no, or an argument is wrong) or ERROR
// (execute() threw). execute() returns nothing, a value (the result), or
// { status, message } to cancel with a reason.
//
// Undo: a command with `undoable = true` that changed bonsai.state.doc is
// recorded with the document before and after. Undo puts the earlier
// document back; the viewer follows the document. No undo() method.
//
// IFC edits: each run records the changes to the live IFC files of
// bonsai.models in an ifcopenshell transaction. A command that changed a file
// is one undo step, whatever its `undoable`; undo and redo revert or make
// again those changes with the document. A command that fails puts the files
// back as they were.

import { keepModels } from './document.js';

// Starts a transaction on each live file that has none. Returns the files
// this run owns: a command run by another command joins the outer one's.
function beginIfc( models ) {

	const owned = [];
	for ( const record of models?.records ?? [] ) {

		const file = record.file;
		if ( typeof file?.beginTransaction !== 'function' || file.transaction ) continue;
		file.beginTransaction();
		if ( file.transaction ) owned.push( { record, file } );

	}

	return owned;

}

// Ends the transactions of a run. Keeps those that changed a file (they are
// returned, for the undo step), or reverts them all when the run failed.
function endIfc( owned, keep ) {

	const changed = [];
	for ( const entry of owned ) {

		const { file } = entry;
		if ( file.transaction == null ) continue;
		if ( ! keep ) {

			try {

				file.discardTransaction();

			} catch ( error ) {

				console.error( 'commands: could not revert the IFC changes of a failed command:', error );

			}

			continue;

		}

		if ( file.transaction.operations.length ) {

			file.endTransaction();
			changed.push( entry );

		} else {

			file.transaction = null;

		}

	}

	return changed;

}

const ID = /^[a-z][a-zA-Z0-9]*\.[a-z][a-zA-Z0-9]*$/;

export class Command {

	static id = '';
	static label = '';
	static description = '';
	static kind = 'action';
	static undoable = false;
	// [ { name, type, description, options?, properties?, optional?, default? } ]
	// type: string | number | boolean | enum | ids | color | object | file.
	static params = [];

	constructor( bonsai, args = {} ) {

		this.bonsai = bonsai;
		for ( const param of this.constructor.params ) {

			const value = args[ param.name ] === undefined ? param.default : args[ param.name ];
			if ( value !== undefined ) this[ param.name ] = value;

		}

	}

	// true to run. A string cancels and says why.
	poll() {

		return true;

	}

	execute() {}

}

const isRequired = ( param ) => ! param.optional && param.default === undefined;

function toResult( value ) {

	if ( value === undefined ) return { status: 'FINISHED' };
	if ( value !== null && typeof value === 'object' && typeof value.status === 'string' && Object.keys( value ).every( ( key ) => [ 'status', 'message', 'result' ].includes( key ) ) ) return value;
	return { status: 'FINISHED', result: value };

}

export const cancelled = ( message ) => ( message ? { status: 'CANCELLED', message } : { status: 'CANCELLED' } );

// JSON Schema for one parameter.
function schemaOf( param ) {

	const schema = {};
	switch ( param.type ) {

		case 'number': schema.type = 'number'; break;
		case 'boolean': schema.type = 'boolean'; break;
		case 'enum': schema.type = 'string'; schema.enum = [ ...( param.options ?? [] ) ]; break;
		case 'ids': schema.type = 'array'; schema.items = { type: [ 'number', 'string' ] }; break;
		case 'object':
			schema.type = 'object';
			if ( param.properties ) schema.properties = param.properties;
			break;
		default: schema.type = 'string';

	}

	if ( param.description ) schema.description = param.description;
	if ( param.default !== undefined ) schema.default = param.default;
	return schema;

}

export class Commands {

	constructor( bonsai, { limit = 50 } = {} ) {

		this.bonsai = bonsai;
		this.limit = limit;
		this.registry = new Map();
		this.moduleOf = new Map();
		this.undos = [];
		this.redos = [];

	}

	register( CommandClass, moduleId = null ) {

		const id = CommandClass.id;
		if ( ! ID.test( id ?? '' ) ) throw new Error( `commands: "${ id }" is not domain.verb in camelCase` );
		if ( this.registry.has( id ) && this.registry.get( id ) !== CommandClass ) {

			throw new Error( `commands: "${ id }" is registered twice` );

		}

		this.registry.set( id, CommandClass );
		if ( moduleId ) this.moduleOf.set( id, moduleId );
		return this;

	}

	has( id ) {

		return this.registry.has( this._resolve( id ) );

	}

	get( id ) {

		return this.registry.get( this._resolve( id ) ) ?? null;

	}

	// `viewer_setColor`, the tool name, is the same command.
	_resolve( id ) {

		if ( this.registry.has( id ) ) return id;
		const dotted = String( id ).replace( '_', '.' );
		return this.registry.has( dotted ) ? dotted : id;

	}

	// Runs a command and returns its result, or a promise of it when execute()
	// is async. An unknown id throws: that is a bug in the caller.
	run( id, args = {} ) {

		const name = this._resolve( id );
		const CommandClass = this.registry.get( name );
		if ( ! CommandClass ) throw new Error( `commands: unknown command "${ id }"` );
		if ( args === null || typeof args !== 'object' || Array.isArray( args ) ) {

			return cancelled( `${ name } takes named arguments: { ${ CommandClass.params.map( ( p ) => p.name ).join( ', ' ) } }` );

		}

		const unknown = Object.keys( args ).filter( ( key ) => args[ key ] !== undefined && ! CommandClass.params.some( ( param ) => param.name === key ) );
		if ( unknown.length ) return cancelled( `unknown argument: ${ unknown.join( ', ' ) }` );
		const missing = CommandClass.params.filter( ( param ) => isRequired( param ) && args[ param.name ] === undefined );
		if ( missing.length ) return cancelled( `missing argument: ${ missing.map( ( param ) => param.name ).join( ', ' ) }` );

		const command = new CommandClass( this.bonsai, args );
		const ready = command.poll();
		if ( ready !== true ) return cancelled( typeof ready === 'string' ? ready : undefined );

		const before = this.bonsai.state.get().doc;
		const owned = beginIfc( this.bonsai.models );
		const finish = ( value ) => {

			const result = toResult( value );
			const after = this.bonsai.state.get().doc;
			const files = endIfc( owned, result.status === 'FINISHED' );
			const docChanged = CommandClass.undoable && after !== before;
			if ( result.status === 'FINISHED' && ( docChanged || files.length ) ) {

				this._record( name, docChanged ? before : null, docChanged ? after : null, files );

			}

			return result;

		};

		const fail = ( error ) => {

			endIfc( owned, false );
			console.error( `commands: ${ name }:`, error );
			return { status: 'ERROR', message: error?.message ?? String( error ) };

		};

		try {

			const value = command.execute();
			return typeof value?.then === 'function' ? value.then( finish, fail ) : finish( value );

		} catch ( error ) {

			return fail( error );

		}

	}

	// Would the command run now, with these arguments?
	poll( id, args = {} ) {

		const CommandClass = this.get( id );
		if ( ! CommandClass ) return false;
		return new CommandClass( this.bonsai, args ).poll() === true;

	}

	// One entry per command, sorted by id.
	describe() {

		const catalog = [];
		for ( const [ id, CommandClass ] of this.registry ) {

			catalog.push( {
				id,
				module: this.moduleOf.get( id ) ?? null,
				label: CommandClass.label || id.split( '.' )[ 1 ],
				description: CommandClass.description ?? '',
				kind: CommandClass.kind ?? 'action',
				undoable: Boolean( CommandClass.undoable ),
				params: CommandClass.params ?? [],
			} );

		}

		return catalog.sort( ( a, b ) => a.id.localeCompare( b.id ) );

	}

	// MCP-style tools: `domain_verb`, a description and a JSON Schema.
	// Commands that need a File or a Blob are left out.
	tools() {

		return this.describe()
			.filter( ( entry ) => ! entry.params.some( ( param ) => param.type === 'file' ) )
			.map( ( entry ) => ( {
				name: entry.id.replace( '.', '_' ),
				command: entry.id,
				description: entry.description || entry.label,
				inputSchema: {
					type: 'object',
					properties: Object.fromEntries( entry.params.map( ( param ) => [ param.name, schemaOf( param ) ] ) ),
					required: entry.params.filter( isRequired ).map( ( param ) => param.name ),
				},
			} ) );

	}

	// HISTORY

	// `before` and `after` are null when only IFC files changed. `files` are
	// the { record, file } whose transaction this step ended.
	_record( id, before, after, files = [] ) {

		this.undos.push( { id, before, after, files } );
		if ( this.undos.length > this.limit ) this.undos.shift();
		this.redos.length = 0;
		this._changed();

	}

	// True while a command records IFC changes: undo waits for it to end.
	_busy() {

		return ( this.bonsai.models?.records ?? [] ).some( ( record ) => record.file?.transaction );

	}

	// Reverts or makes again the IFC changes of a step, on files still open.
	_applyIfc( step, direction ) {

		const models = [];
		const files = direction === 'undo' ? [ ...step.files ].reverse() : step.files;
		for ( const { record, file } of files ) {

			if ( record.file !== file ) continue;
			file[ direction ]();
			this.bonsai.models.touch( record );
			models.push( record.modelId ?? record.sourceId );

		}

		return models;

	}

	get canUndo() {

		return this.undos.length > 0;

	}

	get canRedo() {

		return this.redos.length > 0;

	}

	undo() {

		if ( this._busy() ) return null;
		const step = this.undos.pop();
		if ( ! step ) return null;
		const models = this._applyIfc( step, 'undo' );
		if ( step.before ) this.bonsai.state.replaceDoc( keepModels( step.before, this.bonsai.state.get().doc ) );
		this.redos.push( step );
		this._changed();
		this.bonsai.emit( 'historyApplied', { id: step.id, direction: 'undo', models } );
		return step.id;

	}

	redo() {

		if ( this._busy() ) return null;
		const step = this.redos.pop();
		if ( ! step ) return null;
		const models = this._applyIfc( step, 'redo' );
		if ( step.after ) this.bonsai.state.replaceDoc( keepModels( step.after, this.bonsai.state.get().doc ) );
		this.undos.push( step );
		this._changed();
		this.bonsai.emit( 'historyApplied', { id: step.id, direction: 'redo', models } );
		return step.id;

	}

	clearHistory() {

		this.undos.length = 0;
		this.redos.length = 0;
		for ( const record of this.bonsai.models?.records ?? [] ) {

			if ( Array.isArray( record.file?.history ) ) {

				record.file.history = [];
				record.file.future = [];

			}

		}

		this._changed();

	}

	_changed() {

		this.bonsai.emit( 'historyChanged', { undo: this.undos.length, redo: this.redos.length } );

	}

}
