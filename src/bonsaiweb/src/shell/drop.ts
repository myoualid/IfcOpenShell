// This file was generated with the assistance of an AI coding tool.
//
// Drag and drop onto the viewport: what was dropped, files and folders
// walked into entries, and the operation that opens it.
//
// One file is a model: { file }. Several files: { files }. A folder, or
// files that include an .ifcfed, is a project: { entries, label }. A plugin
// adds drag types that carry something else (a row of a cloud file list),
// and a handler that takes such a payload.

import { modelLoad } from '../operations/model.js';
import { projectOpen } from '../operations/project.js';
import { runOperation } from '../operations/operation.js';
import type { FileEntry } from '../project/files/ifcfed.js';
import { basename, isProjectPath } from '../project/paths.js';
import type { Project } from '../project/types.js';
import { reportFailure } from './report.js';
import type { DropPayload, DropType, PluginDefinition } from './types.js';

// The Drag and Drop API entries, which the DOM types do not have whole.
interface Entry {
	isFile: boolean;
	isDirectory: boolean;
	name: string;
	file?( done: ( file: File ) => void, fail: ( error: unknown ) => void ): void;
	createReader?(): { readEntries( done: ( batch: Entry[] ) => void, fail: ( error: unknown ) => void ): void };
}

interface Walked extends FileEntry {
	file: File;
}

function readAll( entry: Entry ): Promise<Entry[]> {

	const reader = entry.createReader!();
	const all: Entry[] = [];
	return new Promise( ( resolve, reject ) => {

		const next = (): void => reader.readEntries( ( batch ) => {

			if ( ! batch.length ) return resolve( all );
			all.push( ...batch );
			next();

		}, reject );
		next();

	} );

}

async function walk( entry: Entry, prefix: string, out: Walked[] ): Promise<void> {

	if ( entry.isFile && entry.file ) {

		const file = await new Promise<File>( ( resolve, reject ) => entry.file!( resolve, reject ) );
		out.push( { path: `${ prefix }${ entry.name }`, bytes: new Uint8Array( await file.arrayBuffer() ), file } );
		return;

	}

	if ( ! entry.isDirectory || ! entry.createReader ) return;
	for ( const child of await readAll( entry ) ) await walk( child, `${ prefix }${ entry.name }/`, out );

}

/** What a drop carries, or null. */
export async function collectDrop( transfer: DataTransfer | null, types: readonly DropType[] = [] ): Promise<DropPayload | null> {

	if ( ! transfer ) return null;
	for ( const [ type, parse ] of types ) {

		const marker = transfer.getData?.( type );
		if ( ! marker ) continue;
		try {

			const payload = parse( marker );
			if ( payload ) return payload;

		} catch { /* the drop can still be a file of the operating system */ }

	}

	const walked: Walked[] = [];
	for ( const item of [ ...( transfer.items ?? [] ) ] ) {

		const entry = ( item as { webkitGetAsEntry?: () => Entry | null } ).webkitGetAsEntry?.();
		if ( entry ) await walk( entry, '', walked );

	}

	const federation = walked.find( ( row ) => isProjectPath( row.path ) );
	if ( federation ) return { entries: walked.map( ( { path, bytes } ) => ( { path, bytes } ) ), label: basename( federation.path ) };
	if ( walked.length === 1 ) return { file: walked[ 0 ]!.file };
	if ( walked.length > 1 ) return { files: walked.filter( ( row ) => /\.(ifc|ifcview|zip)$/i.test( row.path ) ).map( ( row ) => row.file ) };
	const file = transfer.files?.[ 0 ];
	return file ? { file } : null;

}

/**
 * Opens what is dropped on `target`: a project with project.open, each
 * model with modelLoad. Returns the function that stops.
 */
export function enableDrop( project: Project, target: HTMLElement, plugins: readonly PluginDefinition[] = [] ): () => void {

	const types = plugins.flatMap( ( plugin ) => plugin.drop?.types ?? [] );
	const handlers = plugins.filter( ( plugin ) => plugin.drop?.handle ).map( ( plugin ) => ( payload: DropPayload ) => plugin.drop!.handle!( payload, project ) );
	const report = ( promise: Promise<unknown> ): void => void promise.catch( ( error: unknown ) => reportFailure( project, 'drop', error ) );
	const open = ( payload: DropPayload ): void => {

		if ( payload.entries ) return report( runOperation( project, projectOpen, { entries: payload.entries, label: payload.label } ) );
		for ( const file of payload.files ?? ( payload.file ? [ payload.file ] : [] ) ) report( runOperation( project, modelLoad, { source: file } ) );

	};

	// The canvas takes no pointer events during a drag, so the drop reaches the viewport.
	const shield = ( on: boolean ): void => {

		target.classList.toggle( 'is-file-drop', on );
		const canvas = target.querySelector( 'canvas' );
		if ( canvas ) canvas.style.pointerEvents = on ? 'none' : '';

	};

	const stop = ( event: Event ): void => {

		event.preventDefault();
		event.stopPropagation();

	};

	// Without this, a drop outside the viewport navigates the page to the file.
	const onWindowOver = ( event: Event ): void => {

		event.preventDefault();
		shield( true );

	};

	const onWindowDrop = ( event: Event ): void => {

		event.preventDefault();
		shield( false );

	};

	const onWindowEnd = (): void => shield( false );
	const onDrop = async ( event: DragEvent ): Promise<void> => {

		stop( event );
		shield( false );
		const payload = await collectDrop( event.dataTransfer, types );
		if ( ! payload || handlers.some( ( handle ) => handle( payload ) ) ) return;
		open( payload );

	};

	const onTargetDrop = ( event: DragEvent ): void => void onDrop( event ).catch( ( error: unknown ) => reportFailure( project, 'drop', error ) );
	window.addEventListener( 'dragover', onWindowOver );
	window.addEventListener( 'drop', onWindowDrop );
	window.addEventListener( 'dragend', onWindowEnd );
	target.addEventListener( 'dragover', stop );
	target.addEventListener( 'dragenter', stop );
	target.addEventListener( 'drop', onTargetDrop );
	return () => {

		window.removeEventListener( 'dragover', onWindowOver );
		window.removeEventListener( 'drop', onWindowDrop );
		window.removeEventListener( 'dragend', onWindowEnd );
		target.removeEventListener( 'dragover', stop );
		target.removeEventListener( 'dragenter', stop );
		target.removeEventListener( 'drop', onTargetDrop );

	};

}
