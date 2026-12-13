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
//   Structural  the start gives a choice of example; the analysis model of the
//             one picked draws over the view; a node of
//             the table gets a support and a load, one undo step each, and
//             undo takes them back
//   Drawings  a model with no drawing opens on a plan, cut by the SVG
//             serializer: each line has its GlobalId; a dimension goes in
//             one undo step, the linework stays; a sheet is a new page
//   Model     the example house of the starter library; a wall drawn with
//             two clicks on the plane of the storey is one undo step; a
//             type opens in the editor with its layers
//   Entry page  each site has a page and a plan; the plan shows with the pointer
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

test( 'Drawings opens a model on a plan page, adds a dimension in an undo step, and puts the plan on a sheet', async ( { page } ) => {

	const app = await openApp( page, '/apps/drawings/index.html?src=../files/ifc/window_wall.ifc' );
	// a model with no drawing starts with a plan: the two walls join in one cut, and each group has the GlobalId of its element
	const paper = page.locator( '.Page > svg' );
	await expect( paper.locator( 'g.cut.joined.IfcWall' ) ).toHaveCount( 1, { timeout: 60_000 } );
	expect( await paper.locator( 'g.projection.IfcDoor' ).count() ).toBeGreaterThan( 0 );
	const guids = await paper.locator( 'g[ifc\\:guid]' ).evaluateAll( ( items ) => items.map( ( item ) => item.getAttribute( 'ifc:guid' ) ) );
	expect( guids.every( ( guid ) => /^[0-9A-Za-z_$]{22}$/.test( guid ) ) ).toBe( true );
	await expect( page.locator( '.Thumb' ) ).toHaveCount( 1 );
	const before = await page.evaluate( () => window.bonsai.state.linework.size );

	// a dimension: one drag on the page, one undo step, and no new linework
	await page.getByRole( 'button', { name: 'Dimension', exact: true } ).click();
	const box = await paper.boundingBox();
	await page.mouse.move( box.x + box.width * 0.3, box.y + box.height * 0.92 );
	await page.mouse.down();
	await page.mouse.move( box.x + box.width * 0.7, box.y + box.height * 0.92, { steps: 5 } );
	await page.mouse.up();
	await expect( paper.locator( 'g.IfcAnnotation.DIMENSION' ) ).toHaveCount( 1 );
	await expect( page.locator( '.Comments li' ) ).toHaveCount( 1 );
	expect( await page.evaluate( () => window.bonsai.state.linework.size ) ).toBe( before );
	await page.getByRole( 'button', { name: 'Undo' } ).click();
	await expect( paper.locator( 'g.IfcAnnotation.DIMENSION' ) ).toHaveCount( 0 );

	// a sheet with the plan on it: a second page
	await page.getByRole( 'button', { name: 'New page', exact: true } ).click();
	await page.getByRole( 'menuitem', { name: 'Sheet with this page' } ).click();
	await expect( page.locator( '.Thumb' ) ).toHaveCount( 2 );
	await expect( paper.locator( 'svg.view' ) ).toHaveCount( 1 );
	await expect( paper.locator( '.titleblock' ) ).toContainText( 'A01' );
	// the drawing has its title under it, and its reference in the book
	await expect( paper.locator( '.viewtitle' ) ).toContainText( 'My Storey plan' );
	await expect( page.locator( '.Thumb .Ref' ) ).toHaveText( '1/A01' );
	expect( app.errors() ).toEqual( [] );

} );

