// This file was generated with the assistance of an AI coding tool.

// The file.* operations.

import { Operation } from '../../core/operations.js';
import { BonsaiError } from '../../core/errors.js';

/**
 * @typedef {object} ProjectOpenArgs
 * @property {object[]} entries the files, as [ { path, bytes } ]
 * @property {string} [label] the project name
 */
class ProjectOpen extends Operation {

	static id = 'project.open';
	static label = 'Open Project Files';
	static description = 'Open a project (.ifcfed) from the files of a dropped folder or an archive. Replaces the scene.';

	/** @param {ProjectOpenArgs} args */
	poll( { entries } ) {

		return Boolean( entries?.length ) || 'no files to open';

	}

	/**
	 * @param {ProjectOpenArgs} args
	 * @returns {Promise<{ name: string, warnings: string[] }>} the name of the project, and what could not be read
	 */
	async execute( { label, entries }, { tool, signals } ) {

		signals.emit( 'modelLoadStarted', { source: 'project', name: label || 'project.ifcfed' } );
		const { warnings, name } = await tool.Federation.open( entries, { label } );
		return { name, warnings };

	}

}

class ProjectSave extends Operation {

	static id = 'project.save';
	static label = 'Save Project';
	static description = 'Save the project (every model, its placement, visibility, colours and views) as one zip, to the storage the page set. Returns { filename, warnings }.';

	poll( args, { tool } ) {

		if ( ! tool.Federation.hasStorage() ) return 'this page has no storage; call bonsai.tool.Federation.save()';
		return tool.Models.list().length > 0 || 'there is nothing to save';

	}

	/** @returns {Promise<{ filename: string, warnings: string[] }>} the file written */
	async execute( args, { tool } ) {

		const written = await tool.Federation.write();
		if ( ! written ) throw new BonsaiError( 'ABORTED', 'the save was cancelled' );
		return written;

	}

}

/**
 * @typedef {object} ProjectClearArgs
 * @property {boolean} [keepHistory=false] keep the undo history
 */
class ProjectClear extends Operation {

	static id = 'project.clear';
	static label = 'New Project';
	static description = 'Remove every model and start an empty, untitled project. Forgets the undo history, unless keepHistory: a view that reloads its own model (the library preview) keeps it.';

	/** @param {ProjectClearArgs} args */
	execute( { keepHistory }, { tool, state, context, ops } ) {

		tool.Federation.clear();
		state.reset();
		tool.Federation.markSaved();
		context.set( { active: null, selection: [] } );
		if ( ! keepHistory ) ops.clearUndo();

	}

}

class ProjectDescribe extends Operation {

	static id = 'project.describe';
	static label = 'Describe Project';
	static description = 'What is loaded, in counts and names: each model with its schema, project name and product classes, the size of the selection, and the active element. Call it first.';
	static kind = 'query';

	/** @returns {{ project: string, dirty: boolean, models: ModelSummary[], views: Array<{ id: string, name: string }>, selected: number, active: { guid: string, type: string | null, name: string | null } | null }} the project in names and counts */
	execute( args, { tool, state, context } ) {

		const { project, views } = state.get();
		const { active, selection } = context.get();
		return {
			project: project.name,
			dirty: tool.Federation.dirty(),
			models: tool.Models.list().map( ( record ) => tool.Ifc.summary( record ) ),
			views: views.map( ( view ) => ( { id: view.id, name: view.name } ) ),
			selected: selection.length,
			active: active?.guid ? { guid: active.guid, type: active.type ?? null, name: active.name ?? null } : null,
		};

	}

}

export default [ ProjectOpen, ProjectSave, ProjectClear, ProjectDescribe ];
