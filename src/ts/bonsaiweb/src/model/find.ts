// This file was generated with the assistance of an AI coding tool.

import type { EntityInstance, File } from 'ifcopenshell/core';
import type { App } from '../core/feature.js';

/** The element of a GlobalId, or null when it is gone: an undo can remove what is selected. */
export function find( file: File, guid: string ): EntityInstance | null {

	try {

		return file.byGuid( guid );

	} catch {

		return null;

	}

}

/** The element with this id. An error says that there is none. */
export function get( file: File, guid: string ): EntityInstance {

	const element = find( file, guid );
	if ( ! element ) throw new Error( `there is no element with the id "${ guid }"` );
	return element;

}

/** What is selected, in all models that are open. */
export const selectedElements = ( app: App ): { model: string, element: EntityInstance }[] => [ ...app.sessions.value ].flatMap( ( [ model, { file, selection } ] ) => selection.value.flatMap( ( guid ) => {

	const element = find( file, guid );
	return element ? [ { model, element } ] : [];

} ) );
