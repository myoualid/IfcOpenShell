// This file was generated with the assistance of an AI coding tool.
//
// The object domain: visibility and colour (saved, by GlobalId), the
// selection and the active object (current), and what an element is.

import { describe, expect, it } from 'vitest';
import { createEngine } from '../../src/engine/index.js';
import {
	clearStyle, describeObject, hideAll, isolate, listObjects, reveal, select, selectAll, selectByClass, setActive, setColor, setHidden,
	showAll, summarizeObject,
} from '../../src/object/index.js';
import { createProject, isBonsaiError } from '../../src/project/index.js';
import { liveScene, scene, tick } from '../helpers/scene.js';

const code = async ( promise: Promise<unknown> ): Promise<string> => promise.then( () => 'resolved', ( error ) => ( isBonsaiError( error ) ? error.code : String( error ) ) );

describe( 'visibility', () => {

	it( 'hides and shows elements by GlobalId, in the project and on screen', async () => {

		const { project, viewer, modelId } = await scene();
		await setHidden( project, [ 'a', 'b' ] );
		expect( project.saved.objects[ modelId ] ).toEqual( { base: 'shown', except: [ 'a', 'b' ], colors: {} } );
		expect( viewer.state().hidden ).toEqual( [ 1, 2 ] );
		await setHidden( project, 'a', false );
		expect( project.saved.objects[ modelId ]!.except ).toEqual( [ 'b' ] );
		expect( viewer.state().hidden ).toEqual( [ 2 ] );

	} );

	it( 'acts on the selection when no ids are given, and refuses nothing', async () => {

		const { project, viewer, modelId } = await scene();
		expect( await code( setHidden( project ) ) ).toBe( 'INVALID_ARGUMENT' );
		viewer.setSelection( [ 3 ] );
		await setHidden( project );
		expect( project.saved.objects[ modelId ]!.except ).toEqual( [ 'c' ] );
		expect( await code( setHidden( project, 'nope' ) ) ).toBe( 'NOT_FOUND' );

	} );

	it( 'isolates, hides all and shows all', async () => {

		const { project, viewer, modelId } = await scene();
		await isolate( project, [ 'b' ] );
		expect( project.saved.objects[ modelId ] ).toMatchObject( { base: 'hidden', except: [ 'b' ] } );
		expect( viewer.state().hidden ).toEqual( [ 1, 3 ] );
		await hideAll( project );
		expect( viewer.state().hidden ).toEqual( [ 1, 2, 3 ] );
		await showAll( project );
		expect( viewer.state().hidden ).toEqual( [] );

	} );

} );

describe( 'colour', () => {

	it( 'paints objects, and clears every colour', async () => {

		const { project, viewer, modelId } = await scene();
		await setColor( project, [ 'a', 'c' ], '#ff0000' );
		expect( project.saved.objects[ modelId ]!.colors ).toEqual( { '#ff0000': [ 'a', 'c' ] } );
		expect( viewer.state().colors ).toEqual( { 1: '#ff0000', 3: '#ff0000' } );
		await clearStyle( project );
		expect( project.saved.objects[ modelId ]!.colors ).toEqual( {} );
		expect( viewer.state().colors ).toEqual( {} );

	} );

} );

describe( 'selection', () => {

	it( 'sets, adds to and removes from the selection, and the project follows', async () => {

		const { project } = await scene();
		select( project, [ 'a' ] );
		expect( project.current.selection ).toEqual( [ 'a' ] );
		select( project, 'b', 'add' );
		expect( project.current.selection ).toEqual( [ 'a', 'b' ] );
		select( project, [ 'a' ], 'remove' );
		expect( project.current.selection ).toEqual( [ 'b' ] );
		await selectAll( project );
		expect( project.current.selection ).toEqual( [ 'a', 'b', 'c' ] );
		await selectAll( project, false );
		expect( project.current.selection ).toEqual( [] );

	} );

	it( 'selects every element of a class of the live files', async () => {

		const { project } = await liveScene();
		expect( await selectByClass( project, 'wall' ) ).toEqual( { class: 'IfcWall', matched: 2, selected: 2 } );
		expect( project.current.selection ).toHaveLength( 2 );
		expect( project.current.selection.every( ( guid ) => guid.startsWith( '0WALL' ) ) ).toBe( true );
		expect( await code( selectByClass( project, ' ' ) ) ).toBe( 'INVALID_ARGUMENT' );

	} );

	it( 'reveals a hidden element: shows it, selects it and frames it', async () => {

		const { project, viewer } = await scene();
		await setHidden( project, [ 'b' ] );
		await reveal( project, 'b' );
		expect( viewer.state().hidden ).toEqual( [] );
		expect( project.current.selection ).toEqual( [ 'b' ] );
		expect( viewer.calls ).toContainEqual( [ 'frameSelection', [ 2 ]] );
		expect( await code( reveal( project, 'zzz' ) ) ).toBe( 'NOT_FOUND' );

	} );

	it( 'makes an element active without selecting it', async () => {

		const { project, modelId } = await scene();
		await setActive( project, { guid: 'b' } );
		expect( project.current.active ).toMatchObject( { guid: 'b', modelId } );
		expect( project.current.selection ).toEqual( [] );

	} );

	it( 'lists the objects, and the hidden ones', async () => {

		const { project, modelId } = await scene( [ 'a', 'b' ] );
		await setHidden( project, [ 'a' ] );
		expect( ( await listObjects( project ) ).map( ( row ) => [ row.guid, row.modelId ] ) ).toEqual( [[ 'a', modelId ], [ 'b', modelId ]] );
		expect( ( await listObjects( project, { hidden: true } ) ).map( ( row ) => row.guid ) ).toEqual( [ 'a' ] );

	} );

} );

describe( 'what an element is', () => {

	it( 'describes the active element, or one picked, from its live file', async () => {

		const { project, modelId } = await liveScene();
		expect( ( await describeObject( project ) ).entity.entity_class ).toBe( 'No item selected' );
		const description = await describeObject( project, { guid: '0WALL00000000000000001', modelId } );
		expect( description.entity.entity_class ).toBe( 'IfcWall' );
		expect( description.attributes ).toContainEqual( { key: 'Name', value: 'W1' } );

	} );

	it( 'describes what the viewer knows of an element with no live file', async () => {

		const { project } = await scene();
		const description = await describeObject( project, { guid: 'a', type: 'IfcSlab', name: 'S' } );
		expect( description.entity.entity_class ).toBe( 'IfcSlab' );
		expect( description.attributes ).toEqual( [ { key: 'GlobalId', value: 'a' }, { key: 'Name', value: 'S' } ] );

	} );

	it( 'summarizes the active element in names only', async () => {

		const { project, viewer } = await liveScene();
		expect( await code( summarizeObject( project ) ) ).toBe( 'NOT_ALLOWED' );
		viewer.click( 3 );
		await tick();
		expect( await summarizeObject( project ) ).toMatchObject( { guid: '0WIND00000000000000001', model: 'house.ifc', class: 'IfcWindow', attrs: { Name: 'Win' } } );
		expect( await code( summarizeObject( project, '0NONE00000000000000000' ) ) ).toBe( 'NOT_FOUND' );

	} );

} );

describe( 'with no viewer', () => {

	it( 'refuses what needs the viewer', async () => {

		const project = createProject( await createEngine( null ) );
		expect( () => select( project, [ 'a' ] ) ).toThrow( 'the viewer is not ready' );
		expect( await listObjects( project ) ).toEqual( [] );

	} );

} );
