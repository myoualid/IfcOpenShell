// This file was generated with the assistance of an AI coding tool.

// The file.* operations.

import { Operation } from '../../core/operations.js';
import { BonsaiError } from '../../core/errors.js';

/**
 * @typedef {object} FileOpenArgs
 * @property {object[]} entries the files, as [ { path, bytes } ]
 * @property {string} [label] the project name
 */
class FileOpen extends Operation {

	static id = 'file.open';
	static label = 'Open Project Files';
	static description = 'Open a project (.ifcfed) from the files of a dropped folder or an archive. Replaces the scene.';

	/** @param {FileOpenArgs} args */
	poll( { entries } ) {

		return Boolean( entries?.length ) || 'no files to open';

	}

	/** @param {FileOpenArgs} args */
	async execute( { label, entries }, { tool, events } ) {

		events.emit( 'modelLoadStarted', { source: 'project', name: label || 'project.ifcfed' } );
		const { warnings, name } = await tool.Files.open( entries, { label } );
		return { name, warnings };

	}

}

class FileSave extends Operation {

	static id = 'file.save';
	static label = 'Save Project';
	static description = 'Save the project (every model, its placement, visibility, colours and views) as one zip, to the storage the page set. Returns { filename, warnings }.';

	poll( args, { tool } ) {

		if ( ! tool.Files.hasStorage() ) return 'this page has no storage; call bonsai.tool.Files.save()';
		return tool.Models.list().length > 0 || 'there is nothing to save';

	}

	async execute( args, { tool } ) {

		const written = await tool.Files.write();
		if ( ! written ) throw new BonsaiError( 'ABORTED', 'the save was cancelled' );
		return written;

	}

}

/**
 * @typedef {object} FileClearArgs
 * @property {boolean} [keepHistory=false] keep the undo history
 */
class FileClear extends Operation {

	static id = 'file.clear';
	static label = 'New Project';
	static description = 'Remove every model and start an empty, untitled project. Forgets the undo history, unless keepHistory: a view that reloads its own model (the library preview) keeps it.';

	/** @param {FileClearArgs} args */
	execute( { keepHistory }, { tool, state, history } ) {

		tool.Files.clear();
		state.replaceDoc( tool.Doc.blank(), { revision: 0 } );
		tool.Files.markSaved();
		state.setSession( { active: null, selection: [] } );
		if ( ! keepHistory ) history.clear();

	}

}

class FileDescribe extends Operation {

	static id = 'file.describe';
	static label = 'Describe Project';
	static description = 'What is loaded, in counts and names: each model with its schema, project name and product classes, the size of the selection, and the active element. Call it first.';
	static kind = 'query';

	execute( args, { tool, state } ) {

		const { session, doc } = state.get();
		const active = session.active;
		return {
			project: doc.project.name,
			dirty: tool.Files.dirty(),
			models: tool.Models.list().map( ( record ) => tool.Ifc.summary( record ) ),
			views: doc.views.map( ( view ) => ( { id: view.id, name: view.name } ) ),
			selected: session.selection.length,
			active: active?.guid ? { guid: active.guid, type: active.type ?? null, name: active.name ?? null } : null,
		};

	}

}

export default [ FileOpen, FileSave, FileClear, FileDescribe ];
