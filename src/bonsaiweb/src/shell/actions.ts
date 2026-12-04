// This file was generated with the assistance of an AI coding tool.
//
// What the shell does with dialogs, downloads and the storage of the page:
// open, save, new, snapshot, export, undo. A ribbon button names one with
// `action`; a plugin adds its own:
//
//   shell.actions.set( 'review', () => … );
//   await runAction( shell, 'save' );

import type { ExportFormat } from '../model/models.js';
import { modelExport, modelLoad } from '../operations/model.js';
import { projectClear } from '../operations/project.js';
import { runOperation } from '../operations/operation.js';
import { viewSnapshot } from '../operations/view.js';
import { isDirty } from '../project/project.js';
import type { Project, UndoHooks } from '../project/types.js';
import { download, pickFile } from '../storage/storages.js';
import { saveProjectZip, writeProject } from '../storage/save.js';
import type { Storage } from '../storage/storages.js';
import { reportFailure } from './report.js';
import type { Action, Shell } from './types.js';

const PROJECT_FILE = /\.(zip|ifcfed)$/i;

const stamp = (): string => new Date().toISOString().slice( 0, 19 ).replace( /[-:]/g, '' ).replace( 'T', '-' );

function projectOf( shell: Shell ): Project {

	if ( ! shell.project ) throw new Error( 'the shell shows no project' );
	return shell.project;

}

// The next save asks for a place, when the storage remembers one.
const forget = ( storage: Storage | null ): void => ( storage as { forget?: () => void } | null )?.forget?.();

/** Asks before a change that would drop unsaved work. */
export function confirmDiscard( project: Project ): boolean {

	return ! isDirty( project ) || globalThis.confirm?.( 'The project has unsaved changes. Discard them?' ) !== false;

}

// Writes the project to a storage, or downloads it as a zip with none.
async function save( project: Project, storage: Storage | null ): Promise<{ filename: string, warnings: string[] } | null> {

	if ( storage ) return writeProject( project, storage );
	const { file, warnings } = await saveProjectZip( project );
	download( file, file.name );
	return { filename: file.name, warnings };

}

const undoOf = ( project: Project ): UndoHooks | null => ( project.attached.get( 'undo' ) as UndoHooks | undefined ) ?? null;

export function createActions( shell: Shell ): Map<string, Action> {

	return new Map<string, Action>( [
		[ 'open', async () => {

			const project = projectOf( shell );
			const file = shell.storage ? await shell.storage.read() : await pickFile();
			if ( ! file ) return undefined;
			if ( PROJECT_FILE.test( file.name ) && project.current.models.length && ! confirmDiscard( project ) ) return undefined;
			return runOperation( project, modelLoad, { source: file } );

		} ],
		[ 'save', () => save( projectOf( shell ), shell.storage ) ],
		[ 'saveAs', () => {

			forget( shell.storage );
			return save( projectOf( shell ), shell.storage );

		} ],
		[ 'new', () => {

			const project = projectOf( shell );
			if ( ! confirmDiscard( project ) ) return undefined;
			forget( shell.storage );
			return runOperation( project, projectClear );

		} ],
		[ 'snapshot', async () => {

			const image = await runOperation( projectOf( shell ), viewSnapshot );
			const extension = ( image.type.split( '/' )[ 1 ] || 'png' ).replace( 'jpeg', 'jpg' );
			download( image, `snapshot-${ stamp() }.${ extension }` );

		} ],
		// { modelId, format: 'ifc' | 'view' | 'zip' }
		[ 'exportModel', async ( args ) => {

			const { modelId, format } = args as { modelId: string, format: ExportFormat };
			const file = await runOperation( projectOf( shell ), modelExport, { modelId, format } );
			download( file, file.name );
			return file;

		} ],
		// with nothing to undo, or no undo attached, nothing happens
		[ 'undo', () => undoOf( projectOf( shell ) )?.undo() ?? null ],
		[ 'redo', () => undoOf( projectOf( shell ) )?.redo() ?? null ],
	] );

}

/** Runs an action. A failure is reported, not thrown; an unknown name rejects. */
export async function runAction( shell: Shell, name: string, args?: Record<string, unknown> ): Promise<unknown> {

	const action = shell.actions.get( name );
	if ( ! action ) throw new Error( `shell: unknown action "${ name }"` );
	try {

		return await action( args );

	} catch ( error ) {

		if ( shell.project ) reportFailure( shell.project, name, error );
		else console.error( `[bonsai] ${ name }:`, error );
		return undefined;

	}

}

/**
 * Ctrl+Z, Ctrl+Y / Ctrl+Shift+Z, Ctrl+S, Ctrl+Shift+S, Ctrl+O, not while a
 * text field has the focus. Returns the function that unbinds.
 */
export function bindKeyboard( shell: Shell ): () => void {

	const onKey = ( event: KeyboardEvent ): void => {

		const focused = document.activeElement as HTMLElement | null;
		if ( focused?.tagName === 'INPUT' || focused?.tagName === 'TEXTAREA' || focused?.isContentEditable ) return;
		if ( ! ( event.ctrlKey || event.metaKey ) ) return;
		const key = event.key.toLowerCase();
		const action = key === 'z' ? ( event.shiftKey ? 'redo' : 'undo' )
			: key === 'y' ? 'redo'
				: key === 's' ? ( event.shiftKey ? 'saveAs' : 'save' )
					: key === 'o' ? 'open'
						: null;
		if ( ! action ) return;
		event.preventDefault();
		void runAction( shell, action );

	};

	document.addEventListener( 'keydown', onKey );
	return () => document.removeEventListener( 'keydown', onKey );

}
