// This file was generated with the assistance of an AI coding tool.
//
// The measure tool in the real viewer: a click picks the surface point
// (viewer pickSurface), the hint shows the viewer's readout (viewer
// measure), the overlay draws its segments, and the volume mode reports the
// mesh volume of the selection (viewer volumeOf).

import { expect, test } from '@playwright/test';
import { openApp } from './helpers.mjs';

async function withSample( page ) {

	const app = await openApp( page );
	await page.evaluate( () => window.bonsai.ops.run( 'model.loadSample' ) );
	await page.waitForTimeout( 500 );   // the first frames of the model
	return app;

}

test( 'two clicks on the model measure a length', async ( { page } ) => {

	const app = await withSample( page );
	await page.evaluate( () => window.bonsai.ops.run( 'pointer.set', { mode: 'measure.length' } ) );
	// Two pixels on the model, in page coordinates.
	const [ first, second ] = await page.evaluate( async () => {

		const api = window.bonsai.tool.Viewer.api();
		const r = api.canvas().getBoundingClientRect();
		const found = [];
		for ( let i = 1; i < 10 && found.length < 2; i ++ ) {

			for ( let j = 1; j < 10 && found.length < 2; j ++ ) {

				const x = r.width * i / 10;
				const y = r.height * j / 10;
				if ( await api.pickSurface( x, y ) ) found.push( { x: r.left + x, y: r.top + y } );

			}

		}

		return found;

	} );
	await page.mouse.click( first.x, first.y );
	await page.mouse.click( second.x, second.y );

	await expect.poll( () => page.evaluate( () => window.bonsai.state.get().session.measure.points.length ) ).toBe( 2 );
	const normals = await page.evaluate( () => window.bonsai.state.get().session.measure.normals );
	for ( const n of normals ) expect( Math.hypot( ...n ) ).toBeCloseTo( 1, 2 );
	await expect( page.locator( '#viewer-tool-hint' ) ).toContainText( 'Length: ' );
	await expect.poll( () => page.locator( '#measure-overlay line' ).count() ).toBeGreaterThan( 0 );

	await page.keyboard.press( 'Backspace' );
	await expect.poll( () => page.evaluate( () => window.bonsai.state.get().session.measure.points.length ) ).toBe( 1 );
	await page.keyboard.press( 'Escape' );
	await expect.poll( () => page.evaluate( () => window.bonsai.state.get().session.measure?.mode ?? null ) ).toBe( null );
	expect( app.errors() ).toEqual( [] );

} );

test( 'the volume mode gives the volume of the selection', async ( { page } ) => {

	const app = await withSample( page );
	await page.evaluate( async () => {

		await window.bonsai.ops.run( 'object.selectByClass', { ifcClass: 'IfcWall' } );
		await window.bonsai.ops.run( 'pointer.set', { mode: 'measure.volume' } );

	} );
	const line = await page.evaluate( () => window.bonsai.tool.Measure.readout().lines[ 0 ] );
	const [ , volume, count ] = line.match( /^Volume: ([\d.]+) m³ {2}\((\d+) objects?\)$/ );
	expect( Number( count ) ).toBeGreaterThan( 0 );
	expect( Number( volume ) ).toBeGreaterThan( 0 );
	expect( app.errors() ).toEqual( [] );

} );
