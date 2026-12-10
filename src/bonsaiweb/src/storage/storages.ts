// This file was generated with the assistance of an AI coding tool.
//
// Where a context goes. A storage is two functions:
//
//   write( { filename, blob } )   false when the user cancelled
//   read()                        a File, or null
//
// The library never picks one; the page does.
//
//   downloadStorage()     every save is a download
//   fileSystemStorage()   the File System Access API: an open keeps the file
//                         handle, so the next save writes back. A download
//                         where the API is missing.
//   opfsStorage( name )   the browser's private file system: autosave and
//                         recovery, no dialog

/**
 * Where Save writes a context and Open reads one. fileSystemStorage(),
 * downloadStorage() and opfsStorage() make one; a page can give its own.
 */
export interface Storage {
	/** the kind of storage, for log messages: download, file-system or opfs */
	name: string;
	/** writes the context zip; false when the user cancelled */
	write( file: { filename: string, blob: Blob } ): Promise<boolean>;
	/** reads a context or a model file; null when the user cancelled */
	read(): Promise<File | null>;
}

const PROJECT_TYPES = [
	{ description: 'Bonsai federation', accept: { 'application/zip': [ '.zip' ] } },
	{ description: 'IFC model or federation', accept: { 'application/octet-stream': [ '.ifc', '.ifcview', '.ifcfed' ] } },
];

// The File System Access API, which the DOM types do not have.
interface FileHandle {
	name: string;
	getFile(): Promise<File>;
	createWritable(): Promise<{ write( data: Blob ): Promise<void>, close(): Promise<void> }>;
}

interface Pickers {
	showSaveFilePicker?: ( options: object ) => Promise<FileHandle>;
	showOpenFilePicker?: ( options: object ) => Promise<FileHandle[]>;
}

const aborted = ( error: unknown ): boolean => ( error as Error | null )?.name === 'AbortError';

/**
 * Downloads a blob as a file.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, download, loadModel, snapshot } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * download( await snapshot( context ), 'view.png' );   // the browser saves the file
 * ```
 */
export function download( blob: Blob, filename: string ): void {

	const anchor = document.createElement( 'a' );
	const url = URL.createObjectURL( blob );
	anchor.href = url;
	anchor.download = filename;
	anchor.click();
	setTimeout( () => URL.revokeObjectURL( url ), 0 );

}

/**
 * The browser's file picker: a File, or null when cancelled. Call it from a
 * click: browsers refuse a picker that no gesture asked for.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, loadModel, pickFile } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 *
 * document.getElementById( 'open' )!.onclick = async () => {
 *
 * 	const file = await pickFile( '.ifc' );   // null when the user cancels
 * 	if ( file ) await loadModel( context, file );
 *
 * };
 * ```
 */
export function pickFile( accept = '.ifc,.ifcview,.ifcfed,.zip,application/zip' ): Promise<File | null> {

	return new Promise( ( resolve ) => {

		const input = document.createElement( 'input' );
		input.type = 'file';
		input.accept = accept;
		input.style.display = 'none';
		let done = false;
		const finish = ( file: File | null ): void => {

			if ( done ) return;
			done = true;
			window.removeEventListener( 'focus', onFocus );
			input.remove();
			resolve( file );

		};

		// browsers without a cancel event only give the focus back
		const onFocus = (): void => void setTimeout( () => {

			if ( input.isConnected && ! input.files?.length ) finish( null );

		}, 300 );
		window.addEventListener( 'focus', onFocus );
		input.addEventListener( 'change', () => finish( input.files?.[ 0 ] ?? null ), { once: true } );
		input.addEventListener( 'cancel', () => finish( null ), { once: true } );
		document.body.appendChild( input );
		input.click();

	} );

}

/**
 * A storage that downloads each save and opens with a file picker.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, downloadStorage, loadModel, writeContext } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * const storage = downloadStorage();   // write: a download; read: a file dialog
 * await writeContext( context, storage );
 * ```
 */
