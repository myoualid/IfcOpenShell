// This file was generated with the assistance of an AI coding tool.
//
// Undo: each change of context.saved is a step, a step() groups changes and
// the IFC edits made in it, and undo and redo walk the steps. Models load
// and close outside the history.

import { describe, expect, it, vi } from 'vitest';
import { liveFile, whenSettled } from '../../src/engine/index.js';
import { clearContext, removeModel } from '../../src/model/index.js';
import { isolate, setColor, setHidden } from '../../src/object/index.js';
import { update } from '../../src/context/index.js';
import { setBackground } from '../../src/view/index.js';
import { addUndo, attachUndo, clearUndo, redo, step, undo } from '../../src/undo/index.js';
import { addFakeModel, liveScene, scene } from '../helpers/scene.js';

describe( 'single changes', () => {

	it( 'makes a change of the selection a step, as in Blender, and the viewer follows', async () => {

		const { context, viewer } = await scene();
		attachUndo( context );
		viewer.click( 2 );
		await whenSettled( context.engine! );
		expect( context.selection ).toEqual( [ 'b' ] );
		expect( context.undo.undo ).toBe( 1 );
		undo( context );
		await whenSettled( context.engine! );
		expect( context.selection ).toEqual( [] );
		expect( viewer.getSelection() ).toEqual( [] );
		redo( context );
		await whenSettled( context.engine! );
		expect( viewer.getSelection() ).toEqual( [ 2 ] );

	} );

	it( 'makes each change of the saved branch a step, and the viewer follows', async () => {

		const { context, viewer, modelId } = await scene();
		attachUndo( context );
		await setHidden( context, [ 'a' ] );
		await setColor( context, '#ff0000', [ 'b' ] );
		expect( context.undo ).toEqual( { undo: 2, redo: 0 } );
		expect( undo( context ) ).toBe( 'change' );
		await whenSettled( context.engine! );
		expect( context.objects[ modelId ]!.colors ).toEqual( {} );
		expect( viewer.state() ).toEqual( { hidden: [ 1 ], colors: {} } );
		undo( context );
		await whenSettled( context.engine! );
		expect( viewer.state().hidden ).toEqual( [] );
		expect( context.undo ).toEqual( { undo: 0, redo: 2 } );
		expect( undo( context ) ).toBe( null );
		redo( context );
		redo( context );
		await whenSettled( context.engine! );
		expect( viewer.state() ).toEqual( { hidden: [ 1 ], colors: { 2: '#ff0000' } } );

	} );

	it( 'forgets the redo steps on a new change, and keeps at most `limit` steps', async () => {

		const { context } = await scene();
		attachUndo( context, { limit: 2 } );
		for ( const color of [ '#000001', '#000002', '#000003' ] ) await setBackground( context, { background: color } );
		expect( context.undo.undo ).toBe( 2 );
		undo( context );
		await setBackground( context, { background: '#000004' } );
		expect( context.undo ).toEqual( { undo: 2, redo: 0 } );

	} );

	it( 'records nothing before attachUndo and after the function it returns', async () => {

		const { context } = await scene();
		await setBackground( context, { background: '#000001' } );
		const detach = attachUndo( context );
		expect( attachUndo( context ) ).toBe( detach );
		detach();
		await setBackground( context, { background: '#000002' } );
		expect( undo( context ) ).toBe( null );

	} );

} );

