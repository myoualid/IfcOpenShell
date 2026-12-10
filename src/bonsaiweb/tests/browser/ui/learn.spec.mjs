// This file was generated with the assistance of an AI coding tool.
//
// The lessons of docs/learn/: each lesson opens, and each of its cells runs
// in order with no error and writes an output.

import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const lessons = JSON.parse( readFileSync( new URL( '../../../docs/learn/lessons.json', import.meta.url ), 'utf8' ) );

for ( const lesson of lessons ) {

	test( `the lesson "${ lesson.title }" runs each of its cells`, async ( { page } ) => {

		const errors = [];
		page.on( 'pageerror', ( error ) => errors.push( error.message ) );
		await page.goto( `/docs/learn/index.html#${ lesson.file }` );
		await page.waitForFunction( ( file ) => window.learnReady === file, lesson.file, { timeout: 60_000 } );

		const cells = page.locator( '.Cell' );
		const count = await cells.count();
		expect( count ).toBeGreaterThan( 0 );
		for ( let index = 0; index < count; index ++ ) {

			const cell = cells.nth( index );
			await cell.locator( '.Run' ).click();
			await expect( cell ).toHaveAttribute( 'data-state', /done|error/, { timeout: 60_000 } );
			expect( { cell: index, state: await cell.getAttribute( 'data-state' ), output: await cell.locator( '.Output' ).textContent() } ).toMatchObject( { cell: index, state: 'done', output: /\S/ } );

		}

		expect( errors ).toEqual( [] );

	} );

}
