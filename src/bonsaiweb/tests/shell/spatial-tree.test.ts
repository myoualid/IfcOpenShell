// This file was generated with the assistance of an AI coding tool.
//
// The rows of the Spatial panel: a model and its decomposition, the
// objects under each row, and finding a row.

import { expect, it } from 'vitest';
import type { SpatialNode } from '../../src/ifc/index.js';
import { assignObjectIds, findRow, hiddenCount, modelRow, navigationRoot, pathToRow } from '../../src/shell/panels/spatial-tree.js';

const node = ( id: number, type: string, guid: string, children: SpatialNode[] = [], isContainer = false ): SpatialNode => ( { id, type, name: `${ type } ${ id }`, guid, isContainer, children } );

const tree = [ node( 1, 'IfcProject', 'P', [ node( 2, 'IfcBuildingStorey', 'S', [ node( 3, 'IfcWall', 'W' ), node( 4, 'IfcWindow', 'N' ) ], true ) ], true ) ];

it( 'gives each row the viewer objects under it', () => {

	const root = modelRow( 'm1', 'House', tree );
	expect( root.nodeId ).toBe( 'model:m1' );
	const storey = findRow( [ root ], ( row ) => row.guid === 'S' )!;
	expect( storey ).toMatchObject( { nodeId: 'spatial:m1:2', subtitle: 'IfcBuildingStorey', lazy: true, modelId: 'm1' } );
	expect( assignObjectIds( root, new Map( [[ 'W', 10 ], [ 'N', 11 ]] ) ) ).toEqual( [ 10, 11 ] );
	expect( storey.objectIds ).toEqual( [ 10, 11 ] );
	expect( findRow( [ root ], ( row ) => row.guid === 'W' )?.objectId ).toBe( 10 );
	expect( hiddenCount( storey.objectIds!, new Set( [ 11, 12 ] ) ) ).toBe( 1 );

} );

it( 'finds the path to a row, and starts the list on the one model or on the models', () => {

	const root = modelRow( 'm1', 'House', tree );
	expect( pathToRow( root, 'spatial:m1:3' )?.map( ( row ) => row.nodeId ) ).toEqual( [ 'model:m1', 'spatial:m1:1', 'spatial:m1:2', 'spatial:m1:3' ] );
	expect( pathToRow( root, 'nothing' ) ).toBe( null );
	expect( navigationRoot( [ root ] ) ).toBe( root );
	expect( navigationRoot( [ root, modelRow( 'm2', 'Site', [] ) ] ) ).toMatchObject( { kind: 'models', children: [ { nodeId: 'model:m1' }, { subtitle: 'Waiting for live IFC…' } ] } );

} );
