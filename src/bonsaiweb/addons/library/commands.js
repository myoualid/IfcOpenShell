// This file was generated with the assistance of an AI coding tool.
//
// library.* commands. Every library command (core/commands.js) becomes one
// command, named after it: `type.create` → library.typeCreate,
// `layer.edit` → library.layerEdit. Each takes one argument object and
// resolves to { status, result }:
//
//   await bonsai.bonsai.run( 'library.layerEdit', { args: { layer: 42, thickness: 0.25 } } );
//
// The session operators open, save and preview the library, edit one type
// in a sandbox (EditType, Finish, Cancel), and undo or redo. They work the
// same headless (no panels) and in the Shell's Library work mode.

import { Command } from '../../src/core/commands.js';
import { COMMANDS, operatorId } from './core/commands.js';
import { libraryOf } from './Library.js';

// A library command reaches the library of its session as this.library.
class LibraryCommand extends Command {

	constructor( bonsai, args ) {

		super( bonsai, args );
		this.options ??= {};
		this.args ??= {};

	}

	get library() {

		return libraryOf( this.bonsai );

	}

}

const FINISHED = ( result ) => ( { status: 'FINISHED', result } );
const failed = ( error ) => {

	console.error( error );
	return { status: 'CANCELLED', error: error?.message ?? String( error ) };

};

// One operator class per command.
function commandOperator( name, command ) {

	return class extends LibraryCommand {

		static id = `library.${ operatorId( name ).replace( /^./, ( c ) => c.toLowerCase() ) }`;
		static label = command.label;
		static description = `${ command.label }. ${ command.mutates ? 'Changes the library.' : 'Reads the library.' }`;
		static kind = command.mutates ? 'action' : 'query';
		static params = [ { name: 'args', type: 'object', optional: true, description: command.args ? `The arguments, as ${ command.args }.` : 'No arguments.' } ];

		poll() {

			return Boolean( this.library.active() );

		}

		async execute() {

			try {

				return FINISHED( await this.library.run( name, this.args ) );

			} catch ( error ) {

				return failed( error );

			}

		}

	};

}

const generated = Object.entries( COMMANDS ).map( ( [ name, command ] ) => commandOperator( name, command ) );

// SESSION

class LibraryFromModel extends LibraryCommand {

	static id = 'library.fromModel';
	static label = 'Edit Library of Open Model';
	static description = 'Open the types of the model in the viewer as a library to edit.';

	async execute() {

		try {

			const doc = await this.library.fromModel();
			return FINISHED( { name: doc.name } );

		} catch ( error ) {

			return failed( error );

		}

	}

}

class LibraryNew extends LibraryCommand {

	static id = 'library.new';
	static label = 'New Library';
	static description = 'Start a new, empty library.';
	static params = [ { name: 'options', type: 'object', optional: true, description: 'Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.' } ];

	async execute() {

		try {

			const doc = await this.library.create( { name: 'Library', ...this.options } );
			return FINISHED( { name: doc.name } );

		} catch ( error ) {

			return failed( error );

		}

	}

}

// Open a library .ifc: a File, IFC text, or (no argument) a file picker.
class LibraryOpen extends LibraryCommand {

	static id = 'library.open';
	static label = 'Open Library File';
	static description = 'Open a library .ifc: a File, IFC text, or or the file the shell action picks.';
	static params = [ { name: 'file', type: 'file', optional: true, description: 'A File or IFC text. The shell action of the same name picks one.' }, { name: 'name', type: 'string', optional: true, description: 'the library name' } ];

	async execute() {

		try {

			const file = this.file;
			if ( ! file ) return { status: 'CANCELLED', message: 'a file is required' };
			const text = typeof file === 'string' ? file : await file.text();
			const doc = await this.library.open( text, this.name ?? file.name ?? 'library.ifc' );
			return FINISHED( { name: doc.name } );

		} catch ( error ) {

			return failed( error );

		}

	}

}

class LibrarySave extends LibraryCommand {

	static id = 'library.save';
	static label = 'Save Library';
	static description = 'Save the library as an .ifc file.';

