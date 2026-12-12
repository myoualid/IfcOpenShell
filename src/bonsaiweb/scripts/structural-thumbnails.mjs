// This file was generated with the assistance of an AI coding tool.
//
// The pictures of the examples on the start of the Structural app:
// apps/files/images/structural-<name>.png, square, on the dark background of
// the view. Each picture is the analysis model of one example, with its
// building elements, and no panel.
//
//   node scripts/serve.mjs 8802        (in another terminal)
//   node scripts/structural-thumbnails.mjs [address of the server]

import { chromium } from '@playwright/test';

const server = process.argv[ 2 ] ?? 'http://localhost:8802';
const examples = [ 'office_frame', 'footbridge', 'portal_frame' ];
const size = 640;

const browser = await chromium.launch( { channel: process.platform === 'win32' ? 'msedge' : 'chrome', args: [ '--enable-unsafe-webgpu' ] } );
const page = await browser.newPage( { viewport: { width: size, height: size } } );
// the fonts come from the page itself; the font host can be slow
await page.route( /fonts\.(googleapis|gstatic)\.com/, ( route ) => route.abort() );

for ( const name of examples ) {

	await page.goto( `${ server }/apps/structural/index.html?src=../files/ifc/${ name }.ifc` );
	await page.waitForFunction( () => window.bonsai?.context.models[ 0 ]?.drawn && window.bonsai.state.analyses.length, null, { timeout: 120_000 } );
	// the structure only: no result, no load, no name
	await page.locator( 'select' ).filter( { has: page.locator( 'option[value="deformed"]' ) } ).selectOption( 'none' );
	for ( const label of [ 'Loads', 'Names' ] ) await page.getByRole( 'checkbox', { name: label } ).uncheck().catch( () => page.locator( 'label', { hasText: label } ).locator( 'input' ).uncheck() );
	// no panel; the camera close on the model
	await page.addStyleTag( { content: '.Hud { display: none !important; }' } );
	await page.evaluate( () => {

		const { lib, context, state } = window.bonsai;
		const points = state.analyses[ 0 ].model.members.flatMap( ( member ) => member.points );
		const min = [ 0, 1, 2 ].map( ( i ) => Math.min( ...points.map( ( p ) => p[ i ] ) ) );
		const max = [ 0, 1, 2 ].map( ( i ) => Math.max( ...points.map( ( p ) => p[ i ] ) ) );
		const target = lib.clashPointInViewer( context, min.map( ( v, i ) => ( v + max[ i ] ) / 2 ) );
		lib.setCamera( context, { target, distance: Math.hypot( ...max.map( ( v, i ) => v - min[ i ] ) ) * 1.45 } );

	} );
	await page.waitForTimeout( 2000 );
	await page.screenshot( { path: `apps/files/images/structural-${ name }.png`, omitBackground: false } );
	console.log( name );

}

await browser.close();
