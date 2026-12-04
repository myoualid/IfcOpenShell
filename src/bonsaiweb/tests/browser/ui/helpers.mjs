// This file was generated with the assistance of an AI coding tool.
//
// Opens the example app and waits until the project is shown (window.bonsai). Collects
// the console errors and page errors, so a test can check that there are
// none.

// Messages that are not defects of Bonsai Web: a missing favicon, and a
// 404 for an add-on whose build is absent.
const IGNORED = [ /favicon/i, /Failed to load resource.*404/ ];

export async function openApp( page, path = 'index.html' ) {

	const errors = [];
	page.on( 'console', ( message ) => {

		if ( message.type() === 'error' && ! IGNORED.some( ( pattern ) => pattern.test( message.text() ) ) ) errors.push( message.text() );

	} );
	page.on( 'pageerror', ( error ) => errors.push( error.message ) );
	// A run that nothing awaits or catches: the GUI edge was skipped.
	await page.exposeFunction( '__bonsaiUnhandled', ( message ) => errors.push( `unhandled rejection: ${ message }` ) );
	await page.addInitScript( () => {

		window.addEventListener( 'unhandledrejection', ( event ) => window.__bonsaiUnhandled( event.reason?.message ?? String( event.reason ) ) );

	} );

	await page.goto( path );
	await page.waitForFunction( () => window.bonsai?.ready === true || window.__bootError, null, { timeout: 30_000 } );
	// A stylesheet applies only once its @imports have loaded (gui.css imports
	// its fonts from another host): until then the layout is still moving.
	await page.waitForFunction( () => [ ...document.querySelectorAll( 'link[rel="stylesheet"]' ) ].every( ( link ) => link.sheet ), null, { timeout: 30_000 } );
	return { errors: () => [ ...errors ] };

}

// Loads the sample model of the example app into the project the page shows.
export async function loadSample( page ) {

	const url = new URL( 'app/files/ifc/window_wall.ifc', page.url().replace( /(\/src\/bonsaiweb\/).*$/, '$1' ) ).href;
	await page.evaluate( ( source ) => window.bonsai.lib.loadModel( window.bonsai.project, source ), url );

}
