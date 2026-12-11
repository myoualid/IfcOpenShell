// This file was generated with the assistance of an AI coding tool.
//
// The built-in panels follow the context: the Federation panel lists the
// model, hides it with the eye and opens its live file with the Edit switch, the
// Spatial panel selects from a row, and the Properties panel shows the
// active object, with a note when its IFC data is closed.

import { expect, test } from '@playwright/test';
import { loadSample, openApp } from './helpers.mjs';

test( 'the panels follow the model and the selection', async ( { page } ) => {

	// Zero: no model is kept live there, so the Edit switch can close the last live file
	const app = await openApp( page, '/apps/zero/index.html' );
	await loadSample( page );
	const models = page.locator( '[aria-label="models"] .LabeledBoxItem' );
	await expect( models ).toHaveCount( 1 );

	// the eye hides the model in the context, and its row is dim
	await models.first().locator( '[title="Hide"]' ).click();
	await expect.poll( () => page.evaluate( () => window.bonsai.context.federation.models[ 0 ].visible ) ).toBe( false );
	await expect( models.first() ).toHaveClass( /is-hidden/ );
	await models.first().locator( '[title="Show"]' ).click();
	await expect( models.first() ).not.toHaveClass( /is-hidden/ );

	// a load only draws the model: the Edit switch of its row opens the live file, which the tree needs
	expect( await page.evaluate( () => window.bonsai.context.models[ 0 ].live ) ).toBe( false );
	await models.first().getByRole( 'switch' ).check();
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

	// the Edit switch closes the live file: the model stays drawn, its tree empties
	const note = page.locator( '.PropertiesNote' );
	await expect( note ).toBeHidden();
	await models.first().getByRole( 'switch' ).uncheck();
	await expect.poll( () => page.evaluate( () => window.bonsai.context.models[ 0 ].live ) ).toBe( false );
	await expect( tree.getByRole( 'treeitem', { name: /IfcWall/ } ) ).toHaveCount( 0 );
	expect( await page.evaluate( () => window.bonsai.context.models[ 0 ].drawn ) ).toBe( true );

	// Properties says that the IFC data is closed, and its button opens it again
	await expect( note ).toBeVisible();
	await note.getByRole( 'button', { name: /Open IFC data/ } ).click();
	await expect.poll( () => page.evaluate( () => window.bonsai.context.models[ 0 ].live ) ).toBe( true );
	await expect( note ).toBeHidden();
	await expect( models.first().getByRole( 'switch' ) ).toBeChecked();

	expect( app.errors() ).toEqual( [] );

} );
