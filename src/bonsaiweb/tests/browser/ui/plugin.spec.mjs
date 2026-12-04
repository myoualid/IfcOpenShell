// This file was generated with the assistance of an AI coding tool.
//
// A plugin (pages/counts.js) in the real shell: its ribbon group runs its
// operation, its panel follows the project, its data is saved with the
// project and undone with Ctrl+Z.

import { expect, test } from '@playwright/test';
import { openApp } from './helpers.mjs';

test( 'a plugin adds a work mode, a panel and saved data', async ( { page } ) => {

	const app = await openApp( page, '../tests/browser/ui/pages/plugin.html' );
	await page.locator( '.RibbonWorkModes > .TabView-tabs > .Tab', { hasText: 'Review' } ).click();
	await expect( page.locator( '#RB_plugin_counts_0_0' ) ).toBeVisible();
	await expect( page.locator( '#counts-text' ) ).toHaveText( '0 selected, 0 pinned' );

	await page.evaluate( async () => {

		await window.bonsai.run( 'model.loadSample' );
		await window.bonsai.run( 'object.selectByClass', { ifcClass: 'IfcWall' } );

	} );
	await expect( page.locator( '#counts-text' ) ).toHaveText( /^[1-9]\d* selected, 0 pinned$/ );
	await page.locator( '#RB_plugin_counts_0_0' ).click();
	await expect( page.locator( '#counts-text' ) ).toHaveText( /selected, [1-9]\d* pinned$/ );
	expect( await page.evaluate( () => window.bonsai.project.saved.plugins.counts.version ) ).toBe( 1 );

	await page.keyboard.press( 'Control+z' );
	await expect( page.locator( '#counts-text' ) ).toHaveText( /selected, 0 pinned$/ );
	// the panel button of the group shows and hides the panel
	await page.locator( '#RB_plugin_counts_0_1' ).click();
	expect( await page.evaluate( () => window.bonsai.panelVisible( 'counts' ) ) ).toBe( false );
	expect( app.errors() ).toEqual( [] );

} );
