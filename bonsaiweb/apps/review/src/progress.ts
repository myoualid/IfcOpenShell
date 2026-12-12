// This file was generated with the assistance of an AI coding tool.
//
// The progress that the user enters in the review. The values are in the
// context (reviewData( context ).progress) until "Save to IFC": one step then
// writes them into the IFC model (IfcTaskTime.Completion and the cost to
// date) and empties the list, and the edited IFC goes to the file on the disk.
//
// The page remembers the file on the disk (a file handle of the browser, in
// its database): the user chooses the file one time, and the next saves
// replace it, also on the next visit. A handle is not JSON, so it cannot be in
// the context.

import { download, exportModel, step } from '@aeco-dev/bonsaiweb';
import type { Context } from '@aeco-dev/bonsaiweb';
import { editReview, reviewData } from './plugin.js';

/** What the review uses to enter and save progress. */
export interface ProgressControl {
	/** the values entered and not saved: [ task id, 0 to 1 ] */
	edits: () => Array<[ string, number ]>;
	/** enters the progress of a task; null gives it the value of the file again */
	set: ( id: string, value: number | null ) => void;
	/** removes every value entered */
	undoAll: () => void;
	/** the name of the file that the next save replaces, or null */
	target: () => string | null;
	/** forgets the file: the next save asks again */
	forget: () => Promise<void>;
	/** writes the values into the IFC and the IFC to the file; null when the user cancels */
	save: () => Promise<{ tasks: unknown, name: string } | null>;
}

interface Options {
	context: Context;
	modelId: string;
	/** writes the values into the live file (Programme.writeProgress) */
	write: ( progress: Record<string, number> ) => unknown;
	/** the name of the IFC file */
	name: string;
	/** the key of the file handle in the database of the browser */
	key: string;
}

interface WritableHandle {
	name: string;
	requestPermission: ( options: { mode: 'readwrite' } ) => Promise<string>;
	createWritable: () => Promise<{ write: ( data: Blob ) => Promise<void>, close: () => Promise<void> }>;
}

type SavePicker = ( options: Record<string, unknown> ) => Promise<WritableHandle>;

const IFC_TYPES = [ { description: 'IFC model', accept: { 'application/x-step': [ '.ifc' ] } } ];

export async function progressControl( { context, modelId, write, name, key }: Options ): Promise<ProgressControl> {

	let handle = await handles.get( key );

	const set = ( id: string, value: number | null ): void => {

		const { [ id ]: _old, ...rest } = reviewData( context ).progress;
		editReview( context, { progress: value === null ? rest : { ...rest, [ id ]: value } } );

	};

	return {
		edits: () => Object.entries( reviewData( context ).progress ),
		set,
		undoAll: () => editReview( context, { progress: {} } ),
		target: () => handle?.name ?? null,
		async forget() {

			handle = null;
			await handles.remove( key );

		},
		async save() {

			const picker = ( window as unknown as { showSaveFilePicker?: SavePicker } ).showSaveFilePicker;
			if ( handle && await handle.requestPermission( { mode: 'readwrite' } ).catch( () => 'denied' ) !== 'granted' ) return null;
			if ( ! handle && picker ) {

				try {

					handle = await picker( { id: 'review-ifc', suggestedName: name, types: IFC_TYPES } );
					await handles.set( key, handle );

				} catch ( error ) {

					if ( ( error as Error ).name === 'AbortError' ) return null;
					throw error;

				}

			}

			const tasks = await step( context, 'Save progress to the IFC', () => {

				const written = write( reviewData( context ).progress );
				editReview( context, { progress: {} } );
				return written;

			} );
			const file = await exportModel( context, modelId, 'ifc' );
			if ( handle ) {

				const writable = await handle.createWritable();
				await writable.write( file );
				await writable.close();

			} else download( file, name );
			return { tasks, name: handle?.name ?? `${ name } (in your Downloads folder)` };

		},
	};

}

// The file handles, in the database of the browser.
const handles = {
	db: (): Promise<IDBDatabase> => new Promise( ( done, fail ) => {

		const open = indexedDB.open( 'bonsai-review', 1 );
		open.onupgradeneeded = () => open.result.createObjectStore( 'handles' );
		open.onsuccess = () => done( open.result );
		open.onerror = () => fail( open.error );

	} ),
	async run<T>( mode: IDBTransactionMode, work: ( store: IDBObjectStore ) => IDBRequest ): Promise<T | null> {

		const db = await handles.db();
		try {

			return await new Promise<T | null>( ( done, fail ) => {

				const request = work( db.transaction( 'handles', mode ).objectStore( 'handles' ) );
				request.onsuccess = () => done( ( request.result as T | undefined ) ?? null );
				request.onerror = () => fail( request.error );

			} );

		} finally {

			db.close();

		}

	},
	get: ( key: string ): Promise<WritableHandle | null> => handles.run<WritableHandle>( 'readonly', ( store ) => store.get( key ) ).catch( () => null ),
	set: ( key: string, handle: WritableHandle ): Promise<unknown> => handles.run( 'readwrite', ( store ) => store.put( handle, key ) ).catch( () => null ),
	remove: ( key: string ): Promise<unknown> => handles.run( 'readwrite', ( store ) => store.delete( key ) ).catch( () => null ),
};
