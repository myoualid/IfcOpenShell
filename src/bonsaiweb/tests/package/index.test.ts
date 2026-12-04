// This file was generated with the assistance of an AI coding tool.
//
// The main entry runs the snippet of its own header.

import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { addModel, createEngine, createProject, destroyEngine, fitView, loadIfc } from '../../src/index.js';
import { fakeViewer } from '../../src/testing/index.js';
import { inlineWorker } from '../helpers/inline-worker.js';

it( 'loads a model and fits it, with the main entry alone', async () => {

	const viewer = fakeViewer();
	const engine = await createEngine( null, { viewerApi: viewer, createWorker: inlineWorker } );
	const project = createProject( engine );
	const file = new File( [ await readFile( new URL( '../../app/files/ifc/window_wall.ifc', import.meta.url ) ) ], 'window_wall.ifc' );
	addModel( project, await loadIfc( engine, file ) );
	fitView( project );
	expect( project.current.models ).toMatchObject( [ { name: 'window_wall.ifc', live: true, drawn: true } ] );
	expect( viewer.calls ).toContainEqual( [ 'viewAll' ] );
	destroyEngine( engine );

} );
