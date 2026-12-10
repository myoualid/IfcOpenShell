// This file was generated with the assistance of an AI coding tool.
//
// The page of docs/examples/viewer.html, with no build tool: its import map
// gives the dependencies, and the engine finds the assets beside the
// package. It starts, draws the sample with no live file, paints the walls
// and undoes it, and every file it asks for is there.

import { expect, test } from '@playwright/test';

test( 'the viewer example runs with an import map and no build tool', async ( { page } ) => {

	const errors = [];
	const missing = [];
	page.on( 'pageerror', ( error ) => errors.push( error.message ) );
	page.on( 'console', ( message ) => {

		if ( message.type() === 'error' && ! /favicon/i.test( message.location().url ) ) errors.push( message.text() );

	} );
	page.on( 'response', ( response ) => {

		if ( response.status() >= 400 && ! /favicon/i.test( response.url() ) ) missing.push( `${ response.status() } ${ response.url() }` );

	} );
	page.on( 'requestfailed', ( request ) => missing.push( `failed ${ request.url() }` ) );

	await page.goto( '/docs/examples/viewer.html' );
	// The page says when it is done. A file that is not there ends the wait.
	await expect.poll( async () => missing.length > 0 || await page.evaluate( () => Boolean( window.bonsaiError ) || /painted/.test( document.getElementById( 'status' ).textContent ) ), { timeout: 90_000 } ).toBe( true );

	const failure = await page.evaluate( () => ( window.bonsaiError ? `${ window.bonsaiError.code ?? '' } ${ window.bonsaiError.message }` : null ) );
	expect( missing, 'each file the page asks for is there' ).toEqual( [] );
	expect( failure, 'the page starts' ).toBeNull();
	expect( errors ).toEqual( [] );

	const result = await page.evaluate( () => {

		const { context, undo } = window.bonsai;
		const painted = () => Object.values( context.objects ).some( ( entry ) => Object.keys( entry.colors ).length > 0 );
		const before = painted();
		const undone = undo();
		return { models: context.models.length, live: context.models[ 0 ]?.live, before, undone, after: painted() };

	} );
	expect( result ).toEqual( { models: 1, live: false, before: true, undone: 'change', after: false } );

} );
