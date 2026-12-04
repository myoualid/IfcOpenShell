// This file was generated with the assistance of an AI coding tool.
//
// The operations: typed values that the ribbon, the panels and the plugins
// run. A run asks `available`, makes an undoable one one undo step, and
// names the operation in an error.

import { describe, expect, it } from 'vitest';
import * as operations from '../../src/operations/index.js';
import { defineOperation, modelRename, objectReveal, objectSetColor, objectSetHidden, objectShowAll, runOperation, viewFitAll } from '../../src/operations/index.js';
import type { Operation } from '../../src/operations/index.js';
import { createProject, isBonsaiError } from '../../src/project/index.js';
import { attachUndo, undo } from '../../src/undo/index.js';
import { scene } from '../helpers/scene.js';

const code = async ( promise: Promise<unknown> ): Promise<string> => promise.then( () => 'resolved', ( error ) => ( isBonsaiError( error ) ? error.code : String( error ) ) );

describe( 'runOperation', () => {

	it( 'refuses with the reason when the operation cannot run now', async () => {

		const error = await runOperation( createProject(), viewFitAll ).catch( ( caught: unknown ) => caught );
		expect( error ).toMatchObject( { code: 'NOT_ALLOWED', message: 'the viewer is not ready', operation: 'view.fitAll' } );

	} );

	it( 'makes an undoable run one undo step', async () => {

		const { project, modelId } = await scene();
		attachUndo( project );
		await runOperation( project, modelRename, { modelId, name: 'Architecture' } );
		expect( project.saved.federation.models[ 0 ]!.displayName ).toBe( 'Architecture' );
		expect( undo( project ) ).toBe( 'Rename Model' );
		expect( project.saved.federation.models[ 0 ]!.displayName ).not.toBe( 'Architecture' );

	} );

	it( 'runs an operation of a plugin, typed by its run', async () => {

		const { project } = await scene();
		const count: Operation<{ add: number }, number> = defineOperation( {
			id: 'test.count',
			label: 'Count',
			run: ( target, { add } ) => target.current.models.length + add,
		} );
		expect( await runOperation( project, count, { add: 1 } ) ).toBe( 2 );
		expect( () => defineOperation( { id: 'Bad Id', label: 'Bad', run: () => null } ) ).toThrow( /domain\.verb/ );

	} );

} );

describe( 'the operations of the library', () => {

	const named = Object.entries( operations as Record<string, unknown> ).filter( ( entry ): entry is [ string, Operation<unknown> ] => typeof entry[ 1 ] === 'object' && entry[ 1 ] !== null && 'run' in entry[ 1 ] );
	const all = named.map( ( [ , operation ] ) => operation );

	it( 'each is exported under its id: object.setColor is objectSetColor', () => {

		const flat = ( id: string ): string => id.replace( /\.(\w)/, ( _, letter: string ) => letter.toUpperCase() );
		expect( named.filter( ( [ name, operation ] ) => flat( operation.id ) !== name ).map( ( [ name ] ) => name ) ).toEqual( [] );

	} );

	it( 'each has a domain.verb id and a label of its own', () => {

		expect( all.length ).toBeGreaterThan( 35 );
		const labels = all.map( ( operation ) => operation.label );
		expect( labels.filter( ( label, index ) => labels.indexOf( label ) !== index ) ).toEqual( [] );
		expect( all.filter( ( operation ) => ! /^[a-z]+\.[a-z][a-zA-Z]*$/.test( operation.id ) ).map( ( operation ) => operation.id ) ).toEqual( [] );

	} );

	it( 'hide, show, colour and reveal, as the ribbon does', async () => {

		const { project, viewer } = await scene();
		viewer.setSelection( [ 1 ] );
		await runOperation( project, objectSetHidden, {} );
		expect( viewer.state().hidden ).toEqual( [ 1 ] );
		await runOperation( project, objectShowAll );
		expect( viewer.state().hidden ).toEqual( [] );
		await runOperation( project, objectSetColor, { ids: [ 'a' ], color: '#d04040' } );
		expect( viewer.state().colors ).toMatchObject( { 1: expect.anything() } );
		expect( await code( runOperation( project, objectReveal, { guid: 'nothing' } ) ) ).toBe( 'NOT_FOUND' );

	} );

} );
