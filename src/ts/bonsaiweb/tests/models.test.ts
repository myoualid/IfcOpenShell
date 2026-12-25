// This file was generated with the assistance of an AI coding tool.

import { open } from 'ifcopenshell/core';
import { readIfcfed } from 'ifcopenshell/toolkit/federation';
import { listLinks } from 'ifcopenshell/toolkit/sync';
import { getPlacement } from 'ifcopenshell/util/placement';
import { expect, it } from 'vitest';
import type { App, Folder } from '../src/core/feature.js';
import { bring } from '../src/model/links.js';
import { homeOf, shownModels } from '../src/model/places.js';
import { shapedElements } from '../src/model/shapes.js';
import { show, startApp } from './helper.js';

/** A folder in memory. `times` goes up with each file that is written. */
function folderOf( files: Record<string, string>, name = 'house' ): Folder & { files: Record<string, string>, put( path: string, text: string ): void } {

	const times = new Map<string, number>();
	const put = ( path: string, text: string ) => { files[ path ] = text; times.set( path, ( times.get( path ) ?? 0 ) + 1 ); };
	return {
		name, files, put,
		get paths() { return Object.keys( files ).sort(); },
		read: async ( path ) => new TextEncoder().encode( files[ path ] ),
		modified: async ( path ) => times.get( path ) ?? 0,
		write: async ( path, data ) => put( path, typeof data === 'string' ? data : new TextDecoder().decode( data ) ),
	};

}

/** The text of a model with walls of these lengths, and their quantities. */
async function walls( ...lengths: number[] ): Promise<string> {

	const { app, file } = await startApp();
	lengths.forEach( ( length, i ) => app.run( 'add-wall', { from: [ 0, 2 * i ], to: [ length, 2 * i ] } ) );
	await app.run( 'calculate-quantities' );
	return file.toString();

}
const idOf = ( app: App, name: string ) => app.federation.value.models.find( ( { display_name } ) => display_name === name )!.id;
const model = ( id: string, path: string, more: object = {} ) => ( { id, display_name: id, source: { connector: 'local', path }, ...more } );
const project = ( models: object[], more: object = {} ) => JSON.stringify( { schema: 'ifcfed/1', name: 'House', models, ...more } );

