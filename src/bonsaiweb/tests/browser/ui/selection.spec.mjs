// This file was generated with the assistance of an AI coding tool.
//
// The selection in the real viewer: a click on the model is one undo step,
// as in Blender, and a saved selection comes back in the viewer when the
// context opens again.

import { expect, test } from '@playwright/test';
import { loadSample, openApp } from './helpers.mjs';

// A pixel of the page on the model, found with the pick of the viewer.
async function pixelOnModel( page ) {

	return page.evaluate( async () => {

		const api = window.bonsai.engine.viewer;
		const r = window.bonsai.shell.canvas.querySelector( 'canvas' ).getBoundingClientRect();
		for ( let i = 1; i < 10; i ++ ) {

			for ( let j = 1; j < 10; j ++ ) {

				if ( await api.pickSurface( r.width * i / 10, r.height * j / 10 ) ) return { x: r.left + r.width * i / 10, y: r.top + r.height * j / 10 };

			}

		}

		return null;

	} );

}

test( 'a click on the model is one undo step', async ( { page } ) => {

	const app = await openApp( page );
	await loadSample( page );
	await page.waitForTimeout( 500 ); // the first frames of the model
	const steps = await page.evaluate( () => window.bonsai.context.undo.undo );
	const pixel = await pixelOnModel( page );
	expect( pixel ).not.toBe( null );

	await page.mouse.click( pixel.x, pixel.y );
	await expect.poll( () => page.evaluate( () => window.bonsai.context.active?.guid ?? null ) ).not.toBe( null );
	await expect.poll( () => page.evaluate( () => window.bonsai.context.selection.length ) ).toBe( 1 );
	expect( await page.evaluate( () => window.bonsai.context.undo.undo ) ).toBe( steps + 1 );

	await page.evaluate( () => window.bonsai.lib.undo( window.bonsai.context ) );
	expect( await page.evaluate( () => [ window.bonsai.context.selection.length, window.bonsai.context.active ] ) ).toEqual( [ 0, null ] );
	await expect.poll( () => page.evaluate( () => window.bonsai.engine.viewer.getSelection().length ) ).toBe( 0 );
	expect( app.errors() ).toEqual( [] );

} );

test( 'a saved selection comes back in the viewer when the context opens again', async ( { page } ) => {

	// A defect of the viewer (@aeco-dev/viewer): for a model from an .ifcview,
	// onModelLoaded fires and getObjects() resolves empty before the element
	// metadata arrives. The engine then selects GlobalIds that the viewer does
	// not know yet, and logs "unknown GlobalId". Remove this line when the
	// viewer is corrected: Playwright reports the test when it passes.
	test.fail();
	const app = await openApp( page );
	await loadSample( page );
	const saved = await page.evaluate( async () => {

		const { context, lib } = window.bonsai;
		await lib.selectByClass( context, 'IfcWall' );
		const { file } = await lib.saveContextZip( context );
		await lib.clearContext( context );
		await lib.loadModel( context, file );
		return context.selection;

	} );
	expect( saved.length ).toBeGreaterThan( 0 );

	await expect.poll( () => page.evaluate( () => window.bonsai.engine.viewer.getSelection().length ), { timeout: 30_000 } ).toBe( saved.length );
	expect( await page.evaluate( () => window.bonsai.context.selection ) ).toEqual( saved );
	expect( await page.evaluate( () => window.bonsai.lib.isDirty( window.bonsai.context ) ) ).toBe( false );
	expect( app.errors() ).toEqual( [] );

} );
