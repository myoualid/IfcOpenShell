// This file was generated with the assistance of an AI coding tool.

// Drag and drop onto the viewport: what was dropped, files and folders
// walked into entries, and the operation that opens it. The shell enables
// it; a page with no shell runs model.load or project.open itself.
//
// One file stays a model drop: { file }. Several files: { files }. A folder,
// or several files that include an `.ifcfed`, is a project:
// { entries: [ { path, bytes } ], label }.
//
// A plugin adds drag types that carry something other than files, such as a
// row of a cloud file list ( drop.types: [ [ type, parse( text ) → payload ] ] ),
// and a handler that takes a payload ( drop.handle( payload, bonsai ) → true ).

import { basename, isProjectPath } from '../core/paths.js';
import { reportFailure } from './report.js';

// Listens for drops on the viewport of a session: a project opens with
// project.open, each model with model.load. Returns the function that stops.
export function enableDrop( bonsai, target ) {

	const plugins = bonsai.plugins.all().filter( ( plugin ) => plugin.drop );
	const types = plugins.flatMap( ( plugin ) => plugin.drop.types ?? [] );
	const handlers = plugins.filter( ( plugin ) => plugin.drop.handle ).map( ( plugin ) => ( payload ) => plugin.drop.handle( payload, bonsai ) );
	// A drop has no caller to throw to: a failure becomes the error signal.
	const report = ( promise ) => promise.catch( ( error ) => reportFailure( bonsai, 'drop', error ) );
	const onDrop = ( payload ) => {

		if ( payload.entries ) return report( bonsai.ops.run( 'project.open', { entries: payload.entries, label: payload.label } ) );
		for ( const file of payload.files ?? [ payload.file ].filter( Boolean ) ) report( bonsai.ops.run( 'model.load', { source: file } ) );

	};


	const stop = ( e ) => {

		e.preventDefault();
		e.stopPropagation();

	};

	// Without a window-level preventDefault, a drop that lands outside
	// the viewport navigates the page to the file.
	const win = typeof window !== 'undefined' ? window : null;
	const shield = ( on ) => {

		target.classList.toggle( 'is-file-drop', on );
		const canvas = bonsai.tool.Viewer.api()?.canvas();
		if ( canvas ) canvas.style.pointerEvents = on ? 'none' : '';

	};

	const onWindowOver = ( e ) => {

		e.preventDefault();
		shield( true );

	};

	const onWindowDrop = ( e ) => {

		e.preventDefault();
		shield( false );

	};

	const onWindowEnd = () => shield( false );
	const onTargetDrop = async ( e ) => {

		stop( e );
		shield( false );
		const payload = await collectDrop( e.dataTransfer, types );
		if ( ! payload ) return;
		if ( handlers.some( ( handler ) => handler( payload ) ) ) return;
		onDrop( payload );

	};

	win?.addEventListener( 'dragover', onWindowOver );
	win?.addEventListener( 'drop', onWindowDrop );
	win?.addEventListener( 'dragend', onWindowEnd );
	target.addEventListener( 'dragover', stop );
	target.addEventListener( 'dragenter', stop );
	target.addEventListener( 'drop', onTargetDrop );

	return () => {

		win?.removeEventListener( 'dragover', onWindowOver );
		win?.removeEventListener( 'drop', onWindowDrop );
		win?.removeEventListener( 'dragend', onWindowEnd );
		target.removeEventListener?.( 'dragover', stop );
		target.removeEventListener?.( 'dragenter', stop );
		target.removeEventListener?.( 'drop', onTargetDrop );

	};

}

// The payload of a drop, or null. types: [ [ type, parse ] ].
export async function collectDrop( dataTransfer, types = [] ) {

	if ( ! dataTransfer ) return null;
	for ( const [ type, parse ] of types ) {

		const marker = dataTransfer.getData?.( type );
		if ( ! marker ) continue;
		try {

			const payload = parse( marker );
			if ( payload ) return payload;

		} catch { /* a scene drop can still be an operating-system file */ }

	}

	const items = [ ...( dataTransfer.items ?? [] ) ];
	const walked = [];
	if ( items.some( ( item ) => typeof item.webkitGetAsEntry === 'function' ) ) {

		for ( const item of items ) {

			const entry = item.webkitGetAsEntry?.();
			if ( entry ) await walkEntry( entry, '', walked );

		}

	}

	const project = walked.filter( ( row ) => isProjectPath( row.path ) );
	if ( project.length ) {

		return {
			entries: walked.map( ( row ) => ( { path: row.path, bytes: row.bytes } ) ),
			label: basename( project[ 0 ].path ),
		};

	}

	if ( walked.length === 1 ) return { file: walked[ 0 ].file };
	if ( walked.length > 1 ) {

		return {
			files: walked
				.filter( ( row ) => /\.(ifc|ifcview|zip)$/i.test( row.path ) )
				.map( ( row ) => row.file ),
		};

	}

	const file = dataTransfer.files?.[ 0 ];
	return file ? { file } : null;

}

async function walkEntry( entry, prefix, out ) {

	if ( entry.isFile ) {

		const file = await new Promise( ( resolve, reject ) => entry.file( resolve, reject ) );
		out.push( { path: `${ prefix }${ entry.name }`, bytes: new Uint8Array( await file.arrayBuffer() ), file } );
		return;

	}

	if ( ! entry.isDirectory ) return;
	const children = await readAllEntries( entry.createReader() );
	for ( const child of children ) await walkEntry( child, `${ prefix }${ entry.name }/`, out );

}

function readAllEntries( reader ) {

	return new Promise( ( resolve, reject ) => {

		const all = [];
		const next = () => {

			reader.readEntries( ( batch ) => {

				if ( ! batch.length ) resolve( all );
				else {

					all.push( ...batch );
					next();

				}

			}, reject );

		};

		next();

	} );

}