it( 'opens the project in a folder, and what cannot open stays in it', async () => {

	const wall = await walls( 5 );
	const cloud = { id: 'pipes', display_name: 'Pipes', source: { connector: 'acc', item: 'urn:1' }, colour: 'red' };
	const text = project( [ model( 'house', 'models/house.ifc' ), model( 'frame', 'D:\\work\\frame.ifc', { group_id: 'g' } ), model( 'later', 'later.ifc', { visible: false } ), model( 'gone', 'gone.ifc' ), cloud ], { groups: [ { id: 'g', display_name: 'Structure' } ] } );
	const folder = folderOf( { 'models/house.ifc': wall, 'sub/frame.ifc': wall, 'later.ifc': wall, 'house.ifcfed': text } );
	const { app } = await startApp( { folder: async () => folder } );
	await app.run( 'open-project' );
	expect( [ [ ...app.sessions.value.keys() ], app.active.value, app.unsaved ] ).toEqual( [ [ 'house', 'frame' ], 'house', false ] );
	const { rows, blocks } = show( app, 'models' );
	expect( rows.map( ( { cells } ) => [ cells.name, cells.state ] ) ).toEqual( [ [ 'Structure', undefined ], [ 'frame', 'Open' ], [ 'house', 'Active' ], [ 'later', 'Not open' ], [ 'gone', 'Not open' ], [ 'Pipes', 'In acc' ] ] );
	expect( ( blocks.at( - 1 ) as any ).set.textContent ).toContain( 'gone.ifc is not in the folder house' );

	// a model that was hidden opens when it shows, and the project remembers that
	await app.run( 'show-model', { id: 'later', shown: true } );
	expect( [ app.sessions.value.has( 'later' ), app.unsaved ] ).toEqual( [ true, true ] );
	await app.run( 'show-model', { id: 'g', shown: false } );
	expect( [ ...shownModels( app ).keys() ] ).toEqual( [ 'house', 'later' ] );
	await app.run( 'save' );
	expect( [ app.unsaved, folder.files[ 'models/house.ifc' ] === wall ] ).toEqual( [ false, true ] ); // no model changed
	const { models, groups } = readIfcfed( folder.files[ 'house.ifcfed' ] ).federation;
	expect( [ groups[ 0 ].visible, models[ 1 ].source.path, models[ 4 ] ] ).toEqual( [ false, 'D:/work/frame.ifc', expect.objectContaining( cloud ) ] );

} );
it( 'makes a project of a folder with IFC files only, and asks when there are several projects', async () => {

	const wall = await walls( 5 );
	const plain = folderOf( { 'a.ifc': wall, 'b.ifc': wall } );
	const { app } = await startApp( { folder: async () => plain } );
	await app.run( 'open-project' );
	expect( app.federation.value.models.map( ( { display_name } ) => display_name ) ).toEqual( [ 'a', 'b' ] );
	await app.run( 'save' );
	expect( readIfcfed( plain.files[ 'house.ifcfed' ] ).federation.models.map( ( { source } ) => source.path ) ).toEqual( [ 'a.ifc', 'b.ifc' ] );

	const asked: unknown[] = [];
	const two = folderOf( { 'a.ifc': wall, 'b.ifc': wall, 'one.ifcfed': project( [ model( 'a', 'a.ifc' ) ] ), 'two.ifcfed': project( [ model( 'b', 'b.ifc' ) ] ) } );
	const second = await startApp( { folder: async () => two, choose: async ( _, answers ) => { asked.push( answers ); return answers[ 1 ]; } } );
	await second.app.run( 'open-project' );
	expect( [ asked, second.app.active.value ] ).toEqual( [ [ [ 'one.ifcfed', 'two.ifcfed' ] ], 'b' ] );
	await expect( startApp( { folder: async () => folderOf( {}, 'empty' ) } ).then( ( { app } ) => app.run( 'open-project' ) ) ).rejects.toThrow( 'There is no model to open in empty' );

} );
it( 'works on one model at a time, and each has its own undo', async () => {

	const { app, session: first } = await startApp();
	const house = app.active.value;
	app.run( 'add-wall', { from: [ 0, 0 ], to: [ 5, 0 ] } );
	const garden = await app.run( 'add-empty-model', { name: 'Garden' } ) as string;
	app.run( 'add-wall', { from: [ 0, 9 ], to: [ 5, 9 ] } );
	const wall = app.run( 'add-wall', { from: [ 0, 12 ], to: [ 5, 12 ] } ) as string;
	expect( [ first.file, app.session.file ].map( ( file ) => shapedElements( file ).length ) ).toEqual( [ 1, 2 ] );
	app.run( 'undo' );
	expect( [ first.file, app.session.file ].map( ( file ) => shapedElements( file ).length ) ).toEqual( [ 1, 1 ] );
	app.run( 'redo' );
	await app.run( 'use-model', { id: house } );

	// an element of another model shows its properties, and only the active model changes
	app.run( 'select-elements', { ids: [ wall ] } );
	expect( app.run( 'read-selection' ) ).toMatchObject( [ { id: wall, model: garden } ] );
	const { bar, moreFields, fields = moreFields } = show( app, 'properties' );
	expect( fields.set.fields.every( ( { kind }: { kind?: string } ) => ! kind ) ).toBe( true );
	expect( () => app.run( 'delete' ) ).toThrow( 'not possible now' );
	await bar.onAction( 'use' );
	app.run( 'delete' );
	expect( [ app.active.value, app.session.file.byType( 'IfcWall' ).length ] ).toEqual( [ garden, 1 ] );

	// two models cannot have one file, and a project keeps one model
	const other = await app.run( 'add-empty-model', { name: 'Garden' } ) as string;
	expect( app.federation.value.models.map( ( { source } ) => source.path ) ).toEqual( [ 'Untitled.ifc', 'Garden.ifc', 'Garden 2.ifc' ] );
	for ( const id of [ other, garden ] ) await app.run( 'remove-model', { id } );
	expect( [ app.active.value, app.federation.value.models.length ] ).toEqual( [ house, 1 ] );
	await expect( app.run( 'remove-model', { id: house } ) ).rejects.toThrow( 'a project needs a model' );

} );
it( 'saves a new project in a folder, and does not replace files without a question', async () => {

	const [ folder, asked, given ] = [ folderOf( { 'Costs.ifc': 'mine' } ), [] as string[], [] as string[] ];
	let answer = false;
	const { app } = await startApp( { folder: async () => folder, agree: async ( question ) => { asked.push( question ); return answer; }, give: ( name ) => given.push( name ) } );
	app.run( 'add-wall', { from: [ 0, 0 ], to: [ 5, 0 ] } );
	await app.run( 'save' ); // one file only
	expect( [ given, app.unsaved ] ).toEqual( [ [ 'Untitled.ifc' ], false ] );
	await app.run( 'add-empty-model', { name: 'Costs' } );
	await app.run( 'save' );
	expect( [ asked, folder.files ] ).toEqual( [ [ 'house has Costs.ifc already. Replace?' ], { 'Costs.ifc': 'mine' } ] );
	answer = true;
	await app.run( 'save' );
	expect( [ folder.paths, app.unsaved ] ).toEqual( [ [ 'Costs.ifc', 'Untitled.ifc', 'house.ifcfed' ], false ] );

	// a file that did not get written is not saved
	app.run( 'add-task', { name: 'Build' } );
	folder.write = async () => { throw new Error( 'The disk is full' ); };
	await expect( app.run( 'save' ) ).rejects.toThrow( 'The disk is full' );
	expect( app.unsaved ).toBe( true );

} );
it( 'shows each model where the project has it, as the active model sees it', async () => {

	const wall = await walls( 5 );
	const move = { a_frame: 'ModelGlobal', a: [ 0, 0, 0 ], b: [ 10, 0, 3 ], rxyz_deg: [ 0, 0, 90 ], pivot: [ 0, 0, 0 ] };
	const text = project( [ model( 'a', 'a.ifc' ), model( 'b', 'b.ifc', { model_transformation: move } ) ], { home_view: { target: [ 10, 2, 3 ], distance: 5, yaw: 90, pitch: 0 } } );
	const { app } = await startApp( { folder: async () => folderOf( { 'a.ifc': wall, 'b.ifc': wall, 'house.ifcfed': text } ) } );
	await app.run( 'open-project' );
	const at = ( id: string ) => [ ...shownModels( app ).get( id )!.matrix ?? [] ].slice( 12, 15 );
	const near = ( ...values: number[] ) => values.map( ( value ) => expect.closeTo( value ) );
	expect( [ at( 'a' ), at( 'b' ), homeOf( app ) ] ).toEqual( [ [], near( 10, 0, 3 ), { from: near( 10, 7, 3 ), to: near( 10, 2, 3 ) } ] );
	await app.run( 'use-model', { id: 'b' } );
	expect( [ at( 'a' ), at( 'b' ), homeOf( app ) ] ).toEqual( [ near( 0, 10, - 3 ), [], { from: near( 7, 0, 0 ), to: near( 2, 0, 0 ) } ] );
	await app.run( 'set-home' );
	expect( homeOf( app ) ).toEqual( { from: near( 10, - 10, 10 ), to: near( 0, 0, 0 ) } );
	app.run( 'move-model', { id: 'a', by: [ 1, 2, 3 ] } );
	await app.run( 'use-model', { id: 'b' } );
	app.run( 'move-model', { id: 'b', by: [ 0, 0, 0 ], turn: 0 } );
	expect( at( 'a' ) ).toEqual( near( 1, 2, 3 ) );

} );
it( 'prices the elements of another model, and follows them when that file changes', async () => {

	const house = await walls( 5, 4 );
	const folder = folderOf( { 'house.ifc': house } );
	const { app } = await startApp( { folder: async () => folder } );
	await app.run( 'open-project' );
	const source = app.session;
	const [ first, second ] = source.file.byType( 'IfcWall' ).map( ( { GlobalId } ) => GlobalId as string );
	await app.run( 'add-empty-model', { name: 'Costs' } );
	app.run( 'select-elements', { ids: [ first, second ] } );
	show( app, 'costs' ).bar.onAction( 'add' );
	const item = show( app, 'costs' ).rows[ 0 ].id;
	const quantity = () => show( app, 'costs' ).rows[ 0 ].cells.quantity;
	show( app, 'costs' ).table.onChange( { id: item, column: 'rate', value: 100 } );
	expect( [ quantity(), show( app, 'costs' ).table.set.data.rows.at( - 1 ).cells.total ] ).toEqual( [ expect.closeTo( 9 * 0.6, 2 ), expect.closeTo( 540, 0 ) ] );
	expect( listLinks( app.session.file ).map( ( { id, path, elements } ) => [ id, path, elements.length ] ) ).toEqual( [ [ idOf( app, 'house' ), 'house.ifc', 2 ] ] );

	// a task has the same walls, and no second stand-in
	app.run( 'add-task', { name: 'Build', ids: [ first ] } );
	expect( app.session.file.byType( 'IfcWall' ) ).toHaveLength( 2 );
	expect( source.unsaved ).toBe( false );
	await app.run( 'save' );
	expect( await app.run( 'check-links' ) ).toEqual( [ { model: 'house', changes: [], unlinked: 0 } ] );

	// the architect makes a wall longer, takes one away and draws one more, in another program
	const next = open( new TextEncoder().encode( folder.files[ 'house.ifc' ] ) );
	const architect = await startApp( { folder: async () => folderOf( { 'house.ifc': next.toString() } ) } );
	await architect.app.run( 'open-project' );
	architect.app.run( 'set-property', { id: first, set: 'Pset_WallCommon', name: 'FireRating', value: 'REI 60' } );
	architect.app.run( 'select-elements', { ids: [ second ] } );
	architect.app.run( 'delete' );
	const third = architect.app.run( 'add-wall', { from: [ 0, 8 ], to: [ 10, 8 ] } ) as string;
	await architect.app.run( 'calculate-quantities' );
	folder.put( 'house.ifc', architect.app.session.file.toString() );

	app.run( 'edit-cost-item', { id: item, query: 'IfcWall' } );
	expect( quantity() ).toBeCloseTo( 5.4, 2 ); // it comes with the next update
	await app.run( 'check-links' );
	expect( app.sessions.value.get( idOf( app, 'house' ) ) ).not.toBe( source ); // it read the file again
	const { rows, table, bar } = show( app, 'links' );
	expect( rows.map( ( { id, cells } ) => [ id, cells.change ] ) ).toEqual( [ [ `model ${ idOf( app, 'house' ) }`, '3 changes' ], [ first, 'Other properties' ], [ second, 'Deleted' ], [ third, 'New' ] ] );
	expect( app.colours.value.size ).toBe( 3 );
	table.onRow( third );
	expect( app.run( 'read-selection' ) ).toMatchObject( [ { id: third } ] );
	show( app, 'links' ).bar.onAction( 'one' );
	expect( quantity() ).toBeCloseTo( 19 * 0.6, 2 );
	bar.onAction( 'all' );
	expect( quantity() ).toBeCloseTo( 15 * 0.6, 2 );
	expect( show( app, 'links' ).rows.map( ( { cells } ) => cells.change ) ).toEqual( [ 'Up to date' ] );
	app.run( 'undo' );
	expect( quantity() ).toBeCloseTo( 19 * 0.6, 2 );

} );
it( 'brings what is in the file already as it is', async () => {

	const { app, file } = await startApp();
	const wall = app.run( 'add-wall', { from: [ 0, 0 ], to: [ 5, 0 ] } ) as string;
	expect( bring( app, file, [ wall ] )[ 0 ].id() ).toBe( file.byGuid( wall ).id() );
	expect( listLinks( file ) ).toEqual( [] );
	expect( () => bring( app, file, [ 'nothing' ] ) ).toThrow( 'there is no element with the id "nothing"' );
	expect( getPlacement( { placement: file.byGuid( wall ).ObjectPlacement } )[ 0 ][ 3 ] ).toBe( 0 );

} );