test( 'Drawings draws a section on the plan, opens it from its marker, and lists the doors in a schedule on a sheet', async ( { page } ) => {

	const app = await openApp( page, '/apps/drawings/index.html?src=../files/ifc/window_wall.ifc' );
	const paper = page.locator( '.Page > svg' );
	await expect( paper.locator( 'g.cut.joined.IfcWall' ) ).toHaveCount( 1, { timeout: 60_000 } );

	// the section tool: a line across the plan makes a section, and its marker shows on the plan
	await page.getByRole( 'button', { name: 'Section', exact: true } ).click();
	const box = await paper.boundingBox();
	await page.mouse.move( box.x + box.width * 0.05, box.y + box.height * 0.6 );
	await page.mouse.down();
	await page.mouse.move( box.x + box.width * 0.95, box.y + box.height * 0.6, { steps: 5 } );
	await page.mouse.up();
	await expect( paper.locator( '.marker.SECTION' ) ).toHaveCount( 1 );
	await expect( page.locator( '.BookHead' ) ).toHaveText( [ 'Plans', 'Sections' ] );

	// a double-click on the marker opens the section; it shows the level of the storey
	await page.getByRole( 'button', { name: 'Select', exact: true } ).click();
	await paper.locator( '.marker.SECTION text' ).first().dblclick( { force: true } );
	await expect( page.locator( '.Title' ) ).toHaveText( 'Section A' );
	await expect( paper.locator( '.markers .STOREY' ) ).toHaveCount( 1, { timeout: 60_000 } );

	// a schedule of the doors: the two doors are one row with a count of 2
	await page.getByRole( 'button', { name: 'New page', exact: true } ).click();
	await page.getByRole( 'menuitem', { name: /^Doors \(2\)/ } ).click();
	await expect( page.locator( '.Title' ) ).toHaveText( 'Door schedule' );
	await expect( paper.locator( 'text.cell' ).first() ).toHaveText( '2' );

	// on a sheet
	await page.getByRole( 'button', { name: 'New page', exact: true } ).click();
	await page.getByRole( 'menuitem', { name: 'Sheet with this page' } ).click();
	await expect( paper.locator( 'svg.view .schedule' ) ).toHaveCount( 1 );
	expect( app.errors() ).toEqual( [] );

} );

test( 'Drawings makes a plan of each storey, hides its markers, crops it, and lines it up on a sheet', async ( { page } ) => {

	const app = await openApp( page, '/apps/drawings/index.html?src=../files/ifc/window_wall.ifc' );
	const paper = page.locator( '.Page > svg' );
	await expect( paper.locator( 'g.cut.joined.IfcWall' ) ).toHaveCount( 1, { timeout: 60_000 } );

	// a plan of each storey: this model has one
	await page.getByRole( 'button', { name: 'New page', exact: true } ).click();
	await page.getByRole( 'menuitem', { name: /A plan of each storey \(1\)/ } ).click();
	await expect( page.locator( '.Title' ) ).toHaveText( 'My Storey' );
	await expect( paper.locator( 'g.cut.joined.IfcWall' ) ).toHaveCount( 1, { timeout: 60_000 } );

	// a section on it; the page can hide the section markers, and the IFC file keeps the choice
	await page.getByRole( 'button', { name: 'Section', exact: true } ).click();
	const box = await paper.boundingBox();
	await page.mouse.move( box.x + box.width * 0.05, box.y + box.height * 0.6 );
	await page.mouse.down();
	await page.mouse.move( box.x + box.width * 0.95, box.y + box.height * 0.6, { steps: 5 } );
	await page.mouse.up();
	await expect( paper.locator( '.marker.SECTION' ) ).toHaveCount( 1 );
	await page.locator( '.Side label.Check', { hasText: /^Sections$/ } ).locator( 'input' ).uncheck();
	await expect( paper.locator( '.marker.SECTION' ) ).toHaveCount( 0 );
	expect( await page.evaluate( () => window.bonsai.state.drawings.find( ( d ) => d.name === 'My Storey' ).markers ) ).toEqual( [ 'ELEVATION', 'DETAIL', 'STOREY', 'SPLIT' ] );

	// crop: the right side of the frame goes out by 80 pixels, and the drawing is wider
	const width = () => page.evaluate( () => window.bonsai.state.drawings.find( ( d ) => d.name === 'My Storey' ).camera.width );
	const before = await width();
	await page.getByRole( 'button', { name: /^Crop:/ } ).click();
	const handle = await page.locator( '.CropHandle.e' ).boundingBox();
	await page.mouse.move( handle.x + 6, handle.y + 6 );
	await page.mouse.down();
	await page.mouse.move( handle.x + 86, handle.y + 6, { steps: 5 } );
	await page.mouse.up();
	await expect.poll( width ).toBeGreaterThan( before + 0.5 );
	await page.getByRole( 'button', { name: 'Done' } ).click();
	await expect( page.locator( '.CropBox' ) ).toHaveCount( 0 );

	// on a sheet, a click on the drawing shows the align bar; it goes to the left of the frame, with its title
	await page.getByRole( 'button', { name: 'New page', exact: true } ).click();
	await page.getByRole( 'menuitem', { name: 'Sheet with this page' } ).click();
	await expect( paper.locator( 'g.placed' ) ).toHaveCount( 1 );
	const view = await paper.locator( 'g.placed .ViewHit' ).boundingBox();
	await page.mouse.click( view.x + view.width / 2, view.y + view.height / 2 );
	await expect( page.locator( '.AlignBar' ) ).toBeVisible();
	await page.getByRole( 'button', { name: 'To the right of the frame' } ).click();
	await expect.poll( () => paper.locator( 'svg.view' ).evaluate( ( item ) => Number( item.getAttribute( 'x' ) ) + Number( item.getAttribute( 'width' ) ) ) ).toBeCloseTo( 410, 0 );
	const title = await paper.locator( 'g.placed .viewtitle circle' ).getAttribute( 'cx' );
	expect( Number( title ) ).toBeCloseTo( Number( await paper.locator( 'svg.view' ).getAttribute( 'x' ) ) + 4, 3 );
	expect( app.errors() ).toEqual( [] );

} );

