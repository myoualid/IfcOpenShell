// This file was generated with the assistance of an AI coding tool.

import { describe, expect, it } from 'vitest';
import { open } from '../src/files/open.js';
import { readFileSync } from 'node:fs';
import { changedElements, edit } from '../src/core/history.js';
import { readShapes } from '../src/model/shapes.js';
import { editObjectPlacement } from 'ifcopenshell/api/geometry';
import { createEntity, removeProduct } from 'ifcopenshell/api/root';
import { getContainer } from 'ifcopenshell/util/element';
import { getPlacement } from 'ifcopenshell/util/placement';
import { blankFile, drawWall } from './helper.js';

const start = async () => { const { file, storey } = await blankFile(); return { file, storey: file.byGuid( storey ) }; };

describe( 'history', () => {

	it( 'makes any code one step, and gives what it returns', async () => {

		const { file, storey } = await start();
		const wall = edit( file, () => {

			const wall = createEntity( file, { ifcClass: 'IfcWall' } );
			( wall as any ).Name = 'By hand';
			return wall;

		} );
		expect( wall.Name ).toBe( 'By hand' );
		expect( file.history ).toHaveLength( 1 );
		expect( changedElements( file.history[ 0 ] ) ).toEqual( [ wall.GlobalId ] );

	} );
	it( 'leaves no trace of an edit that fails', async () => {

		const { file, storey } = await start();
		expect( () => edit( file, () => {

			drawWall( file, storey, [ 0, 0 ], [ 5, 0 ] );
			drawWall( file, storey, [ 0, 0 ], [ 0, 0 ] );

		} ) ).toThrow( '10 mm long' );
		expect( file.byType( 'IfcWall' ) ).toHaveLength( 0 );
		expect( file.history ).toHaveLength( 0 );

	} );
	it( 'keeps an edit inside an edit in the outer step', async () => {

		const { file, storey } = await start();
		edit( file, () => {

			edit( file, () => drawWall( file, storey, [ 0, 0 ], [ 5, 0 ] ) );
			edit( file, () => drawWall( file, storey, [ 0, 0 ], [ 0, 5 ] ) );

		} );
		expect( file.history ).toHaveLength( 1 );
		file.undo();
		expect( file.byType( 'IfcWall' ) ).toHaveLength( 0 );

	} );
	it( 'makes no step when nothing changed', async () => {

		const { file } = await start();
		edit( file, () => 1 );
		expect( file.history ).toHaveLength( 0 );

	} );
	it( 'gives the same elements after an undo', async () => {

		const { file, storey } = await start();
		const wall = drawWall( file, storey, [ 0, 0 ], [ 5, 0 ] );
		edit( file, () => removeProduct( file, wall ) );
		const [ step ] = file.history;
		const guids = changedElements( step );
		expect( guids ).toHaveLength( 1 );
		file.undo();
		expect( changedElements( step ) ).toEqual( guids );
		expect( readShapes( file, guids ) ).toHaveLength( 1 );

	} );

} );
it( 'opens the bytes of a file, and says no to others', async () => {

	expect( ( await open( new Uint8Array( readFileSync( '../ifcopenshell-js/tests/toolkit/files/window_wall.ifc' ) ) ) ).byType( 'IfcElement' ) ).not.toHaveLength( 0 );
	await expect( open( new TextEncoder().encode( 'hello' ) ) ).rejects.toThrow( 'not an IFC file' );

} );
