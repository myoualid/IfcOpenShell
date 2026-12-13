// This file was generated with the assistance of an AI coding tool.
//
// The example house of Bonsai Web Model, made in Node on a blank file and
// read back after a new open of the file.

import { expect, it } from 'vitest';
import { exampleHouse } from '../../apps/model/src/example.js';
import { loadAuthoring } from '../../src/author/author.js';
import { blankIfc } from '../../src/ifc/file.js';
import { openIfc } from '../../src/ifc/layer.js';

it( 'makes the example house from the starter library', async () => {

	const author = await loadAuthoring();
	const file = await blankIfc( 'House' );
	exampleHouse( author, file );
	const read = await openIfc( new TextEncoder().encode( file.toString() ), 'house.ifc' );
	const count = ( ifcClass: string ): number => read.byType( ifcClass ).length;
	expect( [ count( 'IfcWall' ), count( 'IfcDoor' ), count( 'IfcWindow' ), count( 'IfcSlab' ), count( 'IfcColumn' ), count( 'IfcBeam' ), count( 'IfcOpeningElement' ) ] ).toEqual( [ 5, 2, 6, 1, 2, 1, 8 ] );
	expect( author.readStoreys( read ).map( ( item ) => item.name ) ).toEqual( [ 'Ground Floor', 'First Floor' ] );
	expect( author.readTypes( read ).map( ( item ) => [ item.name, item.count ] ) ).toEqual( [
		[ 'IPE 200', 1 ],
		[ 'SHS 150', 2 ],
		[ 'Front door 1000', 1 ],
		[ 'Internal door 800', 1 ],
		[ 'Concrete slab 250', 1 ],
		[ 'Cavity wall 300', 4 ],
		[ 'Stud partition 100', 1 ],
		[ 'Window 1200', 6 ],
	] );
	// the axes meet at the corners, and the partition runs from the axis of the front wall to the axis of the back wall
	const front = read.byType( 'IfcWall' ).map( ( wall ) => author.readElement( read, wall.get( 'GlobalId' ) as string ) ).find( ( wall ) => wall.start![ 1 ] === 0 && wall.end![ 1 ] === 0 )!;
	expect( [ front.start, front.end ] ).toEqual( [[ 0, 0 ], [ 9, 0 ]] );
	const partition = read.byType( 'IfcWall' ).map( ( wall ) => author.readElement( read, wall.get( 'GlobalId' ) as string ) ).find( ( wall ) => wall.name === 'Stud partition 100' )!;
	expect( [ partition.start, partition.end ] ).toEqual( [[ 5.5, 0 ], [ 5.5, 6 ]] );
	// four L joins at the corners and two T joins of the partition
	expect( read.byType( 'IfcRelConnectsPathElements' ).map( ( item ) => item.get( 'RelatedConnectionType' ) ).filter( ( type ) => type === 'ATPATH' ) ).toHaveLength( 2 );
	expect( count( 'IfcRelConnectsPathElements' ) ).toBe( 6 );

} );
