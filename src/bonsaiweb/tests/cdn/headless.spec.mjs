// This file was generated with the assistance of an AI coding tool.
//
// The page of docs/examples/headless.html on a release build: it starts,
// loads the sample, paints the walls and undoes it, and every file it asks
// for is there.

import { expect, test } from '@playwright/test';

test( 'the headless example runs on the release build', async ( { page } ) => {

	const errors = [];
	const missing = [];
	page.on( 'pageerror', ( error ) => errors.push( error.message ) );
	page.on( 'console', ( message ) => {

		if ( message.type() === 'error' && ! /favicon/i.test( message.text() ) ) errors.push( message.text() );

	} );
	page.on( 'response', ( response ) => {

		if ( response.status() >= 400 && ! /favicon/i.test( response.url() ) ) missing.push( `${ response.status() } ${ response.url() }` );

	} );
	page.on( 'requestfailed', ( request ) => missing.push( `failed ${ request.url() }` ) );

	await page.goto( 'docs/examples/headless.html' );
	// The page says when it is done. A file that is not there ends the wait.
	await expect.poll( async () => missing.length > 0 || await page.evaluate( () => Boolean( window.bonsaiError ) || /painted/.test( document.getElementById( 'status' ).textContent ) ), { timeout: 90_000 } ).toBe( true );

	const failure = await page.evaluate( () => ( window.bonsaiError ? `${ window.bonsaiError.code ?? '' } ${ window.bonsaiError.message }` : null ) );
	expect( missing, 'each file the page asks for is there' ).toEqual( [] );
	expect( failure, 'the page starts' ).toBeNull();
	expect( errors ).toEqual( [] );

	const result = await page.evaluate( async () => {

		const { bonsai } = window;
		const painted = Object.values( bonsai.state.get().objects ).some( ( entry ) => Object.keys( entry.colors ).length > 0 );
		const undone = await bonsai.ops.history.undo();
		const after = Object.values( bonsai.state.get().objects ).some( ( entry ) => Object.keys( entry.colors ).length > 0 );
		return { models: bonsai.context.get().models.length, live: Boolean( bonsai.context.get().models[ 0 ]?.file ), painted, undone, after };

	} );
	expect( result ).toEqual( { models: 1, live: true, painted: true, undone: 'object.setColor', after: false } );

} );
