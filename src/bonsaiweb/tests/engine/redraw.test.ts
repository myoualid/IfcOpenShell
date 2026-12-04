// This file was generated with the assistance of an AI coding tool.
//
// Drawing again the products an edit changed: new objects for them, the
// others as they were, the project applied, the selection following.

import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { createEngine } from '../../src/engine/index.js';
import { engineModel } from '../../src/engine/engine.js';
import { modelBytes, rowsOf } from '../../src/engine/access.js';
import { redrawObjects } from '../../src/engine/redraw.js';
import { loadModel } from '../../src/model/index.js';
import { setColor } from '../../src/object/index.js';
import { createProject } from '../../src/project/index.js';
import { fakeViewer } from '../../src/testing/fake-viewer.js';
import { inlineWorker } from '../helpers/inline-worker.js';

it( 'replaces the objects of the products it draws again, and of those removed', async () => {

	const viewer = fakeViewer();
	const engine = await createEngine( null, { viewerApi: viewer, createWorker: inlineWorker } );
	const project = createProject( engine );
	const file = new File( [ await readFile( new URL( '../../app/files/ifc/window_wall.ifc', import.meta.url ) ) ], 'window_wall.ifc' );
	const [ modelId ] = ( await loadModel( project, file ) ).modelIds;
	const live = engineModel( engine, modelId! )!.file!;
	const wall = live.byType( 'IfcWall' )[ 0 ]!;
	const guid = String( wall.get( 'GlobalId' ) );
	const before = await rowsOf( project );
	const others = before.filter( ( row ) => row.guid !== guid );
	const old = before.filter( ( row ) => row.guid === guid ).map( ( row ) => row.objectId );
	await setColor( project, [ guid ], '#ff0000' );
	viewer.setSelection( old );

	await redrawObjects( project, modelId!, [ wall.id() ] );
	const after = await rowsOf( project );
	const fresh = after.filter( ( row ) => row.guid === guid ).map( ( row ) => row.objectId );
	expect( fresh.length ).toBe( old.length );
	expect( fresh.some( ( id ) => old.includes( id ) ) ).toBe( false );
	expect( after.filter( ( row ) => row.guid !== guid ) ).toEqual( others );
	expect( fresh.every( ( id ) => viewer.colors.get( id ) === '#ff0000' ) ).toBe( true );
	expect( viewer.getSelection() ).toEqual( fresh );
	expect( project.current.selection ).toEqual( [ guid ] );
	// the .ifcview no longer matches the model
	expect( modelBytes( project, modelId! ).view ).toBe( null );

	await redrawObjects( project, modelId!, [], [ guid ] );
	expect( ( await rowsOf( project ) ).some( ( row ) => row.guid === guid ) ).toBe( false );
	expect( project.current.selection ).toEqual( [] );

} );