describe( 'steps', () => {

	it( 'groups the changes of a step into one', async () => {

		const { context, modelId } = await scene();
		attachUndo( context );
		const result = await step( context, 'Paint and isolate', async () => {

			await setColor( context, '#ff0000', [ 'a' ] );
			await isolate( context, [ 'a' ] );
			return 'done';

		} );
		expect( result ).toBe( 'done' );
		expect( context.undo.undo ).toBe( 1 );
		expect( undo( context ) ).toBe( 'Paint and isolate' );
		expect( context.objects[ modelId ] ?? { base: 'shown', colors: {} } ).toMatchObject( { base: 'shown', colors: {} } );

	} );

	it( 'joins a nested step to the outer one, and runs a step without undo attached', async () => {

		const { context } = await scene();
		expect( await step( context, 'plain', () => 1 ) ).toBe( 1 );
		attachUndo( context );
		await step( context, 'outer', async () => {

			await setBackground( context, { background: '#000001' } );
			await step( context, 'inner', () => setBackground( context, { background: '#000002' } ) );

		} );
		expect( context.undo.undo ).toBe( 1 );

	} );

	it( 'records an IFC edit with the step, and reverts the edits of a step that fails', async () => {

		const { context, modelId, walls } = await liveScene();
		attachUndo( context );
		await step( context, 'Rename', () => walls[ 0 ]!.set( 'Name', 'Renamed' ) );
		expect( walls[ 0 ]!.get( 'Name' ) ).toBe( 'Renamed' );
		expect( context.undo.undo ).toBe( 1 );
		undo( context );
		expect( walls[ 0 ]!.get( 'Name' ) ).toBe( 'W1' );
		// the step and its undo each count an edit: a save writes the file
		expect( context.models.find( ( model ) => model.id === modelId )!.revision ).toBe( 2 );
		redo( context );
		expect( walls[ 0 ]!.get( 'Name' ) ).toBe( 'Renamed' );
		await expect( step( context, 'Broken', () => {

			walls[ 1 ]!.set( 'Name', 'Half done' );
			throw new Error( 'broken' );

		} ) ).rejects.toThrow( 'broken' );
		expect( walls[ 1 ]!.get( 'Name' ) ).toBe( 'W2' );
		expect( liveFile( context, modelId )!.transaction ).toBe( null );

	} );

	it( 'undoes what a step added with addUndo, last first', async () => {

		const { context } = await scene();
		attachUndo( context );
		const order: string[] = [];
		const warn = vi.spyOn( console, 'warn' ).mockImplementation( () => {} );
		addUndo( context, { undo: () => order.push( 'never' ), redo: () => {} } );
		expect( warn ).toHaveBeenCalled();
		warn.mockRestore();
		await step( context, 'Plugin', () => {

			addUndo( context, { undo: () => order.push( 'first' ), redo: () => order.push( 'redo first' ) } );
			addUndo( context, { undo: () => order.push( 'second' ), redo: () => order.push( 'redo second' ) } );

		} );
		undo( context );
		redo( context );
		expect( order ).toEqual( [ 'second', 'first', 'redo first', 'redo second' ] );

	} );

} );

describe( 'models', () => {

	it( 'keeps a model that was loaded after the step, and records no load or removal', async () => {

		const { context, viewer, modelId } = await scene();
		attachUndo( context );
		await setHidden( context, [ 'a' ] );
		const { modelId: later } = await addFakeModel( context, viewer, 'b.ifcview', [ 'x' ] );
		expect( context.undo.undo ).toBe( 1 );
		undo( context );
		expect( context.federation.models.map( ( model ) => model.id ) ).toEqual( [ modelId, later ] );
		await removeModel( context, later );
		expect( context.undo ).toEqual( { undo: 0, redo: 1 } );

	} );

	it( 'forgets every step when a context opens, and on clearUndo', async () => {

		const { context } = await scene();
		attachUndo( context );
		await setBackground( context, { background: '#000001' } );
		clearUndo( context );
		expect( context.undo ).toEqual( { undo: 0, redo: 0 } );
		await setBackground( context, { background: '#000002' } );
		clearContext( context );
		expect( context.undo ).toEqual( { undo: 0, redo: 0 } );
		// a change of a page fact is no step
		update( context, ( draft ) => {

			draft.lastSave = { revision: 9, models: {} };

		} );
		expect( context.undo.undo ).toBe( 0 );

	} );

} );
