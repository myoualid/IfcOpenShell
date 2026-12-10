// This file was generated with the assistance of an AI coding tool.
//
// A context as files: the .ifcfed, the .bonsaiweb.json, and each model's
// .ifc and .ifcview.
//
// A save writes what the viewer has and the context does not follow as it
// happens: the camera becomes the home view of the file, and the false
// origin the viewer guessed and the section cuts go in too.

import { modelBytes } from '../engine/access.js';
import { writeContextFiles } from '../context/files/context-files.js';
import type { ModelPayload } from '../context/files/context-files.js';
import { writeStoredZip } from '../context/files/zip.js';
import type { ZipFile } from '../context/files/zip.js';
import { createLogger } from '../context/log.js';
import { emit } from '../context/signals.js';
import { dataOf, markSaved, update } from '../context/context.js';
import type { Context, ContextData } from '../context/types.js';
import type { Storage } from './storages.js';

const log = /* @__PURE__ */ createLogger( 'storage' );

/**
 * The files of a context as a save writes them: the .ifcfed, the
 * .bonsaiweb.json and the models.
 */
export interface ContextFiles {
	/** the context name, as the file stem */
	name: string;
	files: ZipFile[];
	warnings: string[];
}

// The data with what the viewer holds now.
function captured( context: Context ): ContextData {

	const api = context.engine?.viewer;
	const data = dataOf( context );
	if ( ! api ) return data;
	const camera = api.getCamera();
	const origin = data.federation.origin ?? api.getFalseOrigin();
	return {
		...data,
		federation: {
			...data.federation,
			homeView: { target: [ ...camera.target ], distance: Number( camera.distance ) || 50, yaw: Number( camera.yaw ) || 0, pitch: Number( camera.pitch ) || 0 },
			origin: origin ? { xyz: [ ...origin.xyz ], rzDeg: Number( origin.rzDeg ) || 0 } : null,
		},
		sections: api.sectionActive() ? api.getSectionPlanes() : null,
	};

}

const pathsOf = ( data: ContextData ): string => data.federation.models.map( ( model ) => model.path ).join( '\n' );

function written( context: Context, now: string ): ContextFiles & { data: ContextData } {

	const payload = new Map<string, ModelPayload>( context.models.map( ( model ) => [ model.id, modelBytes( context, model.id ) ] ) );
	const { stem, files, warnings, data } = writeContextFiles( captured( context ), payload, now );
	return { name: stem, files, warnings, data };

}

/**
 * The context as files, as it is now. Marks nothing saved: autosave and a
 * copy use this.
 */
export function contextFiles( context: Context, now = new Date().toISOString() ): ContextFiles {

	const { name, files, warnings } = written( context, now );
	return { name, files, warnings };

}

/** The context as files. Marks it saved. */
export async function saveContext( context: Context, now = new Date().toISOString() ): Promise<ContextFiles> {

	const { name, files, warnings, data } = written( context, now );
	// the model paths are the entry names now
	if ( pathsOf( data ) !== pathsOf( context ) ) update( context, ( draft ) => {

		for ( const model of draft.federation.models ) model.path = data.federation.models.find( ( item ) => item.id === model.id )?.path ?? model.path;

	} );
	markSaved( context );
	if ( warnings.length ) log.warn( warnings.join( '\n' ) );
	emit( context, 'contextSaved', { name, warnings } );
	return { name, files, warnings };

}

const zipOf = ( name: string, files: ZipFile[] ): File => new File( [ writeStoredZip( files ) as BlobPart ], `${ name }.zip`, { type: 'application/zip' } );

/**
 * The context as one zip File. Marks it saved.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, download, loadModel, saveContextZip } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * // the .ifcfed, each .ifcview, and each edited .ifc, in one zip
 * const { file, warnings } = await saveContextZip( context );
 * download( file, file.name );
 * console.log( warnings );
 * ```
 */
export async function saveContextZip( context: Context ): Promise<{ file: File, warnings: string[] }> {

	const { name, files, warnings } = await saveContext( context );
	return { file: zipOf( name, files ), warnings };

}

/** The context as one zip, as it is now. Marks nothing saved. */
export function copyContextZip( context: Context ): File {

	const { name, files } = contextFiles( context );
	return zipOf( name, files );

}

/**
 * Saves to a storage. Resolves with what it wrote, or null when the user cancelled.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, fileSystemStorage, isDirty, loadModel, writeContext } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * const saved = await writeContext( context, fileSystemStorage() );   // null when the user cancels
 * if ( saved ) console.log( saved.filename, isDirty( context ) );     // isDirty is now false
 * ```
 */
export async function writeContext( context: Context, storage: Storage ): Promise<{ filename: string, warnings: string[] } | null> {

	const { file, warnings } = await saveContextZip( context );
	const done = await storage.write( { filename: file.name, blob: file } );
	return done === false ? null : { filename: file.name, warnings };

}
