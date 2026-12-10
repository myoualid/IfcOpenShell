// This file was generated with the assistance of an AI coding tool.
//
// The operations: typed values that the ribbon, the panels and the plugins
// run. A run asks `available`, makes an undoable one one undo step, and
// names the operation in an error.

import { describe, expect, it } from 'vitest';
import { renameModel } from '../../src/model/models.js';
import { reveal } from '../../src/object/selection.js';
import { setColor, setHidden, showAll } from '../../src/object/visibility.js';
import { createContext, defineOperation, isBonsaiError } from '../../src/context/index.js';
import type { Context } from '../../src/context/index.js';
import { fitAll } from '../../src/view/camera.js';
import { attachUndo, runOperation, undo } from '../../src/undo/index.js';
import { scene } from '../helpers/scene.js';

const code = async ( promise: Promise<unknown> ): Promise<string> => promise.then( () => 'resolved', ( error ) => ( isBonsaiError( error ) ? error.code : String( error ) ) );

describe( 'runOperation', () => {

	it( 'refuses with the reason when the operation cannot run now', async () => {

		const error = await runOperation( createContext(), fitAll ).catch( ( caught: unknown ) => caught );
		expect( error ).toMatchObject( { code: 'NOT_ALLOWED', message: 'the viewer is not ready', operation: 'fitAll' } );

	} );

	it( 'makes an undoable run one undo step', async () => {

		const { context, modelId } = await scene();
		attachUndo( context );
		await runOperation( context, renameModel, modelId, 'Architecture' );
		expect( context.federation.models[ 0 ]!.displayName ).toBe( 'Architecture' );
		expect( undo( context ) ).toBe( 'Rename Model' );
		expect( context.federation.models[ 0 ]!.displayName ).not.toBe( 'Architecture' );

	} );

	it( 'runs an operation of a plugin, typed by its run', async () => {

		const { context } = await scene();
		const count = defineOperation( {
			id: 'count',
			label: 'Count',
			run: ( target: Context, add: number ) => target.models.length + add,
		} );
		expect( await runOperation( context, count, 1 ) ).toBe( 2 );
		expect( count( context, 2 ) ).toBe( 3 );

	} );

} );

describe( 'the operations of the library', () => {


	it( 'hide, show, colour and reveal, as the ribbon does', async () => {

		const { context, viewer } = await scene();
		viewer.setSelection( [ 1 ] );
		await runOperation( context, setHidden );
		expect( viewer.state().hidden ).toEqual( [ 1 ] );
		await runOperation( context, showAll );
		expect( viewer.state().hidden ).toEqual( [] );
		await runOperation( context, setColor, '#d04040', [ 'a' ] );
		expect( viewer.state().colors ).toMatchObject( { 1: expect.anything() } );
		expect( await code( runOperation( context, reveal, 'nothing' ) ) ).toBe( 'NOT_FOUND' );

	} );

} );
