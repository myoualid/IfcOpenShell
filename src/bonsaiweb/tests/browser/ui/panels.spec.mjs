// This file was generated with the assistance of an AI coding tool.
//
// The built-in panels follow the context: the Context panel lists the
// model, hides it and opens its live file, the Spatial panel selects from a
// row, and the Properties panel shows the active object.

import { expect, test } from '@playwright/test';
import { loadSample, openApp } from './helpers.mjs';

test( 'the panels follow the model and the selection', async ( { page } ) => {

	const app = await openApp( page );
	await loadSample( page );
	const models = page.locator( '[aria-label="models"] .LabeledBoxItem' );
	await expect( models ).toHaveCount( 1 );

	// the Context panel hides the model in the context
	await models.first().locator( 'input[type="checkbox"]' ).uncheck();
	await expect.poll( () => page.evaluate( () => window.bonsai.context.federation.models[ 0 ].visible ) ).toBe( false );
	await models.first().locator( 'input[type="checkbox"]' ).check();

	// a load only draws the model: its row opens the live file, which the tree needs
	expect( await page.evaluate( () => window.bonsai.context.models[ 0 ].live ) ).toBe( false );
	await models.first().locator( '[title="Open live file"]' ).click();
	await expect.poll( () => page.evaluate( () => window.bonsai.context.models[ 0 ].live ) ).toBe( true );

	// open the tree down to a wall: its row selects it, and Properties shows it
	const tree = page.getByRole( 'tree' );
	const wall = tree.getByRole( 'treeitem', { name: /IfcWall/ } ).first();
	for ( let depth = 0; depth < 8 && ! await wall.count(); depth ++ ) {

		await tree.getByRole( 'button', { name: 'Expand', exact: true } ).first().click();

	}

	await wall.locator( '.TreeView-label' ).click();
	await expect.poll( () => page.evaluate( () => window.bonsai.context.active?.type ?? null ) ).toMatch( /^IfcWall/ );
	await expect.poll( () => page.evaluate( () => window.bonsai.context.selection.length ) ).toBe( 1 );
	await expect( page.locator( '.SummaryCard' ).first() ).toContainText( 'IfcWall' );
	await expect( wall ).toHaveClass( /is-selected/ );

	// the same row closes the live file: the model stays drawn, its tree empties
	await models.first().locator( '[title="Close live file"]' ).click();
	await expect.poll( () => page.evaluate( () => window.bonsai.context.models[ 0 ].live ) ).toBe( false );
	await expect( tree.getByRole( 'treeitem', { name: /IfcWall/ } ) ).toHaveCount( 0 );
	expect( await page.evaluate( () => window.bonsai.context.models[ 0 ].drawn ) ).toBe( true );

	expect( app.errors() ).toEqual( [] );

} );
