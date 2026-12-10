// This file was generated with the assistance of an AI coding tool.
//
// Opens an app (Rabbit when no path is given) and waits until the context is shown (window.bonsai). Collects
// the console errors and page errors, so a test can check that there are
// none.

// A missing favicon is not a defect of Bonsai Web. The text of the message
// has no URL: its location has.
const ignored = ( message ) => /favicon/i.test( message.location().url );

export async function openApp( page, path = 'index.html' ) {

	const errors = [];
	page.on( 'console', ( message ) => {

		if ( message.type() === 'error' && ! ignored( message ) ) errors.push( `${ message.text() } ${ message.location().url }` );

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

// Loads the sample model of the example app into the context the page shows.
export async function loadSample( page ) {

	const url = new URL( '/apps/files/ifc/window_wall.ifc', page.url() ).href;
	await page.evaluate( ( source ) => window.bonsai.lib.loadModel( window.bonsai.context, source ), url );

}
