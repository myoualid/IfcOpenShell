// This file was generated with the assistance of an AI coding tool.

import { expect } from 'vitest';
import { addType, addWall } from 'ifcopenshell/toolkit/model';
import { createEntity } from 'ifcopenshell/api/root';
import { blankIfc, it } from './_helper';

it( 'refuses a wall without a length or without layers, before it writes anything', async () => {

	const file = await blankIfc();
	const type = addType( file, { ifcClass: 'IfcWallType', name: 'Wall 200', layers: [ { material: 'Concrete', thickness: 0.2 } ] } );
	const bare = createEntity( file, { ifcClass: 'IfcWallType', name: 'Bare' } );
	const before = file.toString();
	expect( () => addWall( file, { type, start: [ 0, 0 ], end: [ 0, 0 ] } ) ).toThrow( 'a wall is 10 mm long at least' );
	expect( () => addWall( file, { type: bare, start: [ 0, 0 ], end: [ 5, 0 ] } ) ).toThrow( 'the type of the wall has no layers' );
	expect( file.toString() ).toBe( before );

} );
