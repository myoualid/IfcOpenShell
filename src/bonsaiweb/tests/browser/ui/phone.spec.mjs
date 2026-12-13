// This file was generated with the assistance of an AI coding tool.
//
// The apps on a phone (390 × 844 pixels). A phone is a small screen by the
// rule of the GUI (isCompact): the page never scrolls sideways, the 3D view
// fills the page, and a bar at the foot opens one panel at a time.
//
//   each app    fits the width; with a 3D view, its bar shows: the sheet bar
//               of the GUI, or the bar of the workspace
//   Structural  the bar opens the model or the tables; a row of a table
//               selects its member, and the inspector takes their place
//   Coordinate  the bar opens the clash sets or the review; the clash that a
//               run shows takes their place, and its close button goes back
//   Review      the tabs, the search and the list fit the width; the details
//               show only for a selection

import { expect, test } from '@playwright/test';
import { openApp } from './helpers.mjs';

test.use( { viewport: { width: 390, height: 844 } } );

const sideways = ( page ) => page.evaluate( () => document.documentElement.scrollWidth - innerWidth );
const dock = ( page, name ) => page.locator( '.SheetBar' ).getByRole( 'button', { name } );

const APPS = [
	[ 'Zero', '/apps/zero/index.html?src=../files/ifc/window_wall.ifc', '.World.is-compact .LayoutToggle-compact' ],
	[ 'Bunny', '/apps/bunny/index.html', '.World.is-compact .LayoutToggle-compact' ],
	[ 'Construction', '/apps/construction/index.html', '.World.is-compact .LayoutToggle-compact' ],
	[ 'Coordinate', '/apps/coordinate/index.html', '.is-compact > .SheetBar' ],
	[ 'Structural', '/apps/structural/index.html', '.is-compact > .SheetBar' ],
	[ 'World', '/apps/world/index.html', null ],
	[ 'Review', '/apps/review/index.html', '.cp-review.is-compact' ],
];

for ( const [ name, path, bar ] of APPS ) {

	test( `${ name } fits a phone`, async ( { page } ) => {

		const app = await openApp( page, path );
		if ( bar ) await expect( page.locator( bar ) ).toBeVisible();
		expect( await sideways( page ) ).toBe( 0 );
		expect( app.errors() ).toEqual( [] );

	} );

}

test( 'Structural on a phone: the bar opens the model or the tables, and a selection opens the inspector', async ( { page } ) => {

	const app = await openApp( page, '/apps/structural/index.html?src=../files/ifc/portal_frame.ifc' );
	await expect( page.locator( '.Overlay .Member' ) ).toHaveCount( 3, { timeout: 60_000 } );
	// the view alone, with the toolbar at the top and the bar at the foot
	await expect( page.locator( '.Toolbar' ) ).toBeVisible();
	await expect( page.locator( '.Side' ) ).toBeHidden();
	await expect( page.locator( '.Tables' ) ).toBeHidden();
	expect( await sideways( page ) ).toBe( 0 );

	// one panel at a time
	await dock( page, 'Model' ).click();
	await expect( page.locator( '.Side' ) ).toBeVisible();
	await dock( page, 'Tables' ).click();
	await expect( page.locator( '.Side' ) ).toBeHidden();
	await expect( page.locator( '.Tables' ) ).toBeVisible();

	// a member of the table: the inspector takes the place of the tables
	await page.locator( '.Tables .Sheet-row' ).first().click();
	await expect( page.locator( '.Inspector' ) ).toBeVisible();
	await expect( page.locator( '.Tables' ) ).toBeHidden();
	await page.locator( '.Inspector' ).getByRole( 'button', { name: 'Close' } ).click();
	await expect( page.locator( '.Tables' ) ).toBeVisible();
	expect( app.errors() ).toEqual( [] );

} );

test( 'Coordinate on a phone: the bar opens the clash sets or the review, and the clash takes their place', async ( { page } ) => {

	const app = await openApp( page, '/apps/coordinate/index.html?src=../files/ifc/window_wall.ifc' );
	await expect.poll( () => page.evaluate( () => window.bonsai.context.models.length ), { timeout: 60_000 } ).toBe( 1 );
	await expect( page.locator( '.Side' ) ).toBeHidden();
	await expect( page.locator( '.Rail' ) ).toBeHidden();
	expect( await sideways( page ) ).toBe( 0 );

	// a run shows the first clash, over the clash sets
	await dock( page, 'Clash sets' ).click();
	await page.getByRole( 'button', { name: 'New clash set' } ).click();
	await page.getByRole( 'button', { name: 'Run clash set' } ).click();
	await expect( page.locator( '.Inspector .Lead' ) ).toHaveText( 'Window protrudes into Wall', { timeout: 60_000 } );
	await expect( page.locator( '.Side' ) ).toBeHidden();

	// back to the list, then the review
	await page.getByRole( 'button', { name: 'Back to the list' } ).click();
	await expect( page.locator( '.Side' ) ).toBeVisible();
	await dock( page, 'Review' ).click();
	await expect( page.locator( '.Review .Sheet-row' ) ).toHaveCount( 1 );
	await expect( page.locator( '.Side' ) ).toBeHidden();
	expect( await sideways( page ) ).toBe( 0 );
	expect( app.errors() ).toEqual( [] );

} );

test( 'Review on a phone: the tabs and the list fit the width, and the details show for a selection only', async ( { page } ) => {

	const app = await openApp( page, '/apps/review/index.html?src=../files/ifc/review-programme.ifc' );
	await expect( page.locator( '.cp-review-tab', { hasText: 'Schedule' } ) ).toBeVisible();
	await expect( page.locator( '.cp-review-search' ) ).toBeVisible();
	// the look and the currency stay on a computer
	await expect( page.locator( '.cp-review-head .is-look' ).first() ).toBeHidden();
	await expect( page.locator( '.cp-review-inspector' ) ).toBeHidden();
	expect( await sideways( page ) ).toBe( 0 );

	// a task selected: its details under the list
	await page.goto( '/apps/review/index.html?src=../files/ifc/review-programme.ifc&tab=schedule&select=task:A.F.S' );
	await expect( page.locator( '.cp-review-inspector' ) ).toBeVisible( { timeout: 30_000 } );
	expect( await sideways( page ) ).toBe( 0 );
	expect( app.errors() ).toEqual( [] );

} );
