// This file was generated with the assistance of an AI coding tool.
//
// The rule of each app (apps/README.md), one test for each:
//
//   Zero      an .ifc draws with the worker and no live file; an .ifcview
//             draws with no worker; the page asks for no file of ifcopenshell
//   Bunny     the visit starts with the bunny; a model draws with no live
//             file; the user opens it, edits it with ifcopenshell/api in a
//             step, undoes, and closes it
//   Sessions  the start of an app lists the unsaved work of earlier visits
//   World     a tileset streams on the globe: the finer tiles replace their
//             parent near the ground; the page asks for no file of
//             ifcopenshell and starts no worker
//   Coordinate  a clash set runs in the worker; the clash shows in the view,
//             a key sets its status, the spreadsheet edits it, and the
//             check box of a group changes all its clashes
//   Entry page  each site has a page and a plan; the plan shows with the pointer
//   Structural  the start gives a choice of example; the analysis model of the
//             one picked draws over the view; a node of
//             the table gets a support and a load, one undo step each, and
//             undo takes them back
//   Review    the programme of an IFC with no viewer; the progress entered
//             is in the context; with no model, the tabs show empty

import { expect, test } from '@playwright/test';
import { loadSample, openApp } from './helpers.mjs';

// the paths that a page asks for
function requests( page ) {

	const paths = [];
	page.on( 'request', ( request ) => paths.push( new URL( request.url() ).pathname ) );
	return paths;

}

