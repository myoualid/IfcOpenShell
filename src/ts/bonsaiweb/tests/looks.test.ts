// This file was generated with the assistance of an AI coding tool.

import { beforeAll, expect, it } from 'vitest';
import * as context from 'ifcopenshell/api/context';
import { getRepresentation } from 'ifcopenshell/util/representation';
import { addFilling, addType, setOpening } from 'ifcopenshell/toolkit/model';
import { getType } from 'ifcopenshell/util/element';
import type { File } from 'ifcopenshell/core';
import { load } from '../src/files/open.js';
import { kernel, readShapes, type Look } from '../src/model/shapes.js';
import { createSession } from '../src/core/session.js';
import { blankFile, drawWall, putDoor } from './helper.js';

beforeAll( async () => {

	await load( [ 'kernel', 'opencascade' ] ); // only this one makes lines
	kernel.name = 'opencascade';

} );
function withPlan( file: File ) {

	const parent = context.addContext( file, { contextType: 'Plan' } );
	context.addContext( file, { contextType: 'Plan', contextIdentifier: 'Body', targetView: 'PLAN_VIEW', parent } );

}
const kinds = ( file: File, guids: string[], look: Look ) => Object.fromEntries( readShapes( file, guids, look ).map( ( { type, faces, edges, verts } ) => {

	const z = [ ...verts ].filter( ( _, i ) => i % 3 === 2 );
	return [ type, { faces: faces.length / 3, edges: edges.length / 2, high: Math.round( ( Math.max( ...z ) - Math.min( ...z ) ) * 100 ) / 100 } ];

} ) );

it( 'one door has two shapes, and the view says which one it wants', async () => {

	const { file, storey } = await blankFile();
	withPlan( file );
	const wall = drawWall( file, file.byGuid( storey ), [ 0, 0 ], [ 5, 0 ] );
	const door = putDoor( file, wall );
	const guids = [ wall.GlobalId, door.GlobalId ];
	const [ solid, plan ] = [ kinds( file, guids, '3D' ), kinds( file, guids, 'plan' ) ];
	expect( solid.IfcDoor.high ).toBeGreaterThan( 2 );
	expect( plan.IfcDoor ).toMatchObject( { faces: 0, high: 0 } );
	expect( plan.IfcDoor.edges ).toBeGreaterThan( 4 );
	expect( plan.IfcWall ).toEqual( solid.IfcWall ); // it has no plan of its own, so its body stands in

} );
it( 'an opening is a hole, and never a body', async () => {

	const { file, storey } = await blankFile();
	const wall = drawWall( file, file.byGuid( storey ), [ 0, 0 ], [ 5, 0 ] );
	putDoor( file, wall );
	expect( readShapes( file, file.byType( 'IfcProduct' ).map( ( product ) => product.GlobalId ) ).map( ( { type } ) => type ).sort() ).toEqual( [ 'IfcDoor', 'IfcWall' ] );

} );
it( 'a file without a plan context gets no plan', async () => {

	const { file, storey } = await blankFile();
	const wall = drawWall( file, file.byGuid( storey ), [ 0, 0 ], [ 5, 0 ] );
	expect( putDoor( file, wall ).Representation.Representations ).toHaveLength( 1 );

} );
it( 'one edit changes both, and one undo takes both back', async () => {

	const { file, storey } = await blankFile();
	withPlan( file );
	const wall = drawWall( file, file.byGuid( storey ), [ 0, 0 ], [ 5, 0 ] );
	const door = putDoor( file, wall );
	const guid = door.GlobalId;
	const width = ( look: Look ) => { const x = [ ...readShapes( file, [ guid ], look )[ 0 ].verts ].filter( ( _, i ) => i % 3 === 0 ); return Math.round( ( Math.max( ...x ) - Math.min( ...x ) ) * 100 ) / 100; };
	const before = [ width( '3D' ), width( 'plan' ) ];
	const session = createSession( file, 'x.ifc' );
	session.edit( 'Wider doors', () => setOpening( file, getType( door )!, { width: 1.2 } as any ) );
	const after = [ width( '3D' ), width( 'plan' ) ];
	expect( session.change.value ).toContain( guid );
	expect( after[ 0 ] - before[ 0 ] ).toBeCloseTo( 0.3 );
	expect( after[ 1 ] - before[ 1 ] ).toBeCloseTo( 0.3 );
	session.undo();
	expect( [ width( '3D' ), width( 'plan' ) ] ).toEqual( before );
	expect( getRepresentation( file.byGuid( guid ), 'Plan', { subcontext: 'Body', targetView: 'PLAN_VIEW' } ) ).toBeTruthy();

} );
it( 'windows and sliding doors have a plan too', async () => {

	const { file, storey } = await blankFile();
	withPlan( file );
	const wall = drawWall( file, file.byGuid( storey ), [ 0, 0 ], [ 9, 0 ] );
	const kindsOf = [ [ 'IfcWindowType', 'SINGLE_PANEL' ], [ 'IfcWindowType', 'DOUBLE_PANEL_VERTICAL' ], [ 'IfcDoorType', 'SLIDING_TO_LEFT' ], [ 'IfcDoorType', 'DOUBLE_DOOR_SINGLE_SWING' ] ];
	kindsOf.forEach( ( [ ifcClass, operation ], i ) => {

		const type = addType( file, { ifcClass, name: operation, opening: { width: 1.2, height: 1.2, operation } } as any );
		const { GlobalId } = addFilling( file, { type, wall, offset: 0.5 + 2 * i } );
		const [ solid, plan ] = [ '3D', 'plan' ].map( ( look ) => readShapes( file, [ GlobalId ], look as Look ) );
		expect( [ operation, solid.length, solid[ 0 ].faces.length > 0, plan.length, plan[ 0 ].faces.length, plan[ 0 ].edges.length > 4 ] ).toEqual( [ operation, 1, true, 1, 0, true ] );

	} );

} );
it( 'a file with one context only shows its bodies in both looks', async () => {

	const { file, storey } = await blankFile();
	const wall = drawWall( file, file.byGuid( storey ), [ 0, 0 ], [ 5, 0 ] );
	const [ model ] = file.byType( 'IfcGeometricRepresentationContext' ).filter( ( item ) => ! item.isA( 'IfcGeometricRepresentationSubContext' ) && item.ContextType === 'Model' );
	for ( const representation of wall.Representation.Representations ) if ( representation.RepresentationIdentifier === 'Body' ) representation.set( 'ContextOfItems', model );
	expect( readShapes( file, [ wall.GlobalId ], '3D' )[ 0 ]?.faces.length ).toBeGreaterThan( 0 );
	expect( readShapes( file, [ wall.GlobalId ], 'plan' )[ 0 ]?.faces.length ).toBeGreaterThan( 0 );

} );
