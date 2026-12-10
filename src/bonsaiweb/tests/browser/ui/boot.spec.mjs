// This file was generated with the assistance of an AI coding tool.
//
// The example app starts: the shell, the ribbon and the viewport show, and
// the page logs no error.

import { expect, test } from '@playwright/test';
import { openApp } from './helpers.mjs';

test( 'the app starts with no error', async ( { page } ) => {

	const app = await openApp( page );
	await expect( page.locator( 'canvas' ).first() ).toBeVisible();
	expect( await page.evaluate( () => window.__bootError ?? null ) ).toBeNull();
	expect( app.errors() ).toEqual( [] );

} );

test( 'the ribbon shows the built-in work modes', async ( { page } ) => {

	await openApp( page );
	const labels = await page.locator( '.RibbonWorkModes > .TabView-tabs > .Tab' ).allTextContents();
	expect( labels ).toEqual( expect.arrayContaining( [ 'Federation', 'Navigate', 'View' ] ) );

} );

test( 'a docked panel hides and shows by its id', async ( { page } ) => {

	const app = await openApp( page );
	const steps = await page.evaluate( () => {

		const { panelVisible, togglePanel, requestPanel } = window.bonsai;
		const seen = () => panelVisible( 'properties' );
		const out = [ seen() ];
		togglePanel( 'properties', false );
		out.push( seen() );
		requestPanel( 'properties' );
		out.push( seen() );
		togglePanel( 'properties' );
		out.push( seen() );
		return out;

	} );
	expect( steps ).toEqual( [ true, false, true, false ] );
	expect( app.errors() ).toEqual( [] );

} );
