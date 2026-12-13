// This file was generated with the assistance of an AI coding tool.
// tag::example
import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import {
	addSheet, addTitleblock, appendTitleblock, appendType, blankIfc, listTitleblocks, openIfc, placeViews, readTitleblock, setSheetTitleblock, sheetSvg, sheetTitleblock,
	standardTitleblocks,
} from '@aeco-dev/bonsaiweb';

// the model, and the library of sheet templates: A0 to A4 landscape, A3 and A4 portrait
const ifc = await openIfc( new Uint8Array( await readFile( new URL( '../../../apps/files/ifc/window_wall.ifc', import.meta.url ) ) ), 'window_wall.ifc' );
const library = await openIfc( new Uint8Array( await readFile( new URL( '../../../apps/files/ifc/sheet-templates.ifc', import.meta.url ) ) ), 'sheet-templates.ifc' );

it( 'gives a sheet a title block template from the library', async () => {

	const templates = await listTitleblocks( library );
	expect( templates.map( ( template ) => template.name ) ).toContain( 'A3 portrait' );

	// copy the template into the model: its lines, its texts and its paper size
	const a3 = templates.find( ( template ) => template.name === 'A3 portrait' )!;
	const sheet = await addSheet( ifc, { name: 'PLANS' } );
	await setSheetTitleblock( ifc, sheet, await appendTitleblock( ifc, library, a3.id ) );
	expect( await sheetTitleblock( ifc, sheet ) ).toBe( a3.id );

	// the sheet has the paper, the frame and the title block of the template
	const template = await readTitleblock( ifc, a3.id );
	const view = '<svg xmlns="http://www.w3.org/2000/svg" width="100mm" height="80mm" viewBox="0 0 100 80"></svg>';
	const [ place ] = placeViews( template.paper, [ { drawing: 'plan', width: 100, height: 80 } ], template.frame );
	const svg = sheetSvg( template.paper, [ { ...place!, svg: view } ], { project: 'House', title: 'PLANS', number: sheet, scale: '1:100', date: '2026-12-12', drawnBy: 'MO' }, template );
	expect( svg ).toContain( 'width="297mm" height="420mm"' );
	expect( svg ).toContain( 'data-field="title">PLANS</text>' );

} );

it( 'makes a library of templates, and copies any type from it', async () => {

	const own = await blankIfc( 'Our templates' );
	const [ a1 ] = standardTitleblocks();
	await addTitleblock( own, { ...a1!, name: 'A1 office' } );
	expect( ( await listTitleblocks( own ) ).map( ( template ) => template.name ) ).toEqual( [ 'A1 office' ] );

	// appendType() copies any type: here a template, as a type
	const type = own.byType( 'IfcTypeProduct' )[ 0 ]!;
	expect( ( await appendType( ifc, own, String( type.get( 'GlobalId' ) ) ) ).get( 'Name' ) ).toBe( 'A1 office' );

} );
// end::example
