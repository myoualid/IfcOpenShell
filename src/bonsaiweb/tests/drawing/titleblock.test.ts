// This file was generated with the assistance of an AI coding tool.
//
// Title block templates from a library file:
//
//   library    sheet-templates.ifc has the standard templates, as
//              standardTitleblocks() gives them (scripts/sheet-templates.mjs
//              writes it)
//   append     a template goes into a file in millimetres (window_wall.ifc,
//              IFC4) and into a file in metres (IFC2X3): the same paper,
//              lines and texts; a second copy adds nothing; the copy stays
//              after a new open
//   types      appendType() copies another type with its material, its
//              property set and its shape
//   sheets     a sheet uses a template: its TITLEBLOCK reference, after a
//              new open; the SVG has the frame of the template and the values
//              of the sheet in its fields

import { readFile } from 'node:fs/promises';
import { beforeAll, describe, expect, it } from 'vitest';
import type { File } from '@aeco-dev/ifcopenshell';
import { addMaterial } from '@aeco-dev/ifcopenshell/api/material';
import { addPset, editPset } from '@aeco-dev/ifcopenshell/api/pset';
import { createEntity } from '@aeco-dev/ifcopenshell/api/root';
import { getMaterial, getPset } from '@aeco-dev/ifcopenshell/util/element';
import { blankIfc, openIfc } from '../../src/ifc/layer.js';
import { addSheet, listSheets } from '../../src/ifc/drawing.js';
import { appendType } from '../../src/ifc/library.js';
import { addTitleblock, appendTitleblock, listTitleblocks, readTitleblockOf, setSheetTitleblock, sheetTitleblock } from '../../src/ifc/titleblock.js';
import { placeViews, sheetSvg } from '../../src/drawing/sheet.js';
import { standardTitleblocks } from '../../src/drawing/templates.js';
import type { Titleblock } from '../../src/drawing/types.js';

const LIBRARY = new URL( '../../apps/files/ifc/sheet-templates.ifc', import.meta.url );
const WINDOW_WALL = new URL( '../../apps/files/ifc/window_wall.ifc', import.meta.url );

const open = async ( url: URL ): Promise<File> => openIfc( new Uint8Array( await readFile( url ) ), url.pathname.split( '/' ).at( - 1 )! );
const reopen = async ( file: File ): Promise<File> => openIfc( new TextEncoder().encode( file.toString() ), 'again.ifc' );

/** An IFC2X3 file in metres: a project and its units. */
const METRE_IFC2X3 = [
	'ISO-10303-21;', 'HEADER;', 'FILE_DESCRIPTION((\'\'),\'2;1\');', 'FILE_NAME(\'\',\'\',(\'\'),(\'\'),\'\',\'\',\'\');', 'FILE_SCHEMA((\'IFC2X3\'));', 'ENDSEC;', 'DATA;',
	'#1=IFCPROJECT(\'0YvctVUKr0kugbFTf53O9L\',$,\'P\',$,$,$,$,(#3),#2);', '#2=IFCUNITASSIGNMENT((#4));', '#3=IFCGEOMETRICREPRESENTATIONCONTEXT($,\'Model\',3,1.E-05,#5,$);',
	'#4=IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.);', '#5=IFCAXIS2PLACEMENT3D(#6,$,$);', '#6=IFCCARTESIANPOINT((0.,0.,0.));', 'ENDSEC;', 'END-ISO-10303-21;', '',
].join( '\n' );

/** A template with its lengths rounded, to compare two copies. */
const rounded = ( template: Titleblock ): unknown => JSON.parse( JSON.stringify( { ...template, id: '' } ), ( _, value ) => typeof value === 'number' ? Math.round( value * 1000 ) / 1000 : value );

let library: File;
beforeAll( async () => {

	library = await open( LIBRARY );

} );