	poll() {

		return Boolean( this.library.document );

	}

	async execute() {

		try {

			return FINISHED( { name: await this.library.save() } );

		} catch ( error ) {

			return failed( error );

		}

	}

}

class LibraryPreview extends LibraryCommand {

	static id = 'library.preview';
	static label = 'Show Library in Viewer';
	static description = 'Show the library in the viewer.';

	poll() {

		return Boolean( this.library.active() );

	}

	async execute() {

		await this.library.preview();
		return FINISHED( null );

	}

}

class LibraryAutoPreview extends LibraryCommand {

	static id = 'library.autoPreview';
	static label = 'Rebuild Viewer After Edits';
	static description = 'Rebuild the viewer after each edit, or stop doing so.';
	static params = [ { name: 'on', type: 'boolean', description: 'true rebuilds after every edit' } ];

	execute() {

		this.library.state.autoPreview = this.on ?? ! this.library.state.autoPreview;
		return FINISHED( this.library.state.autoPreview );

	}

}

class LibraryUndo extends LibraryCommand {

	static id = 'library.undo';
	static label = 'Undo Library Edit';
	static description = 'Undo the last edit of the library.';

	poll() {

		return Boolean( this.library.active()?.canUndo );

	}

	async execute() {

		return FINISHED( await this.library.undo() );

	}

}

class LibraryRedo extends LibraryCommand {

	static id = 'library.redo';
	static label = 'Redo Library Edit';
	static description = 'Redo the edit that was undone.';

	poll() {

		return Boolean( this.library.active()?.canRedo );

	}

	async execute() {

		return FINISHED( await this.library.redo() );

	}

}

class LibrarySelect extends LibraryCommand {

	static id = 'library.select';
	static label = 'Select in Library';
	static description = 'Select a type, profile, material or material set of the library in the editor.';
	static params = [ { name: 'kind', type: 'enum', options: [ 'type', 'profile', 'material', 'set' ], description: 'what kind of entity' }, { name: 'id', type: 'number', description: 'the STEP id of the entity' } ];

	execute() {

		this.library.select( this.kind, this.id );
		return FINISHED( this.library.state.selection );

	}

}

class LibraryEditType extends LibraryCommand {

	static id = 'library.editType';
	static label = 'Edit Type on Its Own';
	static description = 'Edit one type of the model on its own, without the rest of the library.';
	static params = [ { name: 'type', type: 'number', optional: true, description: 'the STEP id of the type. Leave out for the type of the active object.' } ];

	poll() {

		return Boolean( this.library.document ) && ! this.library.sandbox;

	}

	async execute() {

		const id = this.type ?? ( this.library.state.selection?.kind === 'type' ? this.library.state.selection.id : null );
		if ( ! id ) return failed( new Error( 'Select a type to edit' ) );
		try {

			const sandbox = await this.library.editType( id );
			return FINISHED( { type: sandbox.typeId } );

		} catch ( error ) {

			return failed( error );

		}

	}

}

class LibraryFinish extends LibraryCommand {

	static id = 'library.finish';
	static label = 'Load Type into Library';
	static description = 'Load the type being edited on its own back into the library.';
	static params = [ { name: 'options', type: 'object', optional: true, description: 'Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.' } ];

	poll() {

		return Boolean( this.library.sandbox );

	}

	async execute() {

		try {

			return FINISHED( await this.library.finish( this.options ) );

		} catch ( error ) {

			return failed( error );

		}

	}

}

class LibraryCancel extends LibraryCommand {

	static id = 'library.cancel';
	static label = 'Discard Type Edits';
	static description = 'Throw away the edits of the type being edited on its own.';

	poll() {

		return Boolean( this.library.sandbox );

	}

	async execute() {

		return FINISHED( await this.library.cancel() );

	}

}

// Import types from another library .ifc (a File, IFC text, or a picker).
class LibraryImport extends LibraryCommand {

