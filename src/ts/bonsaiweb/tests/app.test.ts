// This file was generated with the assistance of an AI coding tool.

import { expect, it } from 'vitest';
import { effect } from '../src/core/signal.js';
import { features } from '../src/features.js';
import { properties } from '../src/features/properties/index.js';
import { readShapes } from '../src/model/shapes.js';
import { drawWall, show, startApp } from './helper.js';

async function start( all = features ) {

	const given = await startApp( { all } );
	const { app } = given;
	return { ...given, drawOne( y = 0 ) {

		if ( ! app.press( '1' ) ) return;
		app.point( { type: 'click', at: [ 0, y ] } );
		app.point( { type: 'click', at: [ 5, y ] } );
		app.press( 'Escape' );

	} };

}

it( 'draws a wall with a key and two clicks, without a page', async () => {

	const { app, session, count, drawOne } = await start();
	drawOne();
	expect( [ count( 'IfcWall' ), session.steps, app.tool.value ] ).toEqual( [ 1, [ 'Add a wall' ], null ] );
	app.press( 'Ctrl+z' );
	expect( [ count( 'IfcWall' ), session.steps, session.undone ] ).toEqual( [ 0, [], [ 'Add a wall' ] ] );
	app.press( 'Ctrl+y' );
	expect( count( 'IfcWall' ) ).toBe( 1 );

} );
it( 'draws a slab, a column, a beam, and a door and a window in a wall, with clicks', async () => {

	const { app, file, session, count, drawOne } = await start();
	drawOne();
	const [ { GlobalId: wall } ] = file.byType( 'IfcWall' );
	app.press( '2' );
	for ( const at of [ [ 0, 0 ], [ 5, 0 ], [ 5, 4 ], [ 0, 4 ], [ 0.1, 0.1 ] ] as const ) app.point( { type: 'click', at } );
	app.press( '5' );
	app.point( { type: 'click', at: [ 1, 1 ] } );
	app.press( '6' );
	for ( const at of [ [ 0, 2 ], [ 5, 2 ] ] as const ) app.point( { type: 'click', at } );
	for ( const [ key, x ] of [ [ '3', 1.5 ], [ '4', 3.5 ] ] as const ) {

		app.press( key );
		app.point( { type: 'click', at: [ 9, 9 ], on: { id: wall, at: [ x, 0 ] } } );

	}

	expect( [ 'IfcSlab', 'IfcColumn', 'IfcBeam', 'IfcDoor', 'IfcWindow' ].map( count ) ).toEqual( [ 1, 1, 1, 1, 1 ] );
	const [ slab ] = readShapes( file, [ file.byType( 'IfcSlab' )[ 0 ].GlobalId ] );
	expect( Math.max( ...slab.verts ) - Math.min( ...slab.verts ) ).toBeCloseTo( 5 );
	expect( () => app.point( { type: 'click', at: [ 9, 9 ], on: null } ) ).toThrow( 'Click a wall' );
	expect( session.steps ).toHaveLength( 6 );

} );
it( 'ignores clicks when no tool is on', async () => {

	const { app, count } = await start();
	for ( const x of [ 0, 5 ] ) app.point( { type: 'click', at: [ x, 0 ] } );
	expect( count( 'IfcWall' ) ).toBe( 0 );

} );
it( 'says what to draw again after an edit, an undo and a redo', async () => {

	const { file, session, drawOne } = await start();
	const drawn: number[] = [];
	effect( () => { drawn.push( readShapes( file, session.change.value ).length ); } );
	drawOne();
	session.undo();
	session.redo();
	expect( drawn ).toEqual( [ 0, 1, 0, 1 ] );

} );
it( 'agrees with the file when the oldest steps are dropped', async () => {

	const { file, app, session, storey, count } = await start();
	for ( let i = 0; i < 66; i ++ ) session.edit( 'Add a wall', ( file ) => drawWall( file, file.byGuid( storey ), [ 0, 0 ], [ 5, 0 ] ) );
	expect( session.steps ).toHaveLength( file.historySize );
	while ( app.press( 'Ctrl+z' ) );
	expect( [ count( 'IfcWall' ), session.steps ] ).toEqual( [ 2, [] ] );

} );
it( 'shows the elements and the properties as plain data, and none for what undo took away', async () => {

	const { file, app, session, storey, drawOne } = await start();
	drawOne();
	const { GlobalId } = file.byType( 'IfcWall' )[ 0 ];
	const [ { set: { items: [ project ] } } ] = show( app, 'elements' ).blocks as any;
	expect( project ).toMatchObject( { label: 'Project', children: [ { id: storey, note: '1', children: [ { id: GlobalId, label: 'Wall 200', children: [] } ] } ] } );
	expect( structuredClone( project ) ).toEqual( project );
	session.selection.value = [ GlobalId ];
	for ( const value of [ 'red', 'blue' ] ) app.run( 'set-property', { id: GlobalId, set: 'Pset_Test', name: 'Colour', value } );
	expect( show( app, 'properties' ).fields.set.fields.at( - 1 ) ).toMatchObject( { group: 'Pset_Test', label: 'Colour', value: 'blue', kind: 'text' } );
	show( app, 'properties' ).fields.onChange( { id: 'name', value: 'North' } );
	expect( file.byGuid( GlobalId ).Name ).toBe( 'North' );
	while ( app.press( 'Ctrl+z' ) );
	expect( show( app, 'properties' ).blocks ).toMatchObject( [ { tag: 'p' } ] );

} );
it( 'works without a feature that is taken out', async () => {

	const { app, drawOne, count } = await start( features.filter( ( feature ) => feature !== properties && ! feature.actions?.some( ( { id } ) => id === 'wall' ) ) );
	drawOne();
	expect( [ count( 'IfcWall' ), app.actions.some( ( { id } ) => id === 'wall' ) ] ).toEqual( [ 0, false ] );

} );
it( 'saves the file, and knows when that was', async () => {

	const kept: string[] = [];
	const { app, session } = await startApp( { give: ( name, data ) => { kept.push( name, String( data ) ); } } );
	expect( session.unsaved ).toBe( false );
	app.run( 'add-wall', { from: [ 0, 0 ], to: [ 5, 0 ] } );
	expect( session.unsaved ).toBe( true );
	await app.run( 'save' );
	expect( [ session.unsaved, kept[ 0 ], kept[ 1 ].includes( 'IFCWALL(' ) ] ).toEqual( [ false, 'Untitled.ifc', true ] );
	app.run( 'undo' );
	expect( session.unsaved ).toBe( true );

} );
it( 'opens another file, and asks first when there are changes', async () => {

	let agrees = false;
	const { app, file } = await startApp( { agree: async () => agrees, ask: async () => ( { name: 'other.ifc', bytes: new TextEncoder().encode( file.toString() ) } ) } );
	app.run( 'add-wall', { from: [ 0, 0 ], to: [ 5, 0 ] } );
	const { session } = app;
	await app.run( 'open' );
	expect( app.session ).toBe( session );
	agrees = true;
	await app.run( 'open' );
	expect( [ app.session.name, app.session.file.byType( 'IfcWall' ).length, app.session.steps, app.busy.value ] ).toEqual( [ 'other.ifc', 1, [], '' ] );
	app.run( 'add-wall', { from: [ 0, 2 ], to: [ 5, 2 ] } );
	expect( app.session.file.byType( 'IfcWall' ) ).toHaveLength( 2 );
	await app.run( 'new' );
	expect( app.session.file.byType( 'IfcElement' ) ).toHaveLength( 0 );

} );
