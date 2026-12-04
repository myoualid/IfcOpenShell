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
	await page.waitForFunction( () => window.bonsai.project.current.navPreset === 'rhino' );
	await expect( dialog.locator( '.SettingsShortcut' ).first() ).toContainText( 'RMB' );

	await page.locator( '#RB_Settings' ).click();
	await expect( dialog ).toBeHidden();
	expect( app.errors() ).toEqual( [] );

} );

test( 'the shading menu sets the render mode and shows it', async ( { page } ) => {

	const app = await openApp( page );
	const bar = page.locator( '.ViewportShading' );
	await bar.locator( '.ViewportShading-options' ).click();
	const item = bar.locator( '.ViewportShading-item' ).first();
	const mode = await item.getAttribute( 'data-mode' );
	await item.click();
	await page.waitForFunction( ( m ) => window.bonsai.project.saved.render.mode === m, mode );
	await expect( item ).toHaveAttribute( 'aria-checked', 'true' );
	await expect( bar.locator( '.ViewportShading-menu' ) ).toBeHidden();
	expect( app.errors() ).toEqual( [] );

} );
