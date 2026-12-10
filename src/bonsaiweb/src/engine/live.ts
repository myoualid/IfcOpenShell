// This file was generated with the assistance of an AI coding tool.
//
// The live IFC files of a context, for a plugin or a page that reads IFC
// data. ./access.ts has what only the package uses.

import type { EntityInstance, File as IfcFile } from '@aeco-dev/ifcopenshell';
import type { Context } from '../context/types.js';

/** The live file of a model, or null. */
export const liveFile = ( context: Context, modelId: string ): IfcFile | null => context.engine?.models.get( modelId )?.file ?? null;

/** The entity with this GlobalId in a live file, and its model, or null. */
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