describe( 'library', () => {

	it( 'has the standard templates', () => {

		const templates = listTitleblocks( library );
		expect( templates.map( ( template ) => template.name ) ).toEqual( standardTitleblocks().map( ( spec ) => spec.name ) );
		expect( templates.map( ( template ) => `${ template.paper.name } ${ template.paper.width }×${ template.paper.height }` ) ).toEqual( [
			'A0 1189×841', 'A1 841×594', 'A2 594×420', 'A3 420×297', 'A4 297×210', 'A3 297×420', 'A4 210×297',
		] );
		// the file is up to date with the specs: run node scripts/sheet-templates.mjs after a change of src/drawing/templates.ts
		templates.forEach( ( template, i ) => expect( rounded( template ) ).toEqual( rounded( { ...standardTitleblocks()[ i ]!, id: '' } ) ) );

	} );

	it( 'has a frame, a block and the fields in each template', () => {

		for ( const template of listTitleblocks( library ) ) {

			const { paper, frame, block } = template;
			expect( frame ).toEqual( { x: 20, y: 10, width: paper.width - 30, height: paper.height - 20 } );
			expect( block.x + block.width ).toBe( frame.x + frame.width );
			expect( block.y + block.height ).toBe( frame.y + frame.height );
			expect( template.lines.filter( ( line ) => line.style === 'frame' ).length ).toBe( 5 );
			const fields = template.texts.map( ( text ) => text.text ).filter( ( text ) => text.startsWith( '{{' ) );
			expect( fields.sort() ).toEqual( [ '{{date}}', '{{drawnBy}}', '{{number}}', '{{paper}}', '{{project}}', '{{revision}}', '{{scale}}', '{{title}}' ] );

		}

	} );

	it( 'refuses a template with no paper', async () => {

		const file = await blankIfc();
		expect( () => addTitleblock( file, { ...standardTitleblocks()[ 0 ]!, paper: { name: 'X', width: 0, height: 0 } } ) ).toThrow( /paper size/ );

	} );

} );

describe( 'append', () => {

	it( 'copies a template into a file in millimetres and into a file in metres', async () => {

		const a3 = listTitleblocks( library ).find( ( template ) => template.name === 'A3 landscape' )!;
		const millimetres = await open( WINDOW_WALL );
		const metres = await openIfc( new TextEncoder().encode( METRE_IFC2X3 ), 'metres.ifc' );
		for ( const file of [ millimetres, metres ] ) {

			const id = appendTitleblock( file, library, a3.id );
			expect( id ).toBe( a3.id );
			expect( rounded( readTitleblockOf( file, id ) ) ).toEqual( rounded( a3 ) );
			// a second copy adds nothing
			const count = file.entityCount;
			appendTitleblock( file, library, a3.id );
			expect( file.entityCount ).toBe( count );
			// the copy stays after a new open
			expect( listTitleblocks( await reopen( file ) ).map( ( template ) => template.name ) ).toEqual( [ 'A3 landscape' ] );

		}

		// the lengths are in the unit of each file
		const frameOf = ( file: File ): number => Math.max( ...file.byType( 'IfcCartesianPoint' ).map( ( point ) => ( point.get( 'Coordinates' ) as number[] )[ 0 ]! ) );
		expect( frameOf( metres ) ).toBeCloseTo( 0.415, 6 );

	} );

	it( 'uses the styles and the context of the file again', async () => {

		const file = await open( WINDOW_WALL );
		const contexts = file.byType( 'IfcGeometricRepresentationContext' ).length;
		for ( const template of listTitleblocks( library ) ) appendTitleblock( file, library, template.id );
		expect( listTitleblocks( file ) ).toHaveLength( 7 );
		expect( file.byType( 'IfcGeometricRepresentationContext' ).length ).toBe( contexts );
		expect( file.byType( 'IfcCurveStyle' ).map( ( style ) => style.get( 'Name' ) ).sort() ).toEqual( [ 'Titleblock block', 'Titleblock cell', 'Titleblock frame', 'Titleblock thin' ] );

	} );

	it( 'refuses an element that is not a template', async () => {

		const file = await open( WINDOW_WALL );
		const project = String( library.byType( 'IfcProject' )[ 0 ]!.get( 'GlobalId' ) );
		expect( () => appendTitleblock( file, library, project ) ).toThrow( /not a title block/ );
		expect( () => appendTitleblock( file, library, '0000000000000000000000' ) ).toThrow( /no title block/ );

	} );

} );

