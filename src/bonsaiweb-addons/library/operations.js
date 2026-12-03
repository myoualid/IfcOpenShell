// This file was generated with the assistance of an AI coding tool.
//
// The session operations of the library plugin. The operations made from the
// library commands (library.typeCreate, library.layerEdit, ...) are made in
// index.js. Each operation acts on the library of its session,
// tool.Library.library() (Library.js).
//
// The session operators open, save and preview the library, edit one type
// in a sandbox (EditType, Finish, Cancel), and undo or redo. They work the
// same headless (no panels) and in the Shell's Library work mode.

import { BonsaiError, Operation } from '@aeco-dev/bonsaiweb';

// SESSION

class LibraryFromModel extends Operation {

	static id = 'library.fromModel';
	static label = 'Edit Library of Open Model';
	static description = 'Open the types of the model in the viewer as a library to edit.';

	async execute( args, { tool } ) {

		const doc = await tool.Library.library().fromModel();
		return { name: doc.name };

	}

}

/**
 * @typedef {object} LibraryNewArgs
 * @property {object} [options={}] Named options of this operator.
 */
class LibraryNew extends Operation {

	static id = 'library.new';
	static label = 'New Library';
	static description = 'Start a new, empty library.';

	/** @param {LibraryNewArgs} args */
	async execute( { options }, { tool } ) {

		const doc = await tool.Library.library().create( { name: 'Library', ...options } );
		return { name: doc.name };

	}

}

// Open a library .ifc: a File, IFC text, or (no argument) a file picker.
/**
 * @typedef {object} LibraryOpenArgs
 * @property {File|string} [file] A File or IFC text. The shell action of the same name picks one.
 * @property {string} [name] the library name
 */
class LibraryOpen extends Operation {

	static id = 'library.open';
	static label = 'Open Library File';
	static description = 'Open a library .ifc: a File, IFC text, or the file the shell action picks.';

	/** @param {LibraryOpenArgs} args */
	async execute( { file, name }, { tool } ) {

		if ( ! file ) throw new BonsaiError( 'INVALID_ARGUMENT', 'a file is required' );
		const text = typeof file === 'string' ? file : await file.text();
		const doc = await tool.Library.library().open( text, name ?? file.name ?? 'library.ifc' );
		return { name: doc.name };

	}

}

class LibrarySave extends Operation {

	static id = 'library.save';
	static label = 'Save Library';
	static description = 'Save the library as an .ifc file.';

	poll( args, { tool } ) {

		return Boolean( tool.Library.library().document );

	}

	async execute( args, { tool } ) {

		return { name: await tool.Library.library().save() };

	}

}

class LibraryPreview extends Operation {

	static id = 'library.preview';
	static label = 'Show Library in Viewer';
	static description = 'Load the whole library into the viewer again.';

	poll( args, { tool } ) {

		return Boolean( tool.Library.library().active() );

	}

	async execute( args, { tool } ) {

		await tool.Library.library().preview( { full: true } );
		return null;

	}

}

/**
 * @typedef {object} LibraryAutoPreviewArgs
 * @property {boolean} on true rebuilds after every edit
 */
class LibraryAutoPreview extends Operation {

	static id = 'library.autoPreview';
	static label = 'Rebuild Viewer After Edits';
	static description = 'Rebuild the viewer after each edit, or stop doing so.';

	/** @param {LibraryAutoPreviewArgs} args */
	execute( { on }, { tool } ) {

		const library = tool.Library.library();
		library.set( { autoPreview: on ?? ! library.state.autoPreview } );
		return library.state.autoPreview;

	}

}

/**
 * @typedef {object} LibrarySelectArgs
 * @property {'type'|'profile'|'material'|'set'} kind what kind of entity
 * @property {number} id the STEP id of the entity
 */
class LibrarySelect extends Operation {

	static id = 'library.select';
	static label = 'Select in Library';
	static description = 'Select a type, profile, material or material set of the library in the editor.';

	/** @param {LibrarySelectArgs} args */
	execute( { kind, id }, { tool } ) {

		const library = tool.Library.library();
		library.select( kind, id );
		return library.state.selection;

	}

}

/**
 * @typedef {object} LibraryEditTypeArgs
 * @property {number} [type] the STEP id of the type. Leave out for the type of the active object.
 */
class LibraryEditType extends Operation {

	static id = 'library.editType';
	static label = 'Edit Type on Its Own';
	static description = 'Edit one type of the model on its own, without the rest of the library.';

	poll( args, { tool } ) {

		const library = tool.Library.library();
		return Boolean( library.document ) && ! library.sandbox;

	}

