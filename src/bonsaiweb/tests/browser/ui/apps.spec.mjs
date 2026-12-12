// This file was generated with the assistance of an AI coding tool.
//
// The rule of each app (apps/README.md), one test for each:
//
//   Zero      an .ifc draws with the worker and no live file; an .ifcview
//             draws with no worker; the page asks for no file of ifcopenshell
//   Rabbit    a model draws with no live file; the user opens it, edits it
//             with ifcopenshell/api in a step, undoes, and closes it
//   World     a tileset streams on the globe: the finer tiles replace their
//             parent near the ground; the page asks for no file of
//             ifcopenshell and starts no worker
//   Review    the programme of an IFC with no viewer; the progress entered
//             is in the context; with no model, the tabs show empty

import { expect, test } from '@playwright/test';
import { loadSample, openApp } from './helpers.mjs';

// the paths that a page asks for
function requests( page ) {

	const paths = [];
	page.on( 'request', ( request ) => paths.push( new URL( request.url() ).pathname ) );
	return paths;

}

const ifcopenshellFiles = ( paths ) => paths.filter( ( path ) => /\/node_modules\/(ifcopenshell|@ifcopenshell|@aeco-dev\/ifcopenshell)\//.test( path ) );
const workerFiles = ( paths ) => paths.filter( ( path ) => /\/assets\/(ifc-worker\.js|wasm\/)/.test( path ) );
const drawn = ( page ) => page.evaluate( () => window.bonsai.context.models.map( ( model ) => ( { drawn: model.drawn, live: model.live } ) ) );

test( 'Zero draws an .ifc and an .ifcview, and the page asks for no file of ifcopenshell', async ( { page, context } ) => {

	const asked = requests( page );
	const app = await openApp( page, '/apps/zero/index.html' );
	await loadSample( page );
	expect( await drawn( page ) ).toEqual( [ { drawn: true, live: false } ] );
	expect( workerFiles( asked ).length, 'the worker makes the geometry of the .ifc' ).toBeGreaterThan( 0 );
	expect( ifcopenshellFiles( asked ) ).toEqual( [] );
	expect( app.errors() ).toEqual( [] );

	// the .ifcview that the worker made, which the view cache of the page keeps
	const view = await page.evaluate( async () => {

		const ifc = new Uint8Array( await ( await fetch( '../files/ifc/window_wall.ifc' ) ).arrayBuffer() );
		return [ ...( await window.bonsai.lib.opfsViewCache().get( ifc ) ).data ];

	} );

	const second = await context.newPage();
	const askedAgain = requests( second );
	await openApp( second, '/apps/zero/index.html' );
	await second.evaluate( ( bytes ) => window.bonsai.lib.loadModel( window.bonsai.context, new File( [ new Uint8Array( bytes ) ], 'window_wall.ifcview' ) ), view );
	// drawn comes from the viewer when it has read the .ifcview, after loadModel returns
	await expect.poll( () => drawn( second ) ).toEqual( [ { drawn: true, live: false } ] );
	expect( workerFiles( askedAgain ), 'an .ifcview needs no worker' ).toEqual( [] );
	expect( ifcopenshellFiles( askedAgain ) ).toEqual( [] );

} );

test( 'Rabbit keeps one model live and edits it in a step with ifcopenshell/api', async ( { page } ) => {

	const app = await openApp( page, '/apps/rabbit/index.html' );
	await loadSample( page );
	// the first model opens its live file, and its Edit switch does not close it
	await expect.poll( () => drawn( page ) ).toEqual( [ { drawn: true, live: true } ] );
	const edit = page.locator( '[aria-label="models"]' ).getByRole( 'switch' );
	await expect( edit ).toBeChecked();
	await expect( edit ).toBeDisabled();

	// select the wall, then the button of the app writes its description
	const guid = await page.evaluate( async () => {

		const { lib, context } = window.bonsai;
		const wall = lib.liveFile( context, context.models[ 0 ].id ).byType( 'IfcWall' )[ 0 ].get( 'GlobalId' );
		await lib.reveal( context, wall );
		return wall;

	} );
	const reviewed = () => page.evaluate( ( wall ) => window.bonsai.lib.findEntity( window.bonsai.context, wall ).entity.get( 'Description' ), guid );
	const before = await reviewed();
	await page.locator( '#RB_MarkReviewed' ).click();
	await expect.poll( reviewed ).toBe( 'Reviewed' );
	await page.evaluate( () => window.bonsai.lib.undo( window.bonsai.context ) );
	await expect.poll( reviewed ).toBe( before );

	expect( app.errors() ).toEqual( [] );

} );

test( 'World streams a tileset on the globe, with no ifcopenshell and no worker', async ( { page } ) => {

	const asked = requests( page );
	const app = await openApp( page, '/apps/world/index.html?distance=3000' );
	const progress = () => page.evaluate( () => window.bonsai.lib.tileProgress( window.bonsai.context ) );
	// near the ground: the globe and the four tiles of zoom 13, which replace their parent
	await expect.poll( async () => ( await progress() ).shown, { timeout: 30_000 } ).toEqual( { 'globe 0': 1, 'site 13': 4 } );

	// the sidecar of a tile object, and the colours by category
	const values = await page.evaluate( () => window.bonsai.lib.tileInfo( window.bonsai.context, 'building.height:site/13/3940/3270' ) );
	expect( values ).toMatchObject( { name: 'Block 13/3940/3270', Height: '60 m' } );
	await page.evaluate( () => window.bonsai.lib.setTileColors( window.bonsai.context, { 'building.height': '#ff3030' } ) );

	// far out: the globe only
	await page.evaluate( () => window.bonsai.lib.flyTo( window.bonsai.context, { lat: 34.02, lon: - 6.84, distance: 1.6e7, tilt: 89.5 }, 0 ) );
	await expect.poll( async () => ( await progress() ).shown, { timeout: 30_000 } ).toEqual( { 'globe 0': 1 } );

	expect( workerFiles( asked ) ).toEqual( [] );
	expect( ifcopenshellFiles( asked ) ).toEqual( [] );
	expect( app.errors() ).toEqual( [] );

} );

test( 'Review shows the programme of an IFC with no viewer, and the progress entered is in the context', async ( { page } ) => {

	const asked = requests( page );
	const app = await openApp( page, '/apps/review/index.html?src=../../tests/fixtures/review-programme.ifc&tab=schedule&select=task:A.F.S' );
	expect( await page.evaluate( () => window.bonsai.error ?? null ) ).toBe( null );
	expect( workerFiles( asked ), 'no geometry: the page has no viewer' ).toEqual( [] );
	await expect( page.locator( '.cp-review' ) ).toBeVisible();
	await expect( page.getByText( 'Slab', { exact: true } ).first() ).toBeVisible();

	const progress = () => page.evaluate( () => window.bonsai.context.plugins.review?.data.progress ?? {} );
	await page.getByRole( 'button', { name: 'Half' } ).click();
	await expect.poll( progress ).toEqual( { 'A.F.S': 0.5 } );
	await page.evaluate( () => window.bonsai.lib.undo( window.bonsai.context ) );
	await expect.poll( progress ).toEqual( {} );
	expect( app.errors() ).toEqual( [] );

} );

test( 'Review shows its tabs with no model, and opens an .ifc dropped on the page', async ( { page } ) => {

	const app = await openApp( page, '/apps/review/index.html' );
	await expect( page.locator( '.cp-review' ) ).toBeVisible();
	await expect( page.getByRole( 'button', { name: 'Open IFC…' } ) ).toBeVisible();
	await expect( page.getByText( 'No task matches.' ) ).toBeVisible();
	await page.evaluate( async () => {

		const blob = await ( await fetch( '../../tests/fixtures/review-programme.ifc' ) ).blob();
		const data = new DataTransfer();
		data.items.add( new File( [ blob ], 'review-programme.ifc' ) );
		window.dispatchEvent( new DragEvent( 'drop', { dataTransfer: data, cancelable: true } ) );

	} );
	await expect( page.getByText( 'Slab', { exact: true } ).first() ).toBeVisible();
	await expect( page.locator( '.cp-review' ) ).toHaveCount( 1 );
	expect( await page.evaluate( () => window.bonsai.programme.tasks.length ) ).toBe( 3 );
	expect( app.errors() ).toEqual( [] );

} );
