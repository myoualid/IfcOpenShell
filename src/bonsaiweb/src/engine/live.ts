// This file was generated with the assistance of an AI coding tool.
//
// The live IFC files of a context, for a plugin or a page that reads IFC
// data. ./access.ts has what only the package uses.

import type { EntityInstance, File as IfcFile } from '@aeco-dev/ifcopenshell';
import type { Context } from '../context/types.js';

/**
 * The live file of a model, or null.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, liveFile, loadModel, openLiveFile } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * const modelId = ( await loadModel( context, '/model.ifc' ) ).modelIds[ 0 ];
 *
 * await openLiveFile( context, modelId );
 * const ifc = liveFile( context, modelId );          // null before openLiveFile()
 * console.log( ifc?.byType( 'IfcWall' ).length, 'walls' );
 * ```
 */
export const liveFile = ( context: Context, modelId: string ): IfcFile | null => context.engine?.models.get( modelId )?.file ?? null;

/**
 * The entity with this GlobalId in a live file, and its model, or null.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, findEntity, loadModel, openLiveFile } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * const modelId = ( await loadModel( context, '/model.ifc' ) ).modelIds[ 0 ];
 * await openLiveFile( context, modelId );
 *
 * const found = findEntity( context, '2O2Fr$t4X7Zf8NOew3FLOH' );   // looks in each open live file
 * if ( found ) console.log( found.modelId, found.entity.isA() );
 * ```
 */
export function findEntity( context: Context, guid: string, modelId: string | null = null ): { modelId: string, file: IfcFile, entity: EntityInstance } | null {

	if ( ! guid || ! context.engine ) return null;
	for ( const model of context.engine.models.values() ) {

		if ( ! model.file || ( modelId && model.modelId !== modelId ) ) continue;
		try {

			return { modelId: model.modelId, file: model.file, entity: model.file.byGuid( guid ) };

		} catch {

			// not in this file

		}

	}

	return null;

}
