// This file was generated with the assistance of an AI coding tool.
//
// The spatial tree of an IFC file, as Bonsai's spatial panel builds it: the
// spatial parts of the project by elevation then name, and under a
// container its elements by class then name. The elements of a container
// are read when it opens: spatialElements( file, id ).
//
//   node: { id, type, name, guid, isContainer, children }

import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import { getDecomposition, getParts } from '@aeco-dev/ifcopenshell/util/element';
import { getStoreyElevation } from '@aeco-dev/ifcopenshell/util/placement';
import { asString, byIdOrNull } from './values.js';

/** A node of the spatial tree: a site, building, storey, space, or element. */
export interface SpatialNode {
	id: number;
	type: string;
	name: string;
	guid: string;
	/**
	 * true for a spatial element: spatialElements() gives the elements it holds
	 */
	isContainer: boolean;
	children: SpatialNode[];
}

const collator = /* @__PURE__ */ new Intl.Collator( undefined, { numeric: true, sensitivity: 'base' } );

const nameOf = ( entity: EntityInstance ): string => asString( entity.get( 'Name' ) ).trim() || 'Unnamed';

const childrenOf = ( entity: EntityInstance ): EntityInstance[] => [ ...getDecomposition( entity, { isRecursive: false } ) ];

/**
 * Returns true when the entity is a spatial element: an IfcSpatialElement, or
 * an IfcSpatialStructureElement in IFC2X3.
 */
export function isSpatial( entity: EntityInstance ): boolean {

	return entity.isA( entity.file()?.schema() === 'IFC2X3' ? 'IfcSpatialStructureElement' : 'IfcSpatialElement' );

}

function node( entity: EntityInstance, isContainer: boolean, children: SpatialNode[] ): SpatialNode {

	return { id: entity.id(), type: entity.isA(), name: nameOf( entity ), guid: asString( entity.get( 'GlobalId' ) ), isContainer, children };

}

// bonsai.tool.Spatial.load_contained_elements_by_decomposition: by class and
// name; feature elements (openings) are not listed.
function elementNodes( elements: EntityInstance[] ): SpatialNode[] {

	return elements
		.map( ( element ) => ( { element, key: `${ element.isA() }/${ nameOf( element ) }` } ) )
		.sort( ( a, b ) => collator.compare( a.key, b.key ) )
		.map( ( { element } ) => node( element, false, elementNodes( childrenOf( element ).filter( ( child ) => ! child.isA( 'IfcFeatureElement' ) ) ) ) );

}

// bonsai.tool.Spatial.import_spatial_element: the spatial parts of a
// container, by elevation then name.
function containerNode( container: EntityInstance ): SpatialNode {

	const parts = getParts( container )
		.filter( isSpatial )
		.map( ( part ) => ( { part, elevation: getStoreyElevation( part ), name: nameOf( part ) } ) )
		.sort( ( a, b ) => ( a.elevation - b.elevation ) || collator.compare( a.name, b.name ) )
		.map( ( { part } ) => containerNode( part ) );
	return node( container, true, parts );

}

/**
 * The project and its spatial elements (sites, buildings, storeys, spaces),
 * without the elements they hold. spatialElements() gives those.
 */
export function spatialTree( file: File ): SpatialNode[] {

	const [ project ] = file.byType( 'IfcProject' );
	return project ? [ containerNode( project ) ] : [];

}

/**
 * The elements that a spatial container holds. The spatial tree panel reads
 * them when the user opens the row of the container.
 */
export function spatialElements( file: File, containerId: number ): SpatialNode[] {

	const container = byIdOrNull( file, containerId );
	return container ? elementNodes( childrenOf( container ).filter( ( child ) => ! isSpatial( child ) ) ) : [];

}
