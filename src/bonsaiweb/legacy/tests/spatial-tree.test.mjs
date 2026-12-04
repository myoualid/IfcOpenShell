// This file was generated with the assistance of an AI coding tool.
//
// The rows of the spatial panel (src/modules/spatial/tree.js), without a DOM.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { assignObjectIds, findNode, hiddenCount, modelNode, navigationRoot, pathToNode } from '../src/modules/spatial/tree.js';

const decomposition = [ {
	id: 1, name: 'Site', type: 'IfcSite', guid: 'g-site', isContainer: true, children: [ {
		id: 2, name: 'Building', type: 'IfcBuilding', guid: 'g-bldg', isContainer: true, children: [
			{ id: 3, name: 'Wall', type: 'IfcWall', guid: 'g-wall', children: [] },
			{ id: 4, name: 'Slab', type: 'IfcSlab', guid: 'g-slab', children: [] },
		],
	} ],
} ];

describe( 'spatial rows', () => {

	it( 'a model row holds its decomposition, and says when it has none yet', () => {

		const root = modelNode( 7, 'A.ifc', decomposition );
		assert.equal( root.nodeId, 'model:7' );
		assert.equal( root.children[ 0 ].nodeId, 'spatial:7:1' );
		assert.equal( root.children[ 0 ].children[ 0 ].children[ 1 ].ifcType, 'IfcSlab' );
		assert.equal( modelNode( 8, 'B.ifc', [] ).subtitle, 'Waiting for live IFC…' );

	} );

	it( 'one model is the first screen; several share a Models row', () => {

		const a = modelNode( 1, 'A', [] );
		const b = modelNode( 2, 'B', [] );
		assert.equal( navigationRoot( [ a ] ), a );
		assert.deepEqual( navigationRoot( [ a, b ] ).children, [ a, b ] );

	} );

	it( 'finds a row, and the path down to it', () => {

		const root = modelNode( 7, 'A.ifc', decomposition );
		assert.equal( findNode( [ root ], ( row ) => row.guid === 'g-wall' ).label, 'Wall' );
		assert.equal( findNode( [ root ], ( row ) => row.guid === 'nope' ), null );
		assert.deepEqual( pathToNode( root, 'spatial:7:3' ).map( ( row ) => row.label ), [ 'A.ifc', 'Site', 'Building', 'Wall' ] );
		assert.equal( pathToNode( root, 'spatial:7:99' ), null );

	} );

	it( 'a row knows its own object and every object under it', () => {

		const root = modelNode( 7, 'A.ifc', decomposition );
		const ids = assignObjectIds( root, new Map( [ [ 'g-wall', 10 ], [ 'g-slab', 11 ], [ 'g-bldg', 12 ] ] ) );
		assert.deepEqual( ids.sort(), [ 10, 11, 12 ] );
		const building = root.children[ 0 ].children[ 0 ];
		assert.equal( building.objectId, 12 );
		assert.equal( root.children[ 0 ].objectId, undefined );
		assert.equal( hiddenCount( building.objectIds, new Set( [ 10, 99 ] ) ), 1 );

	} );

} );
