// This file was generated with the assistance of an AI coding tool.
//
// The ribbon runs operations, and it is one of the edges where an error
// becomes something a person sees (docs/architecture.md, Errors). A refused
// operation shows its reason in the footer and logs no console error. A
// model loads from the ribbon. The overlay, camera and tool buttons run set
// operations and show their state.

import { expect, test } from '@playwright/test';
import { openApp } from './helpers.mjs';

async function workMode( page, label ) {

	await page.locator( '.RibbonWorkModes > .TabView-tabs > .Tab', { hasText: label } ).first().click();

}

test( 'a refused operation shows its reason in the footer, not in the console', async ( { page } ) => {

	const app = await openApp( page );
	await workMode( page, 'View' );
	// Nothing is being measured, so measure.undoPoint rejects with NOT_ALLOWED.
	await page.locator( '#RB_MeasureUndo' ).click();
	await expect( page.locator( '.StatusBar-text' ) ).toHaveText( 'not measuring' );
	expect( app.errors() ).toEqual( [] );

} );

test( 'Load sample loads a model into the viewer', async ( { page } ) => {

	const app = await openApp( page );
	await page.locator( '#RB_LoadSample' ).click();
	await page.waitForFunction( () => window.bonsai.project.current.models.length > 0, null, { timeout: 30_000 } );
	expect( await page.evaluate( () => window.bonsai.project.current.models.length ) ).toBe( 1 );
	expect( app.errors() ).toEqual( [] );

} );

// The ribbon sets settings with `set` operations: there are no toggles. A
// checkbox sends its checked value, a pressed button sends the opposite of
// the state it shows, and a pointer button sets what a click does.
test( 'the ribbon sets overlays, the camera and the pointer mode, and shows what is on', async ( { page } ) => {

	const app = await openApp( page );
	const context = () => page.evaluate( () => {

		const { viewerFlags, measure } = window.bonsai.project.current;
		return { grid: viewerFlags?.grid, ortho: viewerFlags?.ortho, mode: measure?.mode ?? null };

	} );

	await workMode( page, 'View' );
	const grid = ( await context() ).grid;
	await page.locator( '#RB_Grid input' ).click();
	await expect.poll( async () => ( await context() ).grid ).toBe( ! grid );

	await page.locator( '#RB_MeasureLength' ).click();
	await expect.poll( async () => ( await context() ).mode ).toBe( 'length' );
	await expect( page.locator( '#RB_MeasureLength' ) ).toHaveClass( /(^| )selected( |$)/ );
	await page.locator( '#RB_MeasureLength' ).click();
	await expect.poll( async () => ( await context() ).mode ).toBe( null );
	await expect( page.locator( '#RB_MeasureLength' ) ).not.toHaveClass( /(^| )selected( |$)/ );

	await workMode( page, 'Navigate' );
	const ortho = ( await context() ).ortho;
	await page.locator( '#RB_Ortho' ).click();
	await expect.poll( async () => ( await context() ).ortho ).toBe( ! ortho );
	expect( app.errors() ).toEqual( [] );

} );