test( 'Drawings shows another model under a plan, and splits the plan onto sheets with match lines', async ( { page } ) => {

	const app = await openApp( page, '/apps/drawings/index.html?src=../files/ifc/window_wall.ifc' );
	const paper = page.locator( '.Page > svg' );
	await expect( paper.locator( 'g.cut.joined.IfcWall' ) ).toHaveCount( 1, { timeout: 60_000 } );
	// the linework is in layers that drawing programs show
	await expect( paper.locator( 'g.layer[data-layer="cut IfcWall"]' ) ).toHaveCount( 1 );
	// the stylesheet of Bonsai with the rules of Bonsai Web: the Styles table reads what the page draws with
	expect( await paper.locator( '.linework .cut path' ).first().evaluate( ( path ) => getComputedStyle( path ).strokeWidth ) ).toBe( '0.5px' );
	const styles = page.locator( '.SideSection', { hasText: 'Patterns of the stylesheet' } );
	await expect( styles.getByText( '0.50 mm' ) ).toBeVisible();
	await expect( styles.getByText( /Patterns of the stylesheet \(\d+\)/ ) ).toBeVisible();
	const [ css ] = await Promise.all( [ page.waitForEvent( 'download' ), styles.getByRole( 'button', { name: /^Download the stylesheet/ } ).click() ] );
	expect( css.suggestedFilename() ).toBe( 'drawing.css' );
	const [ defs ] = await Promise.all( [ page.waitForEvent( 'download' ), styles.getByRole( 'button', { name: /^Download the patterns/ } ).click() ] );
	expect( defs.suggestedFilename() ).toBe( 'drawing-defs.svg' );

	// another model of the same site: here the same file under another name
	const bytes = await page.evaluate( async () => Array.from( new Uint8Array( await ( await fetch( '../files/ifc/window_wall.ifc' ) ).arrayBuffer() ) ) );
	await page.locator( 'input[type=file]' ).nth( 1 ).setInputFiles( { name: 'structure.ifc', mimeType: 'application/octet-stream', buffer: Buffer.from( bytes ) } );
	await expect( paper.locator( 'g.reference.LINES[data-model="structure.ifc"]' ) ).toHaveCount( 1, { timeout: 60_000 } );
	const others = page.locator( '.Side section', { hasText: 'Other models' } );
	await others.locator( 'select' ).first().selectOption( 'HALFTONE' );
	await expect( paper.locator( 'g.reference.HALFTONE' ) ).toHaveCount( 1 );
	// under the drawing: before its own lines
	expect( await paper.evaluate( ( svg ) => [ ...svg.querySelectorAll( 'g.reference, g.linework' ) ].map( ( g ) => g.getAttribute( 'class' ).split( ' ' )[ 0 ] ) ) ).toEqual( [ 'reference', 'linework' ] );
	await others.locator( 'label.Check input' ).first().uncheck();
	await expect( paper.locator( 'g.reference' ) ).toHaveCount( 0 );
	expect( await page.evaluate( () => window.bonsai.state.drawings[ 0 ].references ) ).toEqual( [ { model: 'structure.ifc', style: 'HALFTONE', over: false, visible: false } ] );

	// at 1:20 the plan is too large for A4: split it, one sheet each
	await page.locator( '.Side label.Field', { hasText: 'Scale' } ).locator( 'select' ).selectOption( '20' );
	const fit = page.locator( '.Side section', { hasText: 'Fit on sheets' } );
	await fit.locator( 'label.Field', { hasText: 'Sheet' } ).locator( 'select' ).selectOption( 'A4' );
	await expect( fit.locator( 'p' ).first() ).toContainText( 'It needs' );
	await fit.getByRole( 'button', { name: /^Split into/ } ).click();
	await expect.poll( () => page.evaluate( () => window.bonsai.state.drawings.filter( ( d ) => d.splitOf ).length ) ).toBeGreaterThan( 1 );
	const parts = await page.evaluate( () => window.bonsai.state.drawings.filter( ( d ) => d.splitOf ).length );
	expect( await page.evaluate( () => window.bonsai.state.sheets.length ) ).toBe( parts );
	// each part keeps the other models of the whole drawing
	expect( await page.evaluate( () => window.bonsai.state.drawings.filter( ( d ) => d.splitOf ).map( ( d ) => d.references[ 0 ]?.style ) ) ).toEqual( Array( parts ).fill( 'HALFTONE' ) );
	await expect( paper.locator( '.marker.SPLIT' ) ).toHaveCount( parts );
	// a split drawing offers no second split
	await expect( fit.getByRole( 'button', { name: /^Split into/ } ) ).toHaveCount( 0 );
	// a part shows its match lines
	await page.locator( '.Thumb', { has: page.locator( '.ThumbName span', { hasText: /- Part 1$/ } ) } ).click();
	await expect( page.locator( '.Title' ) ).toHaveText( /- Part 1$/ );
	await expect( paper.locator( '.marker.SPLIT.match' ).first() ).toBeVisible();
	await expect( page.locator( '.Side section', { hasText: 'Part' } ).getByRole( 'button', { name: /^Open / } ) ).toBeVisible();
	expect( app.errors() ).toEqual( [] );

} );

