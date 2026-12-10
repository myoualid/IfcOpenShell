// This file was generated with the assistance of an AI coding tool.
//
// Drag and drop onto the viewport: what a drop of the gui carries for
// Bonsai Web, and the operation that opens it.
//
// One file is a model: { file }. Several files: { files }. A folder, or
// files that include an .ifcfed, is a context: { entries, label }. A plugin
// adds drag types that carry something else (a row of a cloud file list),
// and a handler that takes such a payload.

import { fileDrop } from '@aeco-dev/gui';
import type { Drop } from '@aeco-dev/gui';
import { loadModel } from '../model/load.js';
import { openContext } from '../model/context.js';
import { runOperation } from '../undo/history.js';
import { basename, isContextPath } from '../context/paths.js';
import type { Context } from '../context/types.js';
import { reportFailure } from './report.js';
import type { DropPayload, DropType, PluginDefinition } from './types.js';

/** What a drop carries, or null. */
export async function dropPayload( drop: Drop, types: readonly DropType[] = [] ): Promise<DropPayload | null> {

	for ( const [ type, parse ] of types ) {

		const marker = drop.data[ type ];
		if ( ! marker ) continue;
		try {

			const payload = parse( marker );
			if ( payload ) return payload;

		} catch { /* the drop can still be a file of the operating system */ }

	}

	const federation = drop.files.find( ( row ) => isContextPath( row.path ) );
	if ( federation ) {

		const entries = await Promise.all( drop.files.map( async ( { path, file } ) => ( { path, bytes: new Uint8Array( await file.arrayBuffer() ) } ) ) );
		return { entries, label: basename( federation.path ) };

	}

	if ( drop.files.length === 1 ) return { file: drop.files[ 0 ]!.file };
	if ( drop.files.length > 1 ) return { files: drop.files.filter( ( row ) => /\.(ifc|ifcview|zip)$/i.test( row.path ) ).map( ( row ) => row.file ) };
	return null;

}

/**
 * Opens what is dropped on `target`: a context with context.open, each
 * model with loadModel. Returns the function that stops.
 */
export function enableDrop( context: Context, target: HTMLElement, plugins: readonly PluginDefinition[] = [] ): () => void {

	const types = plugins.flatMap( ( plugin ) => plugin.drop?.types ?? [] );
	const handlers = plugins.filter( ( plugin ) => plugin.drop?.handle ).map( ( plugin ) => ( payload: DropPayload ) => plugin.drop!.handle!( payload, context ) );
	const report = ( promise: Promise<unknown> ): void => void promise.catch( ( error: unknown ) => reportFailure( context, 'drop', error ) );
	const open = async ( drop: Drop ): Promise<void> => {

		const payload = await dropPayload( drop, types );
		if ( ! payload || handlers.some( ( handle ) => handle( payload ) ) ) return;
		if ( payload.entries ) return report( runOperation( context, openContext, payload.entries, { label: payload.label } ) );
		for ( const file of payload.files ?? ( payload.file ? [ payload.file ] : [] ) ) report( runOperation( context, loadModel, file ) );

	};

	return fileDrop( target, ( drop ) => report( open( drop ) ), types.map( ( [ type ] ) => type ) );

}