const ifcopenshellFiles = ( paths ) => paths.filter( ( path ) => /\/node_modules\/(ifcopenshell|@ifcopenshell|@aeco-dev\/ifcopenshell)\//.test( path ) );
const workerFiles = ( paths ) => paths.filter( ( path ) => /\/assets\/(ifc-worker\.js|wasm\/)/.test( path ) );
const drawn = ( page ) => page.evaluate( () => window.bonsai.context.models.map( ( model ) => ( { drawn: model.drawn, live: model.live } ) ) );

test( 'Zero draws an .ifc and an .ifcview, and the page asks for no file of ifcopenshell', async ( { page, context } ) => {

	const asked = requests( page );
	const app = await openApp( page, '/apps/zero/index.html' );
	await loadSample( page );
	expect( await drawn( page ) ).toEqual( [ { drawn: true, live: false } ] );
	expect( workerFiles( asked ).length, 'the worker makes the geometry of the .ifc' ).toBeGreaterThan( 0 );
	expect( ifcopenshellFiles( asked ) ).toEqual( [] );
	expect( app.errors() ).toEqual( [] );

	// the .ifcview that the worker made, which the view cache of the page keeps
	const view = await page.evaluate( async () => {

		const ifc = new Uint8Array( await ( await fetch( '../files/ifc/window_wall.ifc' ) ).arrayBuffer() );
		return [ ...( await window.bonsai.lib.opfsViewCache().get( ifc ) ).data ];

	} );

	const second = await context.newPage();
	const askedAgain = requests( second );
	await openApp( second, '/apps/zero/index.html' );
	await second.evaluate( ( bytes ) => window.bonsai.lib.loadModel( window.bonsai.context, new File( [ new Uint8Array( bytes ) ], 'window_wall.ifcview' ) ), view );
	// drawn comes from the viewer when it has read the .ifcview, after loadModel returns
	await expect.poll( () => drawn( second ) ).toEqual( [ { drawn: true, live: false } ] );
	expect( workerFiles( askedAgain ), 'an .ifcview needs no worker' ).toEqual( [] );
	expect( ifcopenshellFiles( askedAgain ) ).toEqual( [] );

} );

test( 'Bunny keeps one model live and edits it in a step with ifcopenshell/api', async ( { page } ) => {

	const app = await openApp( page, '/apps/bunny/index.html' );
	// a visit that starts with no model shows the bunny of the viewer, which is no unsaved work
	await expect.poll( () => drawn( page ) ).toEqual( [ { drawn: true, live: false } ] );
	expect( await page.evaluate( () => window.bonsai.lib.isDirty( window.bonsai.context ) ) ).toBe( false );
	await loadSample( page );
	// the first model with an .ifc opens its live file, and its Edit switch does not close it
	await expect.poll( () => drawn( page ) ).toEqual( [ { drawn: true, live: false }, { drawn: true, live: true } ] );
	const edit = page.locator( '[aria-label="models"]' ).getByRole( 'switch' ).last();
	await expect( edit ).toBeChecked();
	await expect( edit ).toBeDisabled();

	// select the wall, then the button of the app writes its description
	const guid = await page.evaluate( async () => {

		const { lib, context } = window.bonsai;
		const wall = lib.liveFile( context, context.models[ 1 ].id ).byType( 'IfcWall' )[ 0 ].get( 'GlobalId' );
		await lib.reveal( context, wall );
		return wall;

	} );
	const reviewed = () => page.evaluate( ( wall ) => window.bonsai.lib.findEntity( window.bonsai.context, wall ).entity.get( 'Description' ), guid );
	const before = await reviewed();
	await page.locator( '#RB_MarkReviewed' ).click();
	await expect.poll( reviewed ).toBe( 'Reviewed' );
	await page.evaluate( () => window.bonsai.lib.undo( window.bonsai.context ) );
	await expect.poll( reviewed ).toBe( before );

	expect( app.errors() ).toEqual( [] );

} );

test( 'an app shows the unsaved sessions of earlier visits, and the user opens one or starts a new one', async ( { page } ) => {

	const app = await openApp( page, '/apps/bunny/index.html' );
	await loadSample( page );
	// the copy that autosave writes for this visit
	await page.evaluate( () => window.bonsai.lib.writeContext( window.bonsai.context, window.bonsai.lib.opfsStorage( 'autosave-1' ) ) );

	const sessions = page.getByRole( 'dialog' ).filter( { hasText: 'Unsaved work' } );
	const rows = sessions.locator( '.SessionList-item' );
	const reload = async () => {

		await page.reload();
		await expect( sessions ).toBeVisible();

	};

	const models = () => page.evaluate( () => window.bonsai.context.models.length );

	await reload();
	await expect( rows ).toHaveCount( 1 );
	await expect( rows.first() ).toContainText( 'window_wall.ifc' );
	await rows.first().getByRole( 'button', { name: 'Open' } ).click();
	await expect( sessions ).toBeHidden();
	// the bunny of the start and the sample
	await expect.poll( models ).toBe( 2 );

	// a new session keeps the copy
	await reload();
	await sessions.getByRole( 'button', { name: 'New session' } ).click();
	await expect( sessions ).toBeHidden();
	await page.waitForFunction( () => window.bonsai?.ready === true );
	// a new session starts with the bunny
	await expect.poll( models ).toBe( 1 );

	// Delete removes it, and the dialog closes with the last row
	await reload();
	await rows.first().getByRole( 'button', { name: 'Delete this unsaved work' } ).click();
	await expect( sessions ).toBeHidden();
	await page.reload();
	await page.waitForFunction( () => window.bonsai?.ready === true );
	await expect( sessions ).toHaveCount( 0 );
	expect( await page.evaluate( async () => ( await window.bonsai.lib.recoveryCopies() ).length ) ).toBe( 0 );

	expect( app.errors() ).toEqual( [] );

} );

test( 'World streams a tileset on the globe, with no ifcopenshell and no worker', async ( { page } ) => {

	const asked = requests( page );
	const app = await openApp( page, '/apps/world/index.html?distance=3000' );
	const progress = () => page.evaluate( () => window.bonsai.lib.tileProgress( window.bonsai.context ) );
	// near the ground: the globe and the four tiles of zoom 13, which replace their parent
	await expect.poll( async () => ( await progress() ).shown, { timeout: 30_000 } ).toEqual( { 'globe 0': 1, 'site 13': 4 } );

	// the sidecar of a tile object, and the colours by category
	const values = await page.evaluate( () => window.bonsai.lib.tileInfo( window.bonsai.context, 'building.height:site/13/3940/3270' ) );
	expect( values ).toMatchObject( { name: 'Block 13/3940/3270', Height: '60 m' } );
	await page.evaluate( () => window.bonsai.lib.setTileColors( window.bonsai.context, { 'building.height': '#ff3030' } ) );

	// far out: the globe only
	await page.evaluate( () => window.bonsai.lib.flyTo( window.bonsai.context, { lat: 34.02, lon: - 6.84, distance: 1.6e7, tilt: 89.5 }, 0 ) );
	await expect.poll( async () => ( await progress() ).shown, { timeout: 30_000 } ).toEqual( { 'globe 0': 1 } );

	expect( workerFiles( asked ) ).toEqual( [] );
	expect( ifcopenshellFiles( asked ) ).toEqual( [] );
	expect( app.errors() ).toEqual( [] );

} );

test( 'Coordinate finds a clash in the worker, shows it, and edits one clash or a group', async ( { page } ) => {

	const app = await openApp( page, '/apps/coordinate/index.html?src=../files/ifc/window_wall.ifc' );
	await expect.poll( () => drawn( page ), { timeout: 60_000 } ).toEqual( [ { drawn: true, live: false } ] );

	await page.getByRole( 'button', { name: 'New clash set' } ).click();
	await page.getByRole( 'button', { name: 'Run clash set' } ).click();
	// the sample: the window goes 50 mm into its wall; the first clash shows at once
	const row = page.locator( '.Review .Sheet-row' );
	await expect( row ).toHaveCount( 1, { timeout: 60_000 } );
	await expect( page.locator( '.Inspector .Lead' ) ).toHaveText( 'Window protrudes into Wall' );
	await expect( page.locator( '.Tag' ) ).toHaveText( '50 mm' );
	await expect( page.locator( '.Kpi.k-open .Kpi-value' ) ).toHaveText( '1' );
	// grouped by storey: one header above the row
	await expect( page.locator( '.Review .Sheet-group' ) ).toHaveText( /My Storey/ );

	// a key sets the status; a cell of the spreadsheet takes a name
	await page.locator( 'body' ).press( '3' );
	await expect( row.locator( '.Status' ) ).toHaveText( 'Reviewed' );
	const assignee = row.locator( 'td' ).nth( 7 );
	await assignee.dblclick();
	await page.locator( '.Review .Sheet-edit' ).fill( 'Sam' );
	await page.locator( '.Review .Sheet-edit' ).press( 'Enter' );
	await expect( assignee ).toHaveText( 'Sam' );

	// the box of the group checks its clashes; the bar changes them all
	await page.locator( '.Review .Sheet-group .Sheet-check' ).check();
	await expect( page.locator( '.Batch-count' ) ).toHaveText( '1 clash checked' );
	await page.locator( '.Batch select' ).selectOption( 'approved' );
	await expect( row.locator( '.Status' ) ).toHaveText( 'Approved' );
	await expect( page.locator( '.Kpi.k-approved .Kpi-value' ) ).toHaveText( '1' );

	// H hides the panels
	await page.locator( 'body' ).press( 'h' );
	await expect( page.locator( '.Hud' ) ).toHaveClass( /is-hidden/ );
	expect( app.errors() ).toEqual( [] );

} );

test( 'the entry page gives a page and a plan for each site', async ( { page, request } ) => {

	await page.goto( '/index.html' );
	const sites = page.locator( '.Site' );
	const names = await sites.evaluateAll( ( items ) => items.map( ( item ) => item.dataset.site ) );
	expect( names ).toEqual( [ 'zero', 'bunny', 'coordinate', 'structural', 'world', 'construction', 'review' ] );

	for ( const name of names ) {

		const site = page.locator( `.Site[data-site="${ name }"]` );
		for ( const link of await site.locator( 'a' ).all() ) {

			const address = new URL( await link.getAttribute( 'href' ), page.url() );
			expect( address.pathname ).toBe( `/apps/${ name }/` );
			expect( ( await request.get( `${ address.origin }${ address.pathname }index.html` ) ).ok(), address.pathname ).toBe( true );

		}

		await site.hover();
		await expect( page.locator( '.Plan.is-on' ) ).toHaveAttribute( 'data-site', name );

	}

} );

test( 'Structural draws the analysis model, and edits a support and a load in undo steps', async ( { page } ) => {

	// the start: a choice of example
	const app = await openApp( page, '/apps/structural/index.html' );
	await expect( page.locator( '.Example' ) ).toHaveText( [ /Office building/, /Truss footbridge/, /Portal frame/ ] );
	await page.locator( '.Example', { hasText: 'Portal frame' } ).click();
	// the portal frame: three members, four nodes, two fixed supports, a line load and a moment in the dead load case
	await expect( page.locator( '.Overlay .Member' ) ).toHaveCount( 3, { timeout: 60_000 } );
	await expect( page.locator( '.Overlay .Node' ) ).toHaveCount( 4 );
	await expect( page.locator( '.Overlay .Support.is-Fixed.is-bar' ) ).toHaveCount( 2 );
	// the moment of the beam: a fill for each sign, hogging at the ends and sagging in the middle
	await expect( page.locator( '.Overlay .Fill.is-negative' ) ).not.toHaveCount( 0 );
	await expect( page.locator( '.Overlay .Fill.is-positive' ) ).not.toHaveCount( 0 );
	await expect( page.locator( '.Overlay .Load' ) ).toHaveText( '-12 kN/m' );

	// node N2: pinned, then a point load in the dead load case
	await page.getByRole( 'tab', { name: 'Nodes' } ).click();
	await page.getByRole( 'row', { name: 'N2 0 0 4' } ).click();
	await page.locator( '.Inspector' ).getByRole( 'button', { name: 'Pinned' } ).click();
	await expect( page.locator( '.Overlay .Support.is-Pinned.is-triangle' ) ).toHaveCount( 1 );
	// the analysis in the page runs again: the new support has a reaction, in the view and in the table
	await page.getByRole( 'tab', { name: 'Reactions' } ).click();
	await expect( page.getByRole( 'row', { name: /N2/ } ) ).toHaveCount( 1 );
	await page.locator( '.Toolbar' ).getByRole( 'button', { name: 'R', exact: true } ).click();
	await expect( page.locator( '.Overlay .Reaction' ) ).toHaveCount( 3 );
	await page.locator( '.Inspector' ).getByRole( 'button', { name: 'Add point load' } ).click();
	await expect( page.locator( '.Inspector' ) ).toContainText( 'ForceZ -1 kN' );

	// one undo step each
	await page.locator( 'body' ).press( 'Control+z' );
	await page.locator( 'body' ).press( 'Control+z' );
	await expect( page.locator( '.Overlay .Support.is-Pinned.is-triangle' ) ).toHaveCount( 0 );
	expect( await page.evaluate( () => window.bonsai.state.analyses[ 0 ].model.loads.length ) ).toBe( 2 );
	expect( app.errors() ).toEqual( [] );

} );

test( 'Review shows the programme of an IFC with no viewer, and the progress entered is in the context', async ( { page } ) => {

	const asked = requests( page );
	const app = await openApp( page, '/apps/review/index.html?src=../files/ifc/review-programme.ifc&tab=schedule&select=task:A.F.S' );
	expect( await page.evaluate( () => window.bonsai.error ?? null ) ).toBe( null );
	expect( workerFiles( asked ), 'no geometry: the page has no viewer' ).toEqual( [] );
	await expect( page.locator( '.cp-review' ) ).toBeVisible();
	await expect( page.getByText( 'Slab', { exact: true } ).first() ).toBeVisible();

	const progress = () => page.evaluate( () => window.bonsai.context.plugins.review?.data.progress ?? {} );
	await page.getByRole( 'button', { name: 'Half' } ).click();
	await expect.poll( progress ).toEqual( { 'A.F.S': 0.5 } );
	await page.evaluate( () => window.bonsai.lib.undo( window.bonsai.context ) );
	await expect.poll( progress ).toEqual( {} );
	expect( app.errors() ).toEqual( [] );

} );

test( 'Review shows its tabs with no model, and opens an .ifc dropped on the page', async ( { page } ) => {

	const app = await openApp( page, '/apps/review/index.html' );
	await expect( page.locator( '.cp-review' ) ).toBeVisible();
	await expect( page.getByRole( 'button', { name: 'Open IFC…' } ) ).toBeVisible();
	await expect( page.getByText( 'No task matches.' ) ).toBeVisible();
	await page.evaluate( async () => {

		const blob = await ( await fetch( '../files/ifc/review-programme.ifc' ) ).blob();
		const data = new DataTransfer();
		data.items.add( new File( [ blob ], 'review-programme.ifc' ) );
		window.dispatchEvent( new DragEvent( 'drop', { dataTransfer: data, cancelable: true } ) );

	} );
	await expect( page.getByText( 'Slab', { exact: true } ).first() ).toBeVisible();
	await expect( page.locator( '.cp-review' ) ).toHaveCount( 1 );
	expect( await page.evaluate( () => window.bonsai.programme.tasks.length ) ).toBe( 3 );
	expect( app.errors() ).toEqual( [] );

} );
