// This file was generated with the assistance of an AI coding tool.

import { expect, it } from 'vitest';
import { toolsOf } from '../src/ai/tools.js';
import { startApp } from './helper.js';

it( 'draws a room with a door from a script, as one step of undo', async () => {

	const { app, session, count } = await startApp();
	const corners = [ [ 0, 0 ], [ 5, 0 ], [ 5, 4 ], [ 0, 4 ] ];
	session.edit( 'Draw a room', () => {

		const [ south ] = corners.map( ( from, i ) => app.run( 'add-wall', { from, to: corners[ ( i + 1 ) % 4 ] } ) );
		app.run( 'add-door', { wall: south, offset: 1 } );

	} );
	expect( [ count( 'IfcWall' ), count( 'IfcDoor' ), session.steps ] ).toEqual( [ 4, 1, [ 'Draw a room' ] ] );
	app.run( 'undo' );
	expect( [ count( 'IfcWall' ), count( 'IfcDoor' ), session.steps ] ).toEqual( [ 0, 0, [] ] );

} );
it( 'makes the same wall from two clicks and from a script', async () => {

	const [ clicked, scripted ] = [ await startApp(), await startApp() ];
	clicked.app.press( '1' );
	for ( const at of [ [ 1, 2 ], [ 6, 2 ] ] as [ number, number ][] ) clicked.app.point( { type: 'click', at } );
	scripted.app.run( 'add-wall', { from: [ 1, 2 ], to: [ 6, 2 ] } );
	const plain = ( { file }: typeof clicked ) => file.toString().split( '\n' ).filter( ( line ) => line.startsWith( '#' ) ).map( ( line ) => line.replace( /'[0-9A-Za-z_$]{22}'/g, 'ID' ).replace( /\d{10}/g, 'TIME' ) );
	expect( plain( scripted ) ).toEqual( plain( clicked ) );

} );
it( 'gives an AI its actions as tools, and takes one request back at once', async () => {

	const { app, session, count } = await startApp();
	const call = ( request: string ) => { const tools = toolsOf( app, request ); return ( name: string, input?: object ) => tools.find( ( tool ) => tool.name === name )!.execute( JSON.parse( JSON.stringify( input ?? {} ) ) ); };
	app.run( 'add-wall', { from: [ 0, 9 ], to: [ 5, 9 ] } );
	const first = call( 'Draw a wall with a door' );
	const wall = await first( 'add-wall', { from: [ 0, 0 ], to: [ 5, 0 ] } );
	await first( 'add-door', { wall, offset: 1 } );
	const [ project ] = await first( 'read-model' ) as any;
	expect( project.children[ 0 ].children ).toHaveLength( 3 );
	expect( session.steps ).toEqual( [ 'Add a wall', 'Draw a wall with a door' ] );
	app.press( 'Ctrl+z' );
	expect( [ count( 'IfcWall' ), count( 'IfcDoor' ), session.steps, session.undone ] ).toEqual( [ 1, 0, [ 'Add a wall' ], [ 'Draw a wall with a door' ] ] );
	expect( session.change.value.length ).toBeGreaterThanOrEqual( 2 );
	app.press( 'Ctrl+y' );
	expect( [ count( 'IfcWall' ), count( 'IfcDoor' ), session.steps, session.undone ] ).toEqual( [ 2, 1, [ 'Add a wall', 'Draw a wall with a door' ], [] ] );

} );
it( 'says what is wrong with an input, and leaves the file as it was', async () => {

	const { app, file, session } = await startApp();
	const before = file.toString();
	for ( const [ id, input, words ] of [
		[ 'add-wall', { from: [ 0, 0 ] }, '"to" is undefined, but it has to be: Where it ends, as [ x, y ] in metres' ],
		[ 'add-wall', { from: [ 0, 0 ], to: [ 5, '0' ] }, '"to" is [5,"0"]' ],
		[ 'add-wall', { from: [ 0, 0 ], to: [ 5, 0 ], colour: 'red' }, 'there is no "colour" here, only: from, to, height' ],
		[ 'add-wall', { from: [ 0, 0 ], to: [ 0, 0 ] }, 'a wall is 10 mm long at least' ],
		[ 'add-door', { wall: 'nothing', offset: 1 }, 'there is no element with the id "nothing"' ],
		[ 'add-roof', {}, 'there is no action "add-roof"' ],
	] as const ) expect( () => app.run( id, input as any ), id ).toThrow( words );
	expect( [ file.toString(), session.steps ] ).toEqual( [ before, [] ] );

} );
it( 'offers an AI only what says what it does', async () => {

	const { app } = await startApp();
	const tools = toolsOf( app, 'x' );
	expect( tools.map( ( { name } ) => name ).sort() ).toEqual( [
		'add-beam', 'add-column', 'add-cost-item', 'add-door', 'add-empty-model', 'add-issue', 'add-resource', 'add-slab', 'add-storey', 'add-task', 'add-wall', 'add-window',
		'calculate-quantities', 'check-links', 'comment-issue', 'delete', 'delete-cost-item', 'delete-resource', 'delete-task', 'detect-clashes', 'edit-cost-item', 'edit-resource', 'edit-task',
		'move-model', 'read-changes', 'read-costs', 'read-issues', 'read-model', 'read-models', 'read-properties', 'read-quantities', 'read-resources', 'read-schedule', 'read-selection',
		'read-storeys', 'remove-model', 'select-elements', 'set-property', 'show-clash', 'show-day', 'show-model', 'update-links', 'use-model', 'use-storey',
	] );
	for ( const { name, description, inputSchema } of tools ) expect( [ /^[\w-]{1,64}$/.test( name ), description.length < 1000, JSON.stringify( inputSchema ).length < 4000 ], name ).toEqual( [ true, true, true ] );
	expect( tools.find( ( { name } ) => name === 'add-wall' )!.inputSchema ).toMatchObject( { type: 'object', required: [ 'from', 'to' ], properties: { from: { type: 'array', items: { type: 'number' } } } } );

} );
