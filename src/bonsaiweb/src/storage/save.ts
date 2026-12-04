// This file was generated with the assistance of an AI coding tool.
//
// A project as files: the .ifcfed, the .bonsaiweb.json, and each model's
// .ifc and .ifcview.
//
//   const { name, files, warnings } = await saveProject( project );
//   const { file } = await saveProjectZip( project );        // one zip File
//   await writeProject( project, fileSystemStorage() );      // to a storage
//
// A save writes what the viewer has and the project does not follow as it
// happens: the camera becomes the home view of the file, and the false
// origin the viewer guessed and the section cuts go in too.

import { modelBytes } from '../engine/access.js';
import { writeProjectFiles } from '../project/files/project-files.js';
import type { ModelPayload } from '../project/files/project-files.js';
import { writeStoredZip } from '../project/files/zip.js';
import type { ZipFile } from '../project/files/zip.js';
import { bonsaiError } from '../project/errors.js';
import { createLogger } from '../project/log.js';
import { emit } from '../project/signals.js';
import { markSaved, update } from '../project/project.js';
import type { Project, Saved } from '../project/types.js';
import type { Storage } from './storages.js';

const log = /* @__PURE__ */ createLogger( 'storage' );

/**
 * The files of a project as a save writes them: the .ifcfed, the
 * .bonsaiweb.json and the models.
 */
export interface ProjectFiles {
	/** the project name, as the file stem */
	name: string;
	files: ZipFile[];
	warnings: string[];
}

// The saved branch with what the viewer holds now.
function captured( project: Project ): Saved {

	const api = project.engine?.viewer;
	const saved = project.saved;
	if ( ! api ) return saved;
	const camera = api.getCamera();
	const origin = saved.federation.origin ?? api.getFalseOrigin();
	return {
		...saved,
		federation: {
			...saved.federation,
			homeView: { target: [ ...camera.target ], distance: Number( camera.distance ) || 50, yaw: Number( camera.yaw ) || 0, pitch: Number( camera.pitch ) || 0 },
			origin: origin ? { xyz: [ ...origin.xyz ], rzDeg: Number( origin.rzDeg ) || 0 } : null,
		},
		sections: api.sectionActive() ? api.getSectionPlanes() : null,
	};

}

const pathsOf = ( saved: Saved ): string => saved.federation.models.map( ( model ) => model.path ).join( '\n' );

function written( project: Project, now: string ): ProjectFiles & { saved: Saved } {

	const payload = new Map<string, ModelPayload>( project.current.models.map( ( model ) => [ model.id, modelBytes( project, model.id ) ] ) );
	const { stem, files, warnings, saved } = writeProjectFiles( captured( project ), payload, now );
	return { name: stem, files, warnings, saved };

}

/**
 * The project as files, as it is now. Marks nothing saved: autosave and a
 * copy use this.
 */
export function projectFiles( project: Project, now = new Date().toISOString() ): ProjectFiles {

	const { name, files, warnings } = written( project, now );
	return { name, files, warnings };

}

/** The project as files. Marks it saved. */
export async function saveProject( project: Project, now = new Date().toISOString() ): Promise<ProjectFiles> {

	const { name, files, warnings, saved } = written( project, now );
	// the model paths are the entry names now
	if ( pathsOf( saved ) !== pathsOf( project.saved ) ) update( project, ( draft ) => {

		for ( const model of draft.saved.federation.models ) model.path = saved.federation.models.find( ( item ) => item.id === model.id )?.path ?? model.path;

	} );
	markSaved( project );
	if ( warnings.length ) log.warn( warnings.join( '\n' ) );
	emit( project, 'projectSaved', { name, warnings } );
	return { name, files, warnings };

}

const zipOf = ( name: string, files: ZipFile[] ): File => new File( [ writeStoredZip( files ) as BlobPart ], `${ name }.zip`, { type: 'application/zip' } );

/** The project as one zip File. Marks it saved. */
export async function saveProjectZip( project: Project ): Promise<{ file: File, warnings: string[] }> {

	const { name, files, warnings } = await saveProject( project );
	return { file: zipOf( name, files ), warnings };

}

/** The project as one zip, as it is now. Marks nothing saved. */
export function copyProjectZip( project: Project ): File {

	const { name, files } = projectFiles( project );
	return zipOf( name, files );

}

/** Saves to a storage. Resolves with what it wrote, or null when the user cancelled. */
export async function writeProject( project: Project, storage: Storage ): Promise<{ filename: string, warnings: string[] } | null> {

	if ( ! storage ) throw bonsaiError( 'INVALID_ARGUMENT', 'a storage is required' );
	const { file, warnings } = await saveProjectZip( project );
	const done = await storage.write( { filename: file.name, blob: file } );
	return done === false ? null : { filename: file.name, warnings };

}