test( 'the entry page lists the apps with their pictures and shows the one that is on in the frame', async ( { page, request } ) => {

	await page.goto( '/index.html' );
	const links = page.locator( 'li a' );
	const names = await links.evaluateAll( ( items ) => items.map( ( item ) => item.dataset.app ) );
	expect( names ).toEqual( [ 'zero', 'bunny', 'model', 'coordinate', 'structural', 'drawings', 'world', 'construction', 'review' ] );

	for ( const name of names ) {

		const link = page.locator( `li a[data-app="${ name }"]` );
		const address = new URL( await link.getAttribute( 'href' ), page.url() );
		expect( address.pathname ).toBe( `/apps/${ name }/` );
		expect( ( await request.get( `${ address.origin }${ address.pathname }index.html` ) ).ok(), address.pathname ).toBe( true );
		const picture = new URL( await link.locator( 'img' ).getAttribute( 'src' ), page.url() );
		expect( ( await request.get( picture.href ) ).ok(), picture.pathname ).toBe( true );

		await link.click();
		await expect( page ).toHaveURL( new RegExp( `#${ name }$` ) );
		await expect( page.locator( 'iframe' ) ).toHaveAttribute( 'src', address.href );

	}

} );

test( 'Coordinate opens its example: the office frame and its services, and the clash set run', async ( { page } ) => {

	const app = await openApp( page, '/apps/coordinate/index.html?example' );
	await expect( page.locator( '.Review .Sheet-row' ) ).toHaveCount( 9, { timeout: 120_000 } );
	await expect( page.locator( '.Inspector .Lead' ) ).toHaveText( /^Riser \d (passes through|protrudes into) / );
	expect( app.errors() ).toEqual( [] );

} );

