// This file was generated with the assistance of an AI coding tool.
//
// The built-in panels follow the project: the Project panel lists the
// model and hides it, the Spatial panel selects from a row, and the
// Properties panel shows the active object.

import { expect, test } from '@playwright/test';
import { openApp } from './helpers.mjs';

test( 'the panels follow the model and the selection', async ( { page } ) => {

	const app = await openApp( page );
	await page.evaluate( () => window.bonsai.run( 'model.loadSample' ) );
	const models = page.locator( '[aria-label="models"] .LabeledBoxItem' );
	await expect( models ).toHaveCount( 1 );

	// the Project panel hides the model in the project
	await models.first().locator( 'input[type="checkbox"]' ).uncheck();
	await expect.poll( () => page.evaluate( () => window.bonsai.project.saved.federation.models[ 0 ].visible ) ).toBe( false );
	await models.first().locator( 'input[type="checkbox"]' ).check();

	// open the tree down to a wall: its row selects it, and Properties shows it
	const tree = page.getByRole( 'tree' );
	const wall = tree.getByRole( 'treeitem', { name: /IfcWall/ } ).first();
	for ( let depth = 0; depth < 8 && ! await wall.count(); depth ++ ) {

		await tree.getByRole( 'button', { name: 'Expand', exact: true } ).first().click();

	}

	await wall.locator( '.TreeView-label' ).click();
	await expect.poll( () => page.evaluate( () => window.bonsai.project.current.active?.type ?? null ) ).toMatch( /^IfcWall/ );
	await expect.poll( () => page.evaluate( () => window.bonsai.project.current.selection.length ) ).toBe( 1 );
	await expect( page.locator( '.SummaryCard' ).first() ).toContainText( 'IfcWall' );
	await expect( wall ).toHaveClass( /is-selected/ );

	expect( app.errors() ).toEqual( [] );

} );
