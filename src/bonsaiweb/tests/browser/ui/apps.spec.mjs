// This file was generated with the assistance of an AI coding tool.
//
// The rule of each app (apps/README.md), one test for each:
//
//   Zero      an .ifc draws with the worker and no live file; an .ifcview
//             draws with no worker; the page asks for no file of ifcopenshell
//   Rabbit    a model draws with no live file; the user opens it, edits it
//             with ifcopenshell/api in a step, undoes, and closes it
//   Exchange  the uploader sends the .ifc and its .ifcview to the CDE; a
//             user who opens the file from the CDE gets that .ifcview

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

test( 'Rabbit opens the live file on request, edits it in a step with ifcopenshell/api, and closes it', async ( { page } ) => {

	const app = await openApp( page, '/apps/rabbit/index.html' );
	await loadSample( page );
	expect( await drawn( page ) ).toEqual( [ { drawn: true, live: false } ] );

	await page.locator( '[title="Open live file"]' ).click();
	await expect.poll( () => drawn( page ) ).toEqual( [ { drawn: true, live: true } ] );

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

	await page.locator( '[title="Close live file"]' ).click();
	await expect.poll( () => drawn( page ) ).toEqual( [ { drawn: true, live: false } ] );
	expect( app.errors() ).toEqual( [] );

} );

test( 'Exchange sends the .ifc and its .ifcview to the CDE, and a user opens the file with that .ifcview', async ( { page, context } ) => {

	// the CDE: files by path, in memory
	const cde = new Map();
	await context.route( '**/apps/cde/**', ( route ) => {

		const request = route.request();
		const path = decodeURIComponent( new URL( request.url() ).pathname.replace( /^.*\/apps\/cde\//, '' ) );
		if ( request.method() === 'PUT' ) {

			cde.set( path, request.postDataBuffer() );
			return route.fulfill( { status: 200 } );

		}

		return cde.has( path ) ? route.fulfill( { status: 200, body: cde.get( path ) } ) : route.fulfill( { status: 404 } );

	} );

	const uploader = await openApp( page, '/apps/exchange/index.html' );
	await page.waitForFunction( () => typeof window.bonsai.upload === 'function' );
	await page.evaluate( async () => {

		const bytes = await ( await fetch( '../files/ifc/window_wall.ifc' ) ).arrayBuffer();
		await window.bonsai.upload( new File( [ bytes ], 'window_wall.ifc' ) );

	} );
	await expect.poll( () => [ ...cde.keys() ].map( ( path ) => path.replace( /views\/[0-9a-f]{64}/, 'views/<sha-256>' ) ).sort() ).toEqual( [ 'files/window_wall.ifc', 'views/<sha-256>.ifcview' ] );
	// a 404 of the CDE for the .ifcview that is not there yet is not an error of the app
	expect( uploader.errors().filter( ( error ) => ! /404/.test( error ) ) ).toEqual( [] );

	const user = await context.newPage();
	const asked = requests( user );
	await openApp( user, '/apps/exchange/index.html?file=window_wall.ifc' );
	await expect.poll( () => drawn( user ) ).toEqual( [ { drawn: true, live: false } ] );
	expect( asked.filter( ( path ) => path.includes( '/apps/cde/views/' ) ) ).toHaveLength( 1 );
	expect( workerFiles( asked ), 'the .ifcview of the uploader needs no worker' ).toEqual( [] );

} );