test( 'Drawings starts a model with no storey, the footbridge, with the elevation of its long side', async ( { page } ) => {

	const app = await openApp( page, '/apps/drawings/index.html?src=../files/ifc/footbridge.ifc' );
	await expect( page.locator( '.Title' ) ).toHaveText( 'South elevation', { timeout: 120_000 } );
	expect( app.errors() ).toEqual( [] );

} );

test( 'Construction writes the sample plan of the office frame, storey by storey, with ?plan', async ( { page } ) => {

	const app = await openApp( page, '/apps/construction/index.html?src=../files/ifc/office_frame.ifc&plan' );
	await expect( page.getByText( 'Erect the frame' ).first() ).toBeVisible( { timeout: 120_000 } );
	expect( await page.evaluate( () => window.bonsai.lib.liveFile( window.bonsai.context, window.bonsai.context.models[ 0 ].id ).byType( 'IfcTask' ).map( ( task ) => task.Name ) ) )
		.toEqual( expect.arrayContaining( [ 'Ground floor', 'Level 1', 'Level 2', 'Roof', 'Fit out', 'Handover' ] ) );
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

test( 'Model makes the example house, draws a wall with two clicks in one undo step, and opens a type with its layers', async ( { page } ) => {

	const app = await openApp( page, '/apps/model/index.html' );
	const walls = () => page.evaluate( () => window.bonsai.lib.liveFile( window.bonsai.context, window.bonsai.state.modelId ).byType( 'IfcWall' ).length );
	expect( await walls() ).toBe( 5 );

	// two points of the plane of the ground floor, in front of the house, on the screen
	const points = await page.evaluate( () => {

		const { lib, context, engine } = window.bonsai;
		const box = document.getElementById( 'viewer' ).getBoundingClientRect();
		return [[ 1, - 4 ], [ 6, - 4 ]].map( ( [ x, y ] ) => {

			const at = engine.viewer.projectWorld( lib.clashPointInViewer( context, [ x, y, 0 ] ) );
			return [ box.left + at.x, box.top + at.y ];

		} );

	} );
	await page.keyboard.press( 'w' );
	for ( const [ x, y ] of points ) await page.mouse.click( x, y );
	await expect.poll( walls ).toBe( 6 );
	const wall = await page.evaluate( () => {

		const { author, lib, context, state } = window.bonsai;
		const file = lib.liveFile( context, state.modelId );
		return author.readElement( file, file.byType( 'IfcWall' ).at( - 1 ).GlobalId );

	} );
	expect( [ wall.start, wall.end ] ).toEqual( [[ 1, - 4 ], [ 6, - 4 ]] );
	await page.keyboard.press( 'Escape' );
	await page.keyboard.press( 'Control+z' );
	await expect.poll( walls ).toBe( 5 );

	await page.locator( '.Type', { hasText: 'Cavity wall 300' } ).click();
	await expect( page.locator( '.Inspector .Sheet-row' ) ).toHaveText( [ /Outer leaf/, /Insulation/, /Inner leaf/, /Finish/ ] );
	expect( app.errors() ).toEqual( [] );

} );
