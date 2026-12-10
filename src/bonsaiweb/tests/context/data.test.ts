// This file was generated with the assistance of an AI coding tool.
//
// The data of a context: models of the federation, and what undo keeps.
// tests/object/state.test.ts has the changes of the objects.

import { describe, expect, it } from 'vitest';
import { createContext, update } from '../../src/context/index.js';
import { isModelVisible, keepModels } from '../../src/context/data.js';
import { dataOf } from '../../src/context/context.js';

describe( 'models of the federation', () => {

	it( 'draws a model when it and every group above it are visible', () => {

		const context = createContext();
		const groups = [ { id: 'g1', displayName: 'A', visible: true, children: [ { id: 'g2', displayName: 'B', visible: false, children: [] } ] } ];
		const federation = { ...context.federation, groups };
		const model = { id: 'm', displayName: 'm', connector: 'local', path: 'm.ifc', sourceData: {}, transform: null, visible: true, groupId: 'g1' };
		expect( isModelVisible( federation, model ) ).toBe( true );
		expect( isModelVisible( federation, { ...model, groupId: 'g2' } ) ).toBe( false );
		expect( isModelVisible( federation, { ...model, visible: false } ) ).toBe( false );
		expect( isModelVisible( federation, null ) ).toBe( false );

	} );

} );

describe( 'undo', () => {

	it( 'keeps the models loaded since, and shares the rest', () => {

		const context = createContext();
		const model = ( id: string ) => ( { id, displayName: id, connector: 'local', path: `${ id }.ifc`, sourceData: {}, transform: null, visible: true, groupId: '' } );
		update( context, ( draft ) => {

			draft.federation.models.push( model( 'a' ) );
			draft.objects.a = { base: 'shown', except: [], colors: {} };

		} );
		const target = dataOf( context );
		update( context, ( draft ) => {

			draft.federation.models.push( model( 'b' ) );
			draft.objects.b = { base: 'hidden', except: [], colors: {} };
			draft.render.background = '#000000';

		} );
		const kept = keepModels( target, dataOf( context ) );
		expect( kept.federation.models.map( ( entry ) => entry.id ) ).toEqual( [ 'a', 'b' ] );
		expect( Object.keys( kept.objects ) ).toEqual( [ 'a' ] );
		expect( kept.render ).toBe( target.render );
		expect( kept.federation.models[ 0 ] ).toBe( target.federation.models[ 0 ] );

	} );

} );