	static id = 'library.import';
	static label = 'Import from Library File';
	static description = 'Import entities from another library .ifc: a File, IFC text, or or the file the shell action picks.';
	static params = [ { name: 'file', type: 'file', optional: true, description: 'A File or IFC text. The shell action of the same name picks one.' }, { name: 'options', type: 'object', optional: true, description: 'Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.' } ];

	poll() {

		return Boolean( this.library.active() );

	}

	async execute() {

		try {

			const file = this.file;
			if ( ! file ) return { status: 'CANCELLED', message: 'a file is required' };
			const text = typeof file === 'string' ? file : await file.text();
			const options = this.options.guids || this.options.ids ? this.options : { ...this.options, all: true };
			return FINISHED( await this.library.run( 'assets.import', { library: text, ...options } ) );

		} catch ( error ) {

			return failed( error );

		}

	}

}

// Compare with another library .ifc; the report panel shows the result.
class LibraryCompare extends LibraryCommand {

	static id = 'library.compare';
	static label = 'Compare with Library File';
	static description = 'Compare the library with another .ifc and report the differences.';
	static params = [ { name: 'file', type: 'file', optional: true, description: 'A File or IFC text. The shell action of the same name picks one.' } ];

	poll() {

		return Boolean( this.library.active() );

	}

	async execute() {

		try {

			const file = this.file;
			if ( ! file ) return { status: 'CANCELLED', message: 'a file is required' };
			const text = typeof file === 'string' ? file : await file.text();
			const diff = await this.library.run( 'library.diff', { library: text } );
			this.library.setReport( { kind: 'diff', diff, library: text, name: file.name ?? 'library' } );
			return FINISHED( diff );

		} catch ( error ) {

			return failed( error );

		}

	}

}

class LibraryCheck extends LibraryCommand {

	static id = 'library.check';
	static label = 'Check Library';
	static description = 'Check the library for problems and report them.';
	static kind = 'query';

	poll() {

		return Boolean( this.library.active() );

	}

	async execute() {

		try {

			const report = await this.library.run( 'validate' );
			this.library.setReport( { kind: 'validate', report } );
			return FINISHED( report );

		} catch ( error ) {

			return failed( error );

		}

	}

}

// A ConstructionProtocol equipment definition (.equipment.json) as a parametric type.
class LibraryImportEquipment extends LibraryCommand {

	static id = 'library.importEquipment';
	static label = 'Import Equipment Definition';
	static description = 'Import an equipment definition as library types.';
	static params = [ { name: 'file', type: 'file', optional: true, description: 'A File or IFC text. The shell action of the same name picks one.' } ];

	poll() {

		return Boolean( this.library.active() );

	}

	async execute() {

		try {

			const file = this.file;
			if ( ! file ) return { status: 'CANCELLED', message: 'a file is required' };
			const equipment = typeof file === 'object' && ! ( file instanceof Blob ) ? file : JSON.parse( typeof file === 'string' ? file : await file.text() );
			return FINISHED( await this.library.run( 'equipment.import', { equipment, catalogue: true } ) );

		} catch ( error ) {

			return failed( error );

		}

	}

}

// Switch to the Family Editor (when the page has one): the open model comes
// along, and the picked element's type opens first.
class LibraryOpenEditor extends LibraryCommand {

	static id = 'library.openEditor';
	static label = 'Open in Family Editor';
	static description = 'Switch to the family editor with the active object, when the page has it.';
	// The page listens to studioSwitch when it has a family editor (editor/studio.js).
	poll() {

		return this.bonsai.events.listeners.get( 'studioSwitch' )?.size ? true : 'the page has no family editor';

	}

	execute() {

		this.bonsai.emit( 'studioSwitch', { mode: 'editor', fromModel: true, guid: this.bonsai.state.get().session.active?.guid ?? null } );

	}

}

export default [
	...generated,
	LibraryOpenEditor, LibraryFromModel, LibraryNew, LibraryOpen, LibrarySave, LibraryPreview, LibraryAutoPreview,
	LibraryUndo, LibraryRedo, LibrarySelect, LibraryEditType, LibraryFinish, LibraryCancel,
	LibraryImport, LibraryCompare, LibraryCheck, LibraryImportEquipment,
];

