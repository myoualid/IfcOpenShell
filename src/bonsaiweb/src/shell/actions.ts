// This file was generated with the assistance of an AI coding tool.
//
// What the shell does with dialogs, downloads and the storage of the page:
// open, save, new, snapshot, export, undo. A ribbon button names one with
// `action`; a plugin adds its own to `shell.actions`.

import type { ExportFormat } from '../model/models.js';
import { exportModel } from '../model/models.js';
import { loadModel } from '../model/load.js';
import { clearContext } from '../model/open.js';
import { redo, runOperation, undo } from '../undo/history.js';
import { snapshot } from '../view/display.js';
import { isDirty } from '../context/context.js';
import type { Context } from '../context/types.js';
import { download, pickFile } from '../storage/storages.js';
import { saveContextZip, writeContext } from '../storage/save.js';
import type { Storage } from '../storage/storages.js';
import { reportFailure } from './report.js';
import type { Action, Shell } from './types.js';

const PROJECT_FILE = /\.(zip|ifcfed)$/i;

const stamp = (): string => new Date().toISOString().slice( 0, 19 ).replace( /[-:]/g, '' ).replace( 'T', '-' );

function contextOf( shell: Shell ): Context {

	if ( ! shell.context ) throw new Error( 'the shell shows no context' );
	return shell.context;

}

// The next save asks for a place, when the storage remembers one.
const forget = ( storage: Storage | null ): void => ( storage as { forget?: () => void } | null )?.forget?.();

/** Asks before a change that would drop unsaved work. */
export function confirmDiscard( context: Context ): boolean {

	return ! isDirty( context ) || globalThis.confirm?.( 'The federation has unsaved changes. Discard them?' ) !== false;

}

// Writes the context to a storage, or downloads it as a zip with none.
async function save( context: Context, storage: Storage | null ): Promise<{ filename: string, warnings: string[] } | null> {

	if ( storage ) return writeContext( context, storage );
	const { file, warnings } = await saveContextZip( context );
	download( file, file.name );
	return { filename: file.name, warnings };

}

export function createActions( shell: Shell ): Map<string, Action> {

	return new Map<string, Action>( [
		[ 'open', async () => {

			const context = contextOf( shell );
			const file = shell.storage ? await shell.storage.read() : await pickFile();
			if ( ! file ) return undefined;
			if ( PROJECT_FILE.test( file.name ) && context.models.length && ! confirmDiscard( context ) ) return undefined;
			return runOperation( context, loadModel, file );

		} ],
		[ 'save', () => save( contextOf( shell ), shell.storage ) ],
		[ 'saveAs', () => {

			forget( shell.storage );
			return save( contextOf( shell ), shell.storage );

		} ],
		[ 'new', () => {

			const context = contextOf( shell );
			if ( ! confirmDiscard( context ) ) return undefined;
			forget( shell.storage );
			return runOperation( context, clearContext );

		} ],
		[ 'snapshot', async () => {

			const image = await runOperation( contextOf( shell ), snapshot );
			const extension = ( image.type.split( '/' )[ 1 ] || 'png' ).replace( 'jpeg', 'jpg' );
			download( image, `snapshot-${ stamp() }.${ extension }` );

		} ],
		// { modelId, format: 'ifc' | 'view' | 'zip' }
		[ 'exportModel', async ( args ) => {

			const { modelId, format } = args as { modelId: string, format: ExportFormat };
			const file = await runOperation( contextOf( shell ), exportModel, modelId, format );
			download( file, file.name );
			return file;

		} ],
		// with nothing to undo, or no undo attached, nothing happens
		[ 'undo', () => undo( contextOf( shell ) ) ],
		[ 'redo', () => redo( contextOf( shell ) ) ],
		// the dialog with a checkbox for each docked panel
		[ 'panels', () => shell.workspace.panelsDialog.toggle() ],
	] );

}

/**
 * Runs a shell action by name. When the action fails, the shell shows the error
 * and the promise does not reject. An unknown name rejects.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, createShell, runAction, showContext } from '@aeco-dev/bonsaiweb';
 *
 * const shell = await createShell( document.body );
 * await showContext( shell, createContext( await createEngine( shell.canvas, { assets: '/bonsai/' } ) ) );
 *
 * // the commands of the ribbon: open, save, saveAs, new, snapshot, exportModel, undo, redo, panels
 * await runAction( shell, 'snapshot' );
 * ```
 */
export async function runAction( shell: Shell, name: string, args?: Record<string, unknown> ): Promise<unknown> {

	const action = shell.actions.get( name );
	if ( ! action ) throw new Error( `shell: unknown action "${ name }"` );
	try {

		return await action( args );

	} catch ( error ) {

		if ( shell.context ) reportFailure( shell.context, name, error );
		else console.error( `[bonsai] ${ name }:`, error );
		return undefined;

	}

}
