// This file was generated with the assistance of an AI coding tool.

import type { Folder } from './core/feature.js';

const isOurs = ( name: string ) => /\.(ifc|ifcfed)$/i.test( name );
declare global {

	// Chrome and Edge have it, and the types of TypeScript do not
	interface Window { showDirectoryPicker?( options: { mode: 'readwrite' } ): Promise<FileSystemDirectoryHandle> }

}

/** Lets the person choose a folder. Firefox and Safari can only read one: there, `give` hands each file that is written to the person. */
export async function askFolder( give: ( name: string, data: string | Uint8Array<ArrayBuffer> ) => void ): Promise<Folder | null> {

	const files = new Map<string, () => Promise<File>>();
	const inFolder = ( name: string, write: Folder[ 'write' ] ): Folder => ( {
		name, write,
		get paths() { return [ ...files.keys() ].sort(); },
		read: async ( path ) => new Uint8Array( await ( await files.get( path )!() ).arrayBuffer() ),
		modified: async ( path ) => ( await files.get( path )!() ).lastModified,
	} );
	if ( ! window.showDirectoryPicker ) return new Promise( ( done ) => {

		const input = Object.assign( document.createElement( 'input' ), { type: 'file', webkitdirectory: true } );
		input.oncancel = () => done( null );
		input.onchange = () => {

			const all = [ ...input.files! ].filter( ( { name } ) => isOurs( name ) );
			for ( const file of all ) files.set( file.webkitRelativePath.split( '/' ).slice( 1 ).join( '/' ), async () => file );
			done( inFolder( input.files![ 0 ].webkitRelativePath.split( '/' )[ 0 ], async ( path, data ) => {

				const name = path.split( '/' ).at( - 1 )!;
				files.set( path, async () => new File( [ data ], name ) );
				give( name, data );

			} ) );

		};
		input.click();

	} );

	const root = await window.showDirectoryPicker( { mode: 'readwrite' } ).catch( ( error: Error ) => {

		if ( error.name === 'AbortError' ) return null; // the person closed it
		throw error;

	} );
	if ( ! root ) return null;
	const list = async ( folder: FileSystemDirectoryHandle, path: string ): Promise<void> => {

		for await ( const [ name, item ] of folder.entries() )
			if ( item instanceof FileSystemDirectoryHandle ) name.startsWith( '.' ) || await list( item, `${ path }${ name }/` );
			else if ( isOurs( name ) ) files.set( path + name, () => ( item as FileSystemFileHandle ).getFile() );

	};
	await list( root, '' );
	return inFolder( root.name, async ( path, data ) => {

		const parts = path.split( '/' );
		const name = parts.pop()!;
		let folder = root;
		for ( const part of parts ) folder = await folder.getDirectoryHandle( part, { create: true } );
		const item = await folder.getFileHandle( name, { create: true } );
		const stream = await item.createWritable(); // the old file stays until all of the new one is there
		await stream.write( data );
		await stream.close();
		files.set( path, () => item.getFile() );

	} );

}
