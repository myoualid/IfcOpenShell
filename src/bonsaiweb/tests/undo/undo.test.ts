// This file was generated with the assistance of an AI coding tool.
//
// Undo: each change of project.saved is a step, a step() groups changes and
// the IFC edits made in it, and undo and redo walk the steps. Models load
// and close outside the history.

import { describe, expect, it, vi } from 'vitest';
import { liveFile, whenSettled } from '../../src/engine/index.js';
import { clearProject, removeModel } from '../../src/model/index.js';
import { isolate, setColor, setHidden } from '../../src/object/index.js';
import { update } from '../../src/project/index.js';
import { setBackground } from '../../src/view/index.js';
import { addUndo, attachUndo, clearUndo, redo, step, undo } from '../../src/undo/index.js';
import { addTestModel } from '../../src/testing/index.js';
import { liveScene, scene } from '../helpers/scene.js';

describe( 'single changes', () => {

	it( 'makes each change of the saved branch a step, and the viewer follows', async () => {

		const { project, viewer, modelId } = await scene();
		attachUndo( project );
		await setHidden( project, [ 'a' ] );
		await setColor( project, [ 'b' ], '#ff0000' );
		expect( project.current.undo ).toEqual( { undo: 2, redo: 0 } );
		expect( undo( project ) ).toBe( 'change' );
		await whenSettled( project.engine! );
		expect( project.saved.objects[ modelId ]!.colors ).toEqual( {} );
		expect( viewer.state() ).toEqual( { hidden: [ 1 ], colors: {} } );
		undo( project );
		await whenSettled( project.engine! );
		expect( viewer.state().hidden ).toEqual( [] );
		expect( project.current.undo ).toEqual( { undo: 0, redo: 2 } );
		expect( undo( project ) ).toBe( null );
		redo( project );
		redo( project );
		await whenSettled( project.engine! );
		expect( viewer.state() ).toEqual( { hidden: [ 1 ], colors: { 2: '#ff0000' } } );

	} );

	it( 'forgets the redo steps on a new change, and keeps at most `limit` steps', async () => {

		const { project } = await scene();
		attachUndo( project, { limit: 2 } );
		for ( const color of [ '#000001', '#000002', '#000003' ] ) await setBackground( project, { background: color } );
		expect( project.current.undo.undo ).toBe( 2 );
		undo( project );
		await setBackground( project, { background: '#000004' } );
		expect( project.current.undo ).toEqual( { undo: 2, redo: 0 } );

	} );

	it( 'records nothing before attachUndo and after the function it returns', async () => {

		const { project } = await scene();
		await setBackground( project, { background: '#000001' } );
		const detach = attachUndo( project );
		expect( attachUndo( project ) ).toBe( detach );
		detach();
		await setBackground( project, { background: '#000002' } );
		expect( undo( project ) ).toBe( null );

	} );

} );

describe( 'steps', () => {

	it( 'groups the changes of a step into one', async () => {

		const { project, modelId } = await scene();
		attachUndo( project );
		const result = await step( project, 'Paint and isolate', async () => {

			await setColor( project, [ 'a' ], '#ff0000' );
			await isolate( project, [ 'a' ] );
			return 'done';

		} );
		expect( result ).toBe( 'done' );
		expect( project.current.undo.undo ).toBe( 1 );
		expect( undo( project ) ).toBe( 'Paint and isolate' );
		expect( project.saved.objects[ modelId ] ?? { base: 'shown', colors: {} } ).toMatchObject( { base: 'shown', colors: {} } );

	} );

	it( 'joins a nested step to the outer one, and runs a step without undo attached', async () => {

		const { project } = await scene();
		expect( await step( project, 'plain', () => 1 ) ).toBe( 1 );
		attachUndo( project );
		await step( project, 'outer', async () => {

			await setBackground( project, { background: '#000001' } );
			await step( project, 'inner', () => setBackground( project, { background: '#000002' } ) );

		} );
		expect( project.current.undo.undo ).toBe( 1 );

	} );

	it( 'records an IFC edit with the step, and reverts the edits of a step that fails', async () => {

		const { project, modelId, walls } = await liveScene();
		attachUndo( project );
		await step( project, 'Rename', () => walls[ 0 ]!.set( 'Name', 'Renamed' ) );
		expect( walls[ 0 ]!.get( 'Name' ) ).toBe( 'Renamed' );
		expect( project.current.undo.undo ).toBe( 1 );
		undo( project );
		expect( walls[ 0 ]!.get( 'Name' ) ).toBe( 'W1' );
		// the step and its undo each count an edit: a save writes the file
		expect( project.current.models.find( ( model ) => model.id === modelId )!.revision ).toBe( 2 );
		redo( project );
		expect( walls[ 0 ]!.get( 'Name' ) ).toBe( 'Renamed' );
		await expect( step( project, 'Broken', () => {

			walls[ 1 ]!.set( 'Name', 'Half done' );
			throw new Error( 'broken' );

		} ) ).rejects.toThrow( 'broken' );
		expect( walls[ 1 ]!.get( 'Name' ) ).toBe( 'W2' );
		expect( liveFile( project, modelId )!.transaction ).toBe( null );

	} );

	it( 'undoes what a step added with addUndo, last first', async () => {

		const { project } = await scene();
		attachUndo( project );
		const order: string[] = [];
		const warn = vi.spyOn( console, 'warn' ).mockImplementation( () => {} );
		addUndo( project, { undo: () => order.push( 'never' ), redo: () => {} } );
		expect( warn ).toHaveBeenCalled();
		warn.mockRestore();
		await step( project, 'Plugin', () => {

			addUndo( project, { undo: () => order.push( 'first' ), redo: () => order.push( 'redo first' ) } );
			addUndo( project, { undo: () => order.push( 'second' ), redo: () => order.push( 'redo second' ) } );

		} );
		undo( project );
		redo( project );
		expect( order ).toEqual( [ 'second', 'first', 'redo first', 'redo second' ] );

	} );

} );

describe( 'models', () => {

	it( 'keeps a model that was loaded after the step, and records no load or removal', async () => {

		const { project, viewer, modelId } = await scene();
		attachUndo( project );
		await setHidden( project, [ 'a' ] );
		const later = await addTestModel( project, viewer, 'b.ifcview', [ 'x' ] );
		expect( project.current.undo.undo ).toBe( 1 );
		undo( project );
		expect( project.saved.federation.models.map( ( model ) => model.id ) ).toEqual( [ modelId, later.modelId ] );
		await removeModel( project, later.modelId );
		expect( project.current.undo ).toEqual( { undo: 0, redo: 1 } );

	} );

	it( 'forgets every step when a project opens, and on clearUndo', async () => {

		const { project } = await scene();
		attachUndo( project );
		await setBackground( project, { background: '#000001' } );
		clearUndo( project );
		expect( project.current.undo ).toEqual( { undo: 0, redo: 0 } );
		await setBackground( project, { background: '#000002' } );
		clearProject( project );
		expect( project.current.undo ).toEqual( { undo: 0, redo: 0 } );
		update( project, ( draft ) => {

			draft.current.selection = [ 'a' ];

		} );
		expect( project.current.undo.undo ).toBe( 0 );

	} );

} );
