// This file was generated with the assistance of an AI coding tool.
//
// The pictures of the apps on the entry page (index.html):
// apps/files/images/app-<name>.jpg. Each picture is the app as it opens from
// its link on the entry page, with its example model: a square from the
// middle of the page.
//
//   npm run build && node scripts/serve.mjs 8802        (in another terminal)
//   node scripts/app-thumbnails.mjs [address of the server] [names of apps]

import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const server = process.argv[ 2 ] ?? 'http://localhost:8802';
const only = process.argv.slice( 3 );

// the links of the entry page: <a data-app="name" href="apps/name/...">
const page = await readFile( new URL( '../index.html', import.meta.url ), 'utf8' );
const apps = [ ...page.matchAll( /data-app="(\w+)" href="([^"]+)"/g ) ].map( ( [ , name, href ] ) => ( { name, href: href.replaceAll( '&amp;', '&' ) } ) )
	.filter( ( { name } ) => ! only.length || only.includes( name ) );

// the app is ready: its models are drawn (World has no model: its tiles come in a time).
// Each one runs in the page: it is an expression, with nothing of this script in it.
const drawn = 'window.bonsai?.context.models.length > 0 && window.bonsai.context.models.every( ( model ) => model.drawn )';
const ready = {
	coordinate: `${ drawn } && /[1-9]\\d* of \\d+ clashes/.test( document.body.innerText )`,
	structural: `${ drawn } && window.bonsai.state.analyses.length > 0`,
	model: `${ drawn } && window.bonsai.ready`,
	world: 'true',
};

// what the app shows before the picture: Bunny, the properties of a beam; Structural, the model in the window
const stage = {
	bunny: () => window.bonsai.lib.select( window.bonsai.context, '3ncp6nNePN1QBubY1dNOFH' ),
	structural: () => {

		// the camera close on the analysis model, as scripts/structural-thumbnails.mjs
		const { lib, context, state } = window.bonsai;
		const points = state.analyses[ 0 ].model.members.flatMap( ( member ) => member.points );
		const min = [ 0, 1, 2 ].map( ( i ) => Math.min( ...points.map( ( p ) => p[ i ] ) ) );
		const max = [ 0, 1, 2 ].map( ( i ) => Math.max( ...points.map( ( p ) => p[ i ] ) ) );
		lib.setCamera( context, { target: lib.clashPointInViewer( context, min.map( ( v, i ) => ( v + max[ i ] ) / 2 ) ), distance: Math.hypot( ...max.map( ( v, i ) => v - min[ i ] ) ) * 1.1 } );

	},
};

const browser = await chromium.launch( { channel: process.platform === 'win32' ? 'msedge' : 'chrome', args: [ '--enable-unsafe-webgpu' ] } );
for ( const { name, href } of apps ) {

	// a new context for each app: no saved session of an other visit
	const context = await browser.newContext( { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 0.5 } );
	const tab = await context.newPage();
	tab.on( 'pageerror', ( error ) => console.warn( `${ name }: ${ error.message }` ) );
	await tab.goto( `${ server }/${ href }` );
	await tab.waitForFunction( ready[ name ] ?? drawn, null, { timeout: 180_000 } ).catch( () => console.warn( `${ name }: not ready, the picture is as it is` ) );
	if ( stage[ name ] ) await tab.evaluate( stage[ name ] );
	// the icons are a font from the font host: a picture with no icon font shows their names
	await tab.waitForFunction( () => [ ...document.querySelectorAll( 'span, i' ) ].filter( ( item ) => getComputedStyle( item ).fontFamily.includes( 'Material Symbols' ) && item.textContent.length > 3 )
		.every( ( item ) => item.getBoundingClientRect().width < 2 * parseFloat( getComputedStyle( item ).fontSize ) ), null, { timeout: 90_000, polling: 1000 } ).catch( () => console.warn( `${ name }: no icon font` ) );
	await tab.waitForTimeout( name === 'world' ? 15_000 : 4000 );
	// a square from the middle of the page: the view and some of each side
	await tab.screenshot( { path: `apps/files/images/app-${ name }.jpg`, type: 'jpeg', quality: 80, clip: { x: 270, y: 0, width: 900, height: 900 } } );
	console.log( name );
	await context.close();

}

await browser.close();