export function downloadStorage(): Storage {

	return {
		name: 'download',
		async write( { filename, blob } ) {

			download( blob, filename );
			return true;

		},
		read: () => pickFile(),
	};

}

/** A storage on a file the user picks; later saves write back to it. */
export interface FileSystemStorage extends Storage {
	/** the file a save writes back to, or null */
	filename(): string | null;
	/** makes the next save ask for a file again, as Save As does */
	forget(): void;
}

/**
 * A storage on the user's files, through the File System Access API: Save writes
 * back to the file of the last Save As or Open. Where the browser has no such
 * API, it downloads.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, fileSystemStorage, loadModel, writeContext } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * const storage = fileSystemStorage();
 * await writeContext( context, storage );   // the first save asks for a place
 * await writeContext( context, storage );   // the next ones write to the same file
 * console.log( storage.filename() );
 * storage.forget();                         // the next save asks again: Save As
 * ```
 */
export function fileSystemStorage(): FileSystemStorage {

	const page = ( typeof window === 'undefined' ? {} : window ) as Pickers;
	const state: { handle: FileHandle | null } = { handle: null };
	return {
		name: 'file-system',
		filename: () => state.handle?.name ?? null,
		forget() {

			state.handle = null;

		},
		async write( { filename, blob } ) {

			if ( ! page.showSaveFilePicker ) {

				download( blob, filename );
				return true;

			}

			try {

				state.handle ??= await page.showSaveFilePicker( { suggestedName: filename, types: [ PROJECT_TYPES[ 0 ] ] } );
				const writable = await state.handle.createWritable();
				await writable.write( blob );
				await writable.close();
				return true;

			} catch ( error ) {

				if ( aborted( error ) ) return false;
				throw error;

			}

		},
		async read() {

			if ( ! page.showOpenFilePicker ) return pickFile();
			try {

				const [ picked ] = await page.showOpenFilePicker( { types: PROJECT_TYPES, multiple: false } );
				if ( ! picked ) return null;
				const file = await picked.getFile();
				// only a context zip can be written back as it is
				state.handle = /\.zip$/i.test( file.name ) ? picked : null;
				return file;

			} catch ( error ) {

				if ( aborted( error ) ) return null;
				throw error;

			}

		},
	};

}

/** A storage in the origin-private file system. */
export interface OpfsStorage extends Storage {
	/** false where the browser has no origin-private file system */
	supported: boolean;
	/** removes the zip it keeps */
	clear(): Promise<void>;
}

/**
 * A storage in the origin-private file system of the browser: no dialog opens,
 * and the data stays after a reload. It keeps one context zip with the name
 * `name`.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, loadModel, opfsStorage, writeContext } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * const storage = opfsStorage( 'draft' );   // no dialog; the zip stays after a reload
 * if ( storage.supported ) await writeContext( context, storage );
 * const file = await storage.read();         // the zip, or null
 * await storage.clear();
 * ```
 */
export function opfsStorage( name = 'autosave' ): OpfsStorage {

	const path = `bonsai-${ name }.zip`;
	const root = (): Promise<FileSystemDirectoryHandle> => navigator.storage.getDirectory();
	return {
		name: 'opfs',
		supported: typeof navigator !== 'undefined' && typeof navigator.storage?.getDirectory === 'function',
		async write( { blob } ) {

			const handle = await ( await root() ).getFileHandle( path, { create: true } );
			const writable = await handle.createWritable();
			await writable.write( blob );
			await writable.close();
			return true;

		},
		async read() {

			try {

				const file = await ( await ( await root() ).getFileHandle( path ) ).getFile();
				return new File( [ file ], path, { type: 'application/zip' } );

			} catch {

				return null;

			}

		},
		async clear() {

			try {

				await ( await root() ).removeEntry( path );

			} catch { /* nothing saved */ }

		},
	};

}
