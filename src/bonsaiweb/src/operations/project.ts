// This file was generated with the assistance of an AI coding tool.
//
// The operations on the project as a whole.
// One export for each operation, named after its id (project.x is projectX), so a
// bundler keeps only those a page uses.

import type { FileEntry } from '../project/files/ifcfed.js';
import * as projects from '../model/project.js';
import { defineOperation, needsEngine } from './operation.js';

/**
 * Opens a project (.ifcfed) from the files of a dropped folder or an archive. Replaces what is there.
 *
 * @category project
 */
export const projectOpen = /* @__PURE__ */ defineOperation( {
	id: 'project.open',
	label: 'Open Project',
	available: needsEngine,
	run: ( target, { entries, label }: { entries: FileEntry[], label?: string } ) => projects.openProject( target, entries, { label } ),
} );

/**
 * Removes every model and starts an empty, untitled project. Forgets the undo history.
 *
 * @category project
 */
export const projectClear = /* @__PURE__ */ defineOperation( {
	id: 'project.clear',
	label: 'New Project',
	run: ( target ) => projects.clearProject( target ),
} );