describe( 'types', () => {

	it( 'copies a type with its material, its property set and its shape', async () => {

		const source = await blankIfc( 'Library' );
		const type = createEntity( source, { ifcClass: 'IfcDoorType', name: 'Single 900' } );
		createEntity( source, { ifcClass: 'IfcRelAssociatesMaterial' } ).set( 'RelatedObjects', [ type ] );
		source.byType( 'IfcRelAssociatesMaterial' )[ 0 ]!.set( 'RelatingMaterial', addMaterial( source, { name: 'Oak', category: 'wood' } ) );
		editPset( source, addPset( source, type, 'Pset_DoorCommon' ), { properties: { FireRating: 'EI30' } } );
		const file = await open( WINDOW_WALL );
		const oak = addMaterial( file, { name: 'Oak' } );
		const copy = appendType( file, source, String( type.get( 'GlobalId' ) ) );
		expect( copy.get( 'Name' ) ).toBe( 'Single 900' );
		expect( getPset( copy, 'Pset_DoorCommon', { prop: 'FireRating' } ) ).toBe( 'EI30' );
		// the material of the file with the same name
		expect( getMaterial( copy )?.id() ).toBe( oak.id() );
		expect( file.byType( 'IfcMaterial' ).filter( ( material ) => material.get( 'Name' ) === 'Oak' ) ).toHaveLength( 1 );
		// only the type: the other objects of the library stay there
		expect( ( await reopen( file ) ).byType( 'IfcDoorType' ).map( ( item ) => item.get( 'Name' ) ) ).toContain( 'Single 900' );

	} );

} );

describe( 'sheets', () => {

	it( 'gives a sheet a template', async () => {

		const file = await open( WINDOW_WALL );
		const a1 = listTitleblocks( library ).find( ( template ) => template.name === 'A1 landscape' )!;
		const sheet = addSheet( file, { name: 'PLANS' } );
		expect( sheetTitleblock( file, sheet ) ).toBeNull();
		setSheetTitleblock( file, sheet, appendTitleblock( file, library, a1.id ) );
		const again = await reopen( file );
		expect( sheetTitleblock( again, sheet ) ).toBe( a1.id );
		const reference = again.byType( 'IfcDocumentReference' ).find( ( item ) => item.get( 'Description' ) === 'TITLEBLOCK' )!;
		expect( reference.get( 'Location' ) ).toBe( 'layouts/titleblocks/A1 landscape.svg' );
		expect( listSheets( again ).map( ( item ) => item.id ) ).toEqual( [ sheet ] );
		// back to the default title block
		setSheetTitleblock( again, sheet, null );
		expect( sheetTitleblock( again, sheet ) ).toBeNull();
		expect( reference.get( 'Location' ) ).toBe( 'layouts/titleblocks/A1.svg' );

	} );

	it( 'draws a sheet with a template', () => {

		const a3 = listTitleblocks( library ).find( ( template ) => template.name === 'A3 portrait' )!;
		const view = '<svg xmlns="http://www.w3.org/2000/svg" width="100mm" height="80mm" viewBox="0 0 100 80"><rect width="100" height="80"/></svg>';
		const [ place ] = placeViews( a3.paper, [ { drawing: 'a', width: 100, height: 80 } ], a3.frame );
		expect( place ).toEqual( { drawing: 'a', x: 30, y: 20 } );
		const svg = sheetSvg( { name: 'A1', width: 841, height: 594 }, [ { ...place!, svg: view } ], {
			project: 'House & garden', title: 'GROUND FLOOR', number: 'A01', scale: '1:100', date: '2026-12-12', drawnBy: 'JD',
			revisions: [ { id: 'A', date: '2026-12-01', description: 'First issue' }, { id: 'B', date: '2026-12-12', description: 'Doors' } ],
		}, a3 );
		// the paper of the template, not the paper of the call
		expect( svg ).toContain( 'width="297mm" height="420mm" viewBox="0 0 297 420"' );
		expect( svg ).toContain( 'data-template="A3 portrait"' );
		expect( svg ).not.toContain( '<rect class="frame"' );
		expect( svg ).not.toContain( '{{' );
		expect( svg ).toContain( 'data-field="project">House &amp; garden</text>' );
		expect( svg ).toContain( 'data-field="revision">B</text>' );
		expect( svg ).toContain( 'data-field="paper">A3</text>' );
		// the revisions on the block
		expect( svg ).toContain( '>First issue</text>' );

	} );

} );
