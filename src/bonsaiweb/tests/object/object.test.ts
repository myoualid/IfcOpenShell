// This file was generated with the assistance of an AI coding tool.
//
// The object domain: visibility and colour (saved, by GlobalId), the
// selection and the active object (current).

import { describe, expect, it } from 'vitest';
import { createEngine } from '../../src/engine/index.js';
import {
	clearStyle, hideAll, isolate, listObjects, reveal, select, selectAll, selectByClass, setActive, setColor, setHidden,
	showAll,
} from '../../src/object/index.js';
import { createContext, isBonsaiError } from '../../src/context/index.js';
import { scene } from '../helpers/scene.js';

const code = async ( promise: Promise<unknown> ): Promise<string> => promise.then( () => 'resolved', ( error ) => ( isBonsaiError( error ) ? error.code : String( error ) ) );

describe( 'visibility', () => {

	it( 'hides and shows elements by GlobalId, in the context and on screen', async () => {

		const { context, viewer, modelId } = await scene();
		await setHidden( context, [ 'a', 'b' ] );
		expect( context.objects[ modelId ] ).toEqual( { base: 'shown', except: [ 'a', 'b' ], colors: {} } );
		expect( viewer.state().hidden ).toEqual( [ 1, 2 ] );
		await setHidden( context, 'a', false );
		expect( context.objects[ modelId ]!.except ).toEqual( [ 'b' ] );
		expect( viewer.state().hidden ).toEqual( [ 2 ] );

	} );

	it( 'acts on the selection when no ids are given, and refuses nothing', async () => {

		const { context, viewer, modelId } = await scene();
		expect( await code( setHidden( context ) ) ).toBe( 'INVALID_ARGUMENT' );
		viewer.setSelection( [ 3 ] );
		await setHidden( context );
		expect( context.objects[ modelId ]!.except ).toEqual( [ 'c' ] );
		expect( await code( setHidden( context, 'nope' ) ) ).toBe( 'NOT_FOUND' );

	} );

	it( 'isolates, hides all and shows all', async () => {

		const { context, viewer, modelId } = await scene();
		await isolate( context, [ 'b' ] );
		expect( context.objects[ modelId ] ).toMatchObject( { base: 'hidden', except: [ 'b' ] } );
		expect( viewer.state().hidden ).toEqual( [ 1, 3 ] );
		await hideAll( context );
		expect( viewer.state().hidden ).toEqual( [ 1, 2, 3 ] );
		await showAll( context );
		expect( viewer.state().hidden ).toEqual( [] );

	} );

} );

describe( 'colour', () => {

	it( 'paints objects, and clears every colour', async () => {

		const { context, viewer, modelId } = await scene();
		await setColor( context, '#ff0000', [ 'a', 'c' ] );
		expect( context.objects[ modelId ]!.colors ).toEqual( { '#ff0000': [ 'a', 'c' ] } );
		expect( viewer.state().colors ).toEqual( { 1: '#ff0000', 3: '#ff0000' } );
		await clearStyle( context );
		expect( context.objects[ modelId ]!.colors ).toEqual( {} );
		expect( viewer.state().colors ).toEqual( {} );

	} );

} );

describe( 'selection', () => {

	it( 'sets, adds to and removes from the selection, and the context follows', async () => {

		const { context } = await scene();
		select( context, [ 'a' ] );
		expect( context.selection ).toEqual( [ 'a' ] );
		select( context, 'b', 'add' );
		expect( context.selection ).toEqual( [ 'a', 'b' ] );
		select( context, [ 'a' ], 'remove' );
		expect( context.selection ).toEqual( [ 'b' ] );
		await selectAll( context );
		expect( context.selection ).toEqual( [ 'a', 'b', 'c' ] );
		await selectAll( context, false );
		expect( context.selection ).toEqual( [] );

	} );

	it( 'selects every element of a class and of its subclasses, with no live file', async () => {

		const { context, viewer } = await scene();
		viewer.objects[ 1 ]!.type = 'IfcWallStandardCase';
		viewer.objects[ 2 ]!.type = 'IfcWindow';
		expect( await selectByClass( context, 'wall' ) ).toEqual( { class: 'IfcWall', matched: 2, selected: 2 } );
		expect( context.selection ).toEqual( [ 'a', 'b' ] );
		expect( await code( selectByClass( context, ' ' ) ) ).toBe( 'INVALID_ARGUMENT' );

	} );

	it( 'reveals a hidden element: shows it, selects it and frames it', async () => {

		const { context, viewer } = await scene();
		await setHidden( context, [ 'b' ] );
		await reveal( context, 'b' );
		expect( viewer.state().hidden ).toEqual( [] );
		expect( context.selection ).toEqual( [ 'b' ] );
		expect( viewer.calls ).toContainEqual( [ 'frameSelection', [ 2 ]] );
		expect( await code( reveal( context, 'zzz' ) ) ).toBe( 'NOT_FOUND' );

	} );

	it( 'makes an element active without selecting it', async () => {

		const { context, modelId } = await scene();
		await setActive( context, { guid: 'b' } );
		expect( context.active ).toMatchObject( { guid: 'b', modelId } );
		expect( context.selection ).toEqual( [] );

	} );

	it( 'lists the objects, and the hidden ones', async () => {

		const { context, modelId } = await scene( [ 'a', 'b' ] );
		await setHidden( context, [ 'a' ] );
		expect( ( await listObjects( context ) ).map( ( row ) => [ row.guid, row.modelId ] ) ).toEqual( [[ 'a', modelId ], [ 'b', modelId ]] );
		expect( ( await listObjects( context, { hidden: true } ) ).map( ( row ) => row.guid ) ).toEqual( [ 'a' ] );

	} );

} );

describe( 'with no viewer', () => {

	it( 'refuses what needs the viewer', async () => {

		const context = createContext( await createEngine( null ) );
		expect( () => select( context, [ 'a' ] ) ).toThrow( 'the viewer is not ready' );
		expect( await listObjects( context ) ).toEqual( [] );

	} );

} );
