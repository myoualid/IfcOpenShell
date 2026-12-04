// This file was generated with the assistance of an AI coding tool.

// Spatial: the spatial tree of an IFC file, as Bonsai's spatial panel builds it
// (bonsai.tool.Spatial). The project's spatial parts by elevation then name,
// and under each, its elements by class then name. A container's elements
// are added when it is first opened.
//
//   const [ project ] = Spatial.tree( file );
//   Spatial.expand( node );        // adds its elements, once
//
//   node: { id, type, name, guid, isContainer, children }

import { getDecomposition, getParts } from 'ifcopenshell/util/element';
import { getStoreyElevation } from 'ifcopenshell/util/placement';
import { Tool } from '../core/tool.js';

const collator = new Intl.Collator( undefined, { numeric: true, sensitivity: 'base' } );

export class Spatial extends Tool {

	// bonsai.tool.Root.get_spatial_element_class
	static isSpatial( entity ) {

		return entity.isA( entity.file().schema() === 'IFC2X3' ? 'IfcSpatialStructureElement' : 'IfcSpatialElement' );

	}

	static tree( file ) {

		const [ project ] = file.byType( 'IfcProject' );
		return project ? [ containerNode( project ) ] : [];

	}

	// Adds a container's elements to its children, once. Returns the children.
	static expand( node ) {

		if ( ! node._lazySource ) return node.children;
		const source = node._lazySource;
		node._lazySource = null;
		node.children = [ ...node.children, ...elementNodes( children( source ).filter( ( child ) => ! Spatial.isSpatial( child ) ) ) ];
		return node.children;

	}

}

const nameOf = ( entity ) => entity.Name?.trim() || 'Unnamed';
const children = ( entity ) => [ ...getDecomposition( entity, { isRecursive: false } ) ];

function treeNode( entity, isContainer, nodes ) {

	return { id: entity.id(), type: entity.isA(), name: nameOf( entity ), guid: entity.GlobalId ?? '', isContainer, children: nodes };

}

// bonsai.tool.Spatial.load_contained_elements_by_decomposition: by class and
// name; feature elements (openings) are not listed.
function elementNodes( elements ) {

	return elements
		.map( ( element ) => ( { element, key: `${ element.isA() }/${ nameOf( element ) }` } ) )
		.sort( ( a, b ) => collator.compare( a.key, b.key ) )
		.map( ( { element } ) => treeNode( element, false, elementNodes( children( element ).filter( ( child ) => ! child.isA( 'IfcFeatureElement' ) ) ) ) );

}

// bonsai.tool.Spatial.import_spatial_element: the spatial parts of a
// container, by elevation then name. Its elements wait for Spatial.expand.
function containerNode( container ) {

	const parts = getParts( container )
		.filter( Spatial.isSpatial )
		.map( ( part ) => ( { part, elevation: getStoreyElevation( part ), name: nameOf( part ) } ) )
		.sort( ( a, b ) => ( a.elevation - b.elevation ) || collator.compare( a.name, b.name ) )
		.map( ( { part } ) => containerNode( part ) );
	const node = treeNode( container, true, parts );
	node._lazySource = container;
	return node;

}
