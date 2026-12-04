// This file was generated with the assistance of an AI coding tool.
//
// What an element is, read from its live IFC file.
//
//   const description = await describeObject( project );  // the active element
//   const summary = await summarizeObject( project, guid );  // names only

import { findEntity, loadIfcLayer } from '../engine/access.js';
import type { ElementDescription, ElementSummary } from '../ifc/element.js';
import { bonsaiError } from '../project/errors.js';
import type { Pick, Project } from '../project/types.js';

const NOTHING: ElementDescription = { entity: { entity_class: 'No item selected', predefined_type: '' }, attributes: [], relationships: [], property_sets: [], quantity_sets: [] };

/**
 * The attributes, storey, property sets and quantity sets of a pick (the
 * active element by default), as the properties panel shows them. With no
 * live file, what the viewer knows: its class and its name.
 */
export async function describeObject( project: Project, pick: Pick | null = project.current.active ): Promise<ElementDescription> {

	if ( ! pick?.guid ) return structuredClone( NOTHING );
	const found = findEntity( project, pick.guid, pick.modelId ?? null );
	const description: ElementDescription = found ? ( await loadIfcLayer() ).describeElement( found.entity ) : {
		// a click alone has no name until the viewer's element table is read
		entity: { entity_class: pick.type || 'IfcProduct', predefined_type: 'N/A' },
		attributes: pick.name ? [ { key: 'Name', value: pick.name } ] : [],
		relationships: [],
		property_sets: [],
		quantity_sets: [],
	};
	if ( ! description.attributes.some( ( row ) => row.key === 'GlobalId' ) ) description.attributes.unshift( { key: 'GlobalId', value: pick.guid } );
	return description;

}

/** One element in names only, with its GlobalId and the file of its model. */
export interface ObjectSummary extends ElementSummary {
	guid: string;
	/** the file name of its model */
	model: string;
}

/**
 * One element in names only: its class, STEP id, main attributes and the
 * names of its property sets. Without a GlobalId, the active element.
 */
export async function summarizeObject( project: Project, guid?: string ): Promise<ObjectSummary> {

	const target = guid || project.current.active?.guid;
	if ( ! target ) throw bonsaiError( 'NOT_ALLOWED', 'nothing is selected' );
	const found = findEntity( project, target );
	if ( ! found ) throw bonsaiError( 'NOT_FOUND', `${ target } is not in a live IFC file` );
	const model = project.current.models.find( ( item ) => item.id === found.modelId );
	return { guid: target, model: model?.name ?? '', ...( await loadIfcLayer() ).summarizeElement( found.entity ) };

}
