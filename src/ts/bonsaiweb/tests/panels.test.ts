// This file was generated with the assistance of an AI coding tool.

import { readBcf } from 'ifcopenshell/toolkit/bcf';
import { expect, it } from 'vitest';
import { show, startApp } from './helper.js';

/** A room of 5 by 4 m, with a door. */
async function room( host: Parameters<typeof startApp>[ 0 ] = {} ) {

	const given = await startApp( host );
	const corners = [ [ 0, 0 ], [ 5, 0 ], [ 5, 4 ], [ 0, 4 ] ];
	const walls = corners.map( ( from, i ) => given.app.run( 'add-wall', { from, to: corners[ ( i + 1 ) % 4 ] } ) as string );
	const door = given.app.run( 'add-door', { wall: walls[ 0 ], offset: 1 } ) as string;
	return { ...given, walls, door };

}

it( 'adds storeys, and new elements go to the active one', async () => {

	const { app } = await startApp();
	await app.run( 'new' ); // a storey needs a building
	const { session: { file }, storey: { value: storey } } = app;
	show( app, 'storeys' ).bar.onAction( 'add' );
	const upper = app.storey.value;
	app.run( 'add-wall', { from: [ 0, 0 ], to: [ 5, 0 ] } );
	expect( show( app, 'storeys' ).rows.map( ( { id, cells } ) => [ id, cells.elevation, cells.count ] ) ).toEqual( [ [ storey, 0, 0 ], [ upper, 3, 1 ] ] );
	show( app, 'storeys' ).table.onRow( storey );
	expect( app.storey.value ).toBe( storey );
	show( app, 'storeys' ).table.onChange( { id: upper, column: 'name', value: 'Roof' } );
	expect( file.byGuid( upper ).Name ).toBe( 'Roof' );

} );
it( 'calculates the quantities, and gives the sums of each type', async () => {

	const { app, session, walls } = await room();
	await app.run( 'calculate-quantities' );
	const rows = show( app, 'quantities' ).rows;
	expect( rows.map( ( { cells } ) => [ cells.name, cells.count ] ) ).toEqual( [ [ 'Door: Door 900 x 2100', 1 ], [ 'Wall: Wall 200', 4 ] ] );
	expect( rows[ 1 ].cells.volume ).toBeCloseTo( 18 * 0.2 * 3 - 0.9 * 2.1 * 0.2, 1 );
	show( app, 'quantities' ).table.onRow( rows[ 1 ].id );
	expect( [ ...session.selection.value ].sort() ).toEqual( [ ...walls ].sort() );
	expect( app.run( 'read-quantities' ) ).toHaveLength( 2 );

} );
it( 'prices what is selected by its quantities', async () => {

	const { app, session, walls } = await room();
	await app.run( 'calculate-quantities' );
	session.selection.value = walls;
	show( app, 'costs' ).bar.onAction( 'add' );
	const { rows: [ row ], table } = show( app, 'costs' );
	table.onChange( { id: row.id, column: 'rate', value: 100 } );
	const volume = show( app, 'costs' ).rows[ 0 ].cells.quantity as number;
	expect( volume ).toBeCloseTo( 10.4, 0 );
	expect( show( app, 'costs' ).rows.at( - 1 )!.cells.total ).toBeCloseTo( volume * 100 );
	const { fields } = show( app, 'costs' );
	expect( [ fields.set.fields[ 0 ].value, Object.keys( fields.set.fields[ 0 ].options ).includes( 'NetSideArea' ) ] ).toEqual( [ 'NetVolume', true ] );
	fields.onChange( { id: 'quantity', value: '' } );
	expect( show( app, 'costs' ).rows[ 0 ].cells ).toMatchObject( { quantity: 4, total: 400 } );
	show( app, 'costs' ).bar.onAction( 'part' );
	expect( show( app, 'costs' ).rows.map( ( { cells } ) => cells.name ) ).toEqual( [ 'Wall', 'New part', 'Total' ] );
	show( app, 'costs' ).bar.onAction( 'delete' );
	expect( show( app, 'costs' ).rows ).toHaveLength( 2 );

} );
it( 'plans tasks one after the other, and shows the model on a day', async () => {

	const only: unknown[] = [];
	const { app, walls, door } = await room( { only: ( ids ) => { only.push( ids ); } } );
	const first = app.run( 'add-task', { name: 'Walls', days: 5, start: '2027-03-01', ids: walls } );
	const second = app.run( 'add-task', { name: 'Door', days: 2, after: first, ids: [ door ] } );
	const dates = () => show( app, 'schedule' ).rows.map( ( { cells } ) => [ cells.name, cells.start, cells.days ] );
	expect( dates() ).toEqual( [ [ 'Walls', '2027-03-01', 5 ], [ 'Door', '2027-03-08', 2 ] ] );
	expect( show( app, 'schedule' ).rows.map( ( { cells } ) => cells.bar ) ).toEqual( [ [ 0, 5 / 9 ], [ 7 / 9, 1 ] ] );
	show( app, 'schedule' ).table.onChange( { id: first, column: 'days', value: 6 } );
	expect( dates()[ 1 ] ).toEqual( [ 'Door', '2027-03-09', 2 ] );
	app.run( 'show-day', { day: '2027-03-02' } );
	expect( [ ...app.colours.value.keys() ].sort() ).toEqual( [ ...walls ].sort() );
	expect( [ ...only.at( - 1 ) as string[] ].sort() ).toEqual( [ ...walls ].sort() );
	app.run( 'show-day', { day: '' } );
	expect( [ app.colours.value.size, only.at( - 1 ) ] ).toEqual( [ 0, null ] );
	app.run( 'delete-task', { id: second } );
	expect( dates() ).toHaveLength( 1 );

} );
it( 'adds people and material, and says what they cost', async () => {

	const { app } = await startApp();
	app.run( 'add-resource', { kind: 'labour', name: 'Mason', amount: 40, rate: 50 } );
	show( app, 'resources' ).bar.onAction( 'material' );
	const [ , material ] = show( app, 'resources' ).rows;
	show( app, 'resources' ).table.onChange( { id: material.id, column: 'rate', value: 120 } );
	expect( show( app, 'resources' ).rows.map( ( { cells: { name, kind, amount, rate, cost } } ) => [ name, kind, amount, rate, cost ] ) ).toEqual( [ [ 'Mason', 'labour', 40, 50, 2000 ], [ 'Concrete', 'material', 8, 120, 960 ], [ 'Total', undefined, undefined, undefined, 2960 ] ] );
	expect( () => app.run( 'add-resource', { kind: 'magic', name: 'Wand' } ) ).toThrow( 'one of labour, equipment, material' );

} );
it( 'finds clashes, makes an issue of one, and keeps it in a BCF file', async () => {

	const kept: [ string, Uint8Array ][] = [];
	const picture = new Uint8Array( [ 137, 80, 78, 71 ] );
	const { app, walls } = await room( { picture: async () => picture, give: ( name, data ) => { kept.push( [ name, data as Uint8Array ] ); } } );
	const beam = app.run( 'add-beam', { from: [ 2.5, - 1 ], to: [ 2.5, 2 ], height: 2.5 } );
	await app.run( 'detect-clashes', { a: 'IfcBeam', b: 'IfcWall' } );
	const { rows, table } = show( app, 'clashes' );
	expect( rows.map( ( { cells } ) => [ cells.b, cells.status ] ) ).toEqual( [ [ 'Wall 200', 'New' ] ] );
	table.onRow( rows[ 0 ].id );
	expect( [ app.session.selection.value, [ ...app.colours.value.keys() ] ] ).toEqual( [ [ beam, walls[ 0 ] ], [ beam, walls[ 0 ] ] ] );
	show( app, 'clashes' ).moreFields.onChange( { id: 'status', value: 'approved' } );
	await show( app, 'clashes' ).bar.onAction( 'issue' );
	expect( [ app.panel.value, show( app, 'issues' ).rows.map( ( { cells } ) => cells.status ) ] ).toEqual( [ 'issues', [ 'Open' ] ] );
	show( app, 'issues' ).fields.onChange( { id: 'comment', value: 'Lower the beam' } );
	app.run( 'save-issues' );
	const [ topic ] = Object.values( readBcf( kept[ 0 ][ 1 ] ).topics );
	expect( [ kept[ 0 ][ 0 ], topic.markup.topic.comments!.map( ( { comment } ) => comment ), Object.values( topic.viewpoints )[ 0 ].components!.selection ] ).toEqual( [ 'Untitled.bcf', [ 'Lower the beam' ], [ { ifcGuid: beam }, { ifcGuid: walls[ 0 ] } ] ] );
	expect( app.run( 'read-issues' ) ).toMatchObject( [ { ids: [ beam, walls[ 0 ] ] } ] );

	// the beam goes away: the next run knows that it did
	app.run( 'undo' );
	await show( app, 'clashes' ).bar.onAction( 'detect' );
	expect( show( app, 'clashes' ).rows.map( ( { cells } ) => cells.status ) ).toEqual( [ 'Resolved' ] );

} );
it( 'opens a BCF file, and looks at what an issue is about', async () => {

	const files: Uint8Array[] = [];
	const looks: unknown[] = [];
	const { app, walls } = await room( { give: ( name, data ) => { files.push( data as Uint8Array ); }, ask: async () => ( { name: 'issues.bcf', bytes: files[ 0 ] } ), look: ( eye ) => { looks.push( eye ); } } );
	app.session.selection.value = [ walls[ 1 ] ];
	await app.run( 'add-issue', { title: 'Too thin' } );
	app.run( 'save-issues' );
	show( app, 'issues' ).bar.onAction( 'delete' );
	expect( show( app, 'issues' ).rows ).toHaveLength( 0 );
	app.session.selection.value = [];
	await app.run( 'open-issues' );
	const { rows, table } = show( app, 'issues' );
	table.onRow( rows[ 0 ].id );
	expect( app.session.selection.value ).toEqual( [ walls[ 1 ] ] );
	expect( looks ).toHaveLength( 1 );
	const { from, to } = looks[ 0 ] as { from: number[], to: number[] };
	expect( from ).toEqual( [ 10, - 10, 10 ].map( ( value ) => expect.closeTo( value ) ) );
	expect( Math.hypot( ...from.map( ( value, i ) => value - to[ i ] ) ) ).toBeCloseTo( 10 );

} );
it( 'compares the file with an older one', async () => {

	let old = '';
	const { app, session, walls, door } = await room( { ask: async () => ( { name: 'old.ifc', bytes: new TextEncoder().encode( old ) } ) } );
	old = session.file.toString();
	const added = app.run( 'add-column', { at: [ 2, 2 ] } );
	app.run( 'set-property', { id: walls[ 2 ], set: 'Pset_WallCommon', name: 'FireRating', value: 'REI 60' } );
	session.selection.value = [ door ];
	app.run( 'delete' );
	await app.run( 'compare' );
	const rows = show( app, 'compare' ).rows.map( ( { id, cells } ) => [ id, cells.change ] );
	expect( rows ).toContainEqual( [ added, 'Added' ] );
	expect( rows ).toContainEqual( [ door, 'Deleted' ] );
	expect( rows ).toContainEqual( [ walls[ 2 ], 'Changed: properties' ] );
	expect( app.colours.value.get( walls[ 2 ] ) ).toBe( '#ff9f0a' );

} );