	/** @param {LibraryEditTypeArgs} args */
	async execute( { type }, { tool } ) {

		const library = tool.Library.library();
		const id = type ?? ( library.state.selection?.kind === 'type' ? library.state.selection.id : null );
		if ( ! id ) throw new BonsaiError( 'NOT_ALLOWED', 'Select a type to edit' );
		const sandbox = await library.editType( id );
		return { type: sandbox.typeId };

	}

}

/**
 * @typedef {object} LibraryFinishArgs
 * @property {object} [options={}] Named options of this operator.
 */
class LibraryFinish extends Operation {

	static id = 'library.finish';
	static label = 'Load Type into Library';
	static description = 'Load the type being edited on its own back into the library.';

	poll( args, { tool } ) {

		return Boolean( tool.Library.library().sandbox );

	}

	/** @param {LibraryFinishArgs} args */
	async execute( { options }, { tool } ) {

		return await tool.Library.library().finish( options );

	}

}

class LibraryCancel extends Operation {

	static id = 'library.cancel';
	static label = 'Discard Type Edits';
	static description = 'Throw away the edits of the type being edited on its own.';

	poll( args, { tool } ) {

		return Boolean( tool.Library.library().sandbox );

	}

	async execute( args, { tool } ) {

		return await tool.Library.library().cancel();

	}

}

// Import types from another library .ifc (a File, IFC text, or a picker).
/**
 * @typedef {object} LibraryImportArgs
 * @property {File|string} [file] A File or IFC text. The shell action of the same name picks one.
 * @property {object} [options={}] Named options of this operator.
 */
class LibraryImport extends Operation {

	static id = 'library.import';
	static label = 'Import from Library File';
	static description = 'Import entities from another library .ifc: a File, IFC text, or the file the shell action picks.';

	poll( args, { tool } ) {

		return Boolean( tool.Library.library().active() );

	}

	/** @param {LibraryImportArgs} args */
	async execute( { file, options }, { tool } ) {

		if ( ! file ) throw new BonsaiError( 'INVALID_ARGUMENT', 'a file is required' );
		const text = typeof file === 'string' ? file : await file.text();
		const chosen = options.guids || options.ids ? options : { ...options, all: true };
		return await tool.Library.library().run( 'assets.import', { library: text, ...chosen } );

	}

}

// Compare with another library .ifc; the report panel shows the result.
/**
 * @typedef {object} LibraryCompareArgs
 * @property {File|string} [file] A File or IFC text. The shell action of the same name picks one.
 */
class LibraryCompare extends Operation {

	static id = 'library.compare';
	static label = 'Compare with Library File';
	static description = 'Compare the library with another .ifc and report the differences.';

	poll( args, { tool } ) {

		return Boolean( tool.Library.library().active() );

	}

	/** @param {LibraryCompareArgs} args */
	async execute( { file }, { tool } ) {

		const library = tool.Library.library();
		if ( ! file ) throw new BonsaiError( 'INVALID_ARGUMENT', 'a file is required' );
		const text = typeof file === 'string' ? file : await file.text();
		const diff = await library.run( 'library.diff', { library: text } );
		library.setReport( { kind: 'diff', diff, library: text, name: file.name ?? 'library' } );
		return diff;

	}

}

class LibraryCheck extends Operation {

	static id = 'library.check';
	static label = 'Check Library';
	static description = 'Check the library for problems and report them.';
	static kind = 'query';

	poll( args, { tool } ) {

		return Boolean( tool.Library.library().active() );

	}

	async execute( args, { tool } ) {

		const library = tool.Library.library();
		const report = await library.run( 'validate' );
		library.setReport( { kind: 'validate', report } );
		return report;

	}

}

// A ConstructionProtocol equipment definition (.equipment.json) as a parametric type.
/**
 * @typedef {object} LibraryImportEquipmentArgs
 * @property {File|string} [file] A File or IFC text. The shell action of the same name picks one.
 */
class LibraryImportEquipment extends Operation {

	static id = 'library.importEquipment';
	static label = 'Import Equipment Definition';
	static description = 'Import an equipment definition as library types.';

	poll( args, { tool } ) {

		return Boolean( tool.Library.library().active() );

	}

	/** @param {LibraryImportEquipmentArgs} args */
	async execute( { file }, { tool } ) {

		if ( ! file ) throw new BonsaiError( 'INVALID_ARGUMENT', 'a file is required' );
		const equipment = typeof file === 'object' && ! ( file instanceof Blob ) ? file : JSON.parse( typeof file === 'string' ? file : await file.text() );
		return await tool.Library.library().run( 'equipment.import', { equipment, catalogue: true } );

	}

}

export default [
	LibraryFromModel, LibraryNew, LibraryOpen, LibrarySave, LibraryPreview, LibraryAutoPreview,
	LibrarySelect, LibraryEditType, LibraryFinish, LibraryCancel,
	LibraryImport, LibraryCompare, LibraryCheck, LibraryImportEquipment,
];

