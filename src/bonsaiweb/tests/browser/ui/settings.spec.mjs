// This file was generated with the assistance of an AI coding tool.
//
// The Settings dialog and the viewport shading menu follow the state and
// change it with operations: the dialog opens from the ribbon, a preset
// choice reaches current.navPreset, and the shading menu sets the render mode.

import { expect, test } from '@playwright/test';
import { openApp } from './helpers.mjs';

test( 'Settings opens from the ribbon and sets the mouse preset', async ( { page } ) => {

	const app = await openApp( page );
	await page.locator( '#RB_Settings' ).click();
	const dialog = page.locator( '.FloatingDialog' ).filter( { has: page.locator( '.Tab', { hasText: 'Controls' } ) } );
	await expect( dialog ).toBeVisible();
	await expect( dialog.locator( '.Tab', { hasText: 'View' } ) ).toBeVisible();
	// The content takes its own height: the dialog does not collapse to its title.
	await expect( dialog.getByText( 'Snapshot size' ) ).toBeInViewport();
	expect( ( await dialog.boundingBox() ).height ).toBeGreaterThan( 150 );

	await dialog.locator( '.Tab', { hasText: 'Controls' } ).click();
	await dialog.locator( 'select:visible' ).first().selectOption( 'rhino' );
	await page.waitForFunction( () => window.bonsai.context.navPreset === 'rhino' );
	await expect( dialog.locator( '.SettingsShortcut' ).first() ).toContainText( 'RMB' );

	await page.locator( '#RB_Settings' ).click();
	await expect( dialog ).toBeHidden();
	expect( app.errors() ).toEqual( [] );

} );

test( 'the shading menu sets the render mode and shows it', async ( { page } ) => {

	const app = await openApp( page );
	const bar = page.locator( '.ViewportShading' );
	await bar.getByRole( 'button', { name: 'More display options' } ).click();
	const item = bar.locator( '.Tile' ).first();
	const mode = await item.getAttribute( 'data-mode' );
	await item.click();
	await page.waitForFunction( ( m ) => window.bonsai.context.render.mode === m, mode );
	await expect( item ).toHaveAttribute( 'aria-checked', 'true' );
	await expect( bar.locator( '.Menu' ) ).toBeHidden();
	expect( app.errors() ).toEqual( [] );

} );

test( 'the Display dialog opens from the shading menu and changes the render settings', async ( { page } ) => {

	const app = await openApp( page );
	const bar = page.locator( '.ViewportShading' );
	await bar.getByRole( 'button', { name: 'More display options' } ).click();
	await bar.getByRole( 'button', { name: 'Display settings' } ).click();
	await page.getByRole( 'tab', { name: 'Shadows' } ).click();
	await page.locator( '[data-group="shadows"] input[data-key="enabled"]' ).check();
	await page.waitForFunction( () => window.bonsai.context.render.shadows?.enabled === true && window.bonsai.engine.viewer.getShadows().enabled );
	// a style sets the light to its own look, and the dialog shows it
	await page.getByRole( 'tab', { name: 'Light' } ).click();
	await page.evaluate( () => window.bonsai.lib.setShading( window.bonsai.context, { mode: 'clay' } ) );
	await expect( page.locator( '[data-group="surface"] select[data-key="surface"]' ) ).toHaveValue( 'clay' );
	expect( app.errors() ).toEqual( [] );

} );
