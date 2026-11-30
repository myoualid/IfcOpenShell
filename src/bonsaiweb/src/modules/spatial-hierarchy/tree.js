// This file was generated with the assistance of an AI coding tool.

// The spatial tree of a live IFC file, as Bonsai's spatial panel builds it
// (bonsai.tool.Spatial): the project's spatial parts by elevation then name,
// and under each, its elements by class then name. Elements load when a
// container is first opened.
//
//   const roots = spatialTree( file );          // [ node ]
//   ensureElementChildren( node );              // fills in the elements
//
//   node: { id, type, name, guid, isContainer, children }

import { getDecomposition, getParts } from 'ifcopenshell/util/element';
import { getStoreyElevation } from 'ifcopenshell/util/placement';

const collator = new Intl.Collator( undefined, { numeric: true, sensitivity: 'base' } );

// bonsai.tool.Root.get_spatial_element_class
function isSpatialElement( entity ) {

	return entity.isA( entity.file().schema() === 'IFC2X3' ? 'IfcSpatialStructureElement' : 'IfcSpatialElement' );

}

function nameOf( entity ) {

	const name = entity.Name;
	return typeof name === 'string' && name.trim() ? name.trim() : 'Unnamed';

}

function treeNode( entity, isContainer, children ) {

	const guid = entity.attributes().includes( 'GlobalId' ) ? entity.GlobalId : '';
	return { id: entity.id(), type: entity.isA(), name: nameOf( entity ), guid: guid ?? '', isContainer, children };

}

const children = ( entity ) => [ ...getDecomposition( entity, { isRecursive: false } ) ];

// bonsai.tool.Spatial.load_contained_elements_by_decomposition: sorted by
// class and name; feature elements (openings) are not listed.
function elementNodes( elements ) {

	return elements
		.map( ( element ) => ( { element, key: `${ element.isA() }/${ nameOf( element ) }` } ) )
		.sort( ( a, b ) => collator.compare( a.key, b.key ) )
		.map( ( { element } ) => treeNode( element, false, elementNodes(
			children( element ).filter( ( child ) => ! child.isA( 'IfcFeatureElement' ) ),
		) ) );

}

// bonsai.tool.Spatial.import_spatial_element: the spatial parts of a
// container, by elevation then name. Its elements wait for
// ensureElementChildren.
function containerNode( container ) {

	const parts = getParts( container )
		.filter( isSpatialElement )
		.map( ( part ) => ( { part, elevation: getStoreyElevation( part ), name: nameOf( part ) } ) )
		.sort( ( a, b ) => ( a.elevation - b.elevation ) || collator.compare( a.name, b.name ) )
		.map( ( { part } ) => containerNode( part ) );
	const node = treeNode( container, true, parts );
	node._lazySource = container;
	return node;

}

// Adds a container's elements to its children, once. Returns the children.
export function ensureElementChildren( node ) {

	if ( ! node?._lazySource ) return node?.children ?? [];
	const source = node._lazySource;
	node._lazySource = null;
	node.children = [ ...( node.children ?? [] ), ...elementNodes( children( source ).filter( ( child ) => ! isSpatialElement( child ) ) ) ];
	return node.children;

}

export function spatialTree( file ) {

	const [ project ] = file?.byType?.( 'IfcProject' ) ?? [];
	return project ? [ containerNode( project ) ] : [];

}
