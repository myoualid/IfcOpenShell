// This file was generated with the assistance of an AI coding tool.
//
// elementAssemblies (services/ifc.js): the element decomposition the viewer's click /
// Shift-cycle selection uses. Spatial parents never become assemblies.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { elementAssemblies as getElementAssemblies } from '../src/services/ifc.js';

const SUPER = {
	IfcElementAssembly: [ 'IfcElement' ],
	IfcBuildingElementProxy: [ 'IfcElement' ],
	IfcBuildingStorey: [ 'IfcSpatialElement' ],
};

let nextId = 1;
function entity( type, attrs = {} ) {

	const id = nextId ++;
	return {
		...attrs,
		id: () => id,
		get: ( name ) => attrs[ name ],
		isA: ( t ) => t === type || ( SUPER[ type ] ?? [] ).includes( t ),
	};

}

function file( rels ) {

	return { byType: ( type ) => rels.filter( ( rel ) => rel.isA( type ) ) };

}

test( 'a crane with a nested slewing unit becomes a two-level tree', () => {

	const crane = entity( 'IfcElementAssembly', { GlobalId: 'crane' } );
	const mast = entity( 'IfcBuildingElementProxy', { GlobalId: 'mast' } );
	const slew = entity( 'IfcElementAssembly', { GlobalId: 'slew' } );
	const jib = entity( 'IfcBuildingElementProxy', { GlobalId: 'jib' } );
	const storey = entity( 'IfcBuildingStorey', { GlobalId: 'storey' } );
	const rels = [
		entity( 'IfcRelAggregates', { RelatingObject: crane, RelatedObjects: [ mast, slew ] } ),
		entity( 'IfcRelNests', { RelatingObject: slew, RelatedObjects: [ jib ] } ),
		entity( 'IfcRelAggregates', { RelatingObject: storey, RelatedObjects: [ crane ] } ),
	];

	assert.deepEqual( getElementAssemblies( file( rels ) ), [
		{ objects: [ 'crane', 'mast' ], children: [ { objects: [ 'slew', 'jib' ], children: [] } ] },
	] );

} );

test( 'a file without element decomposition has no assemblies', () => {

	assert.deepEqual( getElementAssemblies( file( [] ) ), [] );
	assert.deepEqual( getElementAssemblies( null ), [] );

} );
