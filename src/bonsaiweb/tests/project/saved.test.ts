// This file was generated with the assistance of an AI coding tool.
//
// The saved branch: models of the federation, the visibility and colours of
// objects by GlobalId, and what undo keeps.

import { describe, expect, it } from 'vitest';
import { createProject, update } from '../../src/project/index.js';
import { addLocalModel, clearColors, isModelVisible, isObjectVisible, isolateObjects, keepModels, objectState, setAllObjectsVisible, setObjectsColor, setObjectsVisible } from '../../src/project/saved.js';

const byModel = ( entries: Record<string, string[]> ) => new Map( Object.entries( entries ) );

describe( 'models of the federation', () => {

	it( 'adds a local model once, and an .ifc takes over the path of its .ifcview', () => {

		const project = createProject();
		let id = '';
		update( project, ( draft ) => { id = addLocalModel( draft.saved, 'dir\\House.ifcview' ); } );
		const [ model ] = project.saved.federation.models;
		expect( model ).toMatchObject( { id, displayName: 'House.ifcview', path: 'dir/House.ifcview', connector: 'local', visible: true, groupId: '' } );
		update( project, ( draft ) => { expect( addLocalModel( draft.saved, 'dir/House.ifc', id ) ).toBe( id ); } );
		expect( project.saved.federation.models ).toHaveLength( 1 );
		expect( project.saved.federation.models[ 0 ] ).toMatchObject( { path: 'dir/House.ifc', displayName: 'House.ifc' } );

	} );

	it( 'draws a model when it and every group above it are visible', () => {

		const project = createProject();
		const groups = [ { id: 'g1', displayName: 'A', visible: true, children: [ { id: 'g2', displayName: 'B', visible: false, children: [] } ] } ];
		const federation = { ...project.saved.federation, groups };
		const model = { id: 'm', displayName: 'm', connector: 'local', path: 'm.ifc', sourceData: {}, transform: null, visible: true, groupId: 'g1' };
		expect( isModelVisible( federation, model ) ).toBe( true );
		expect( isModelVisible( federation, { ...model, groupId: 'g2' } ) ).toBe( false );
		expect( isModelVisible( federation, { ...model, visible: false } ) ).toBe( false );
		expect( isModelVisible( federation, null ) ).toBe( false );

	} );

} );

describe( 'objects', () => {

	it( 'hides and shows by GlobalId, and keeps the lists sorted', () => {

		const project = createProject();
		update( project, ( draft ) => setObjectsVisible( draft.saved, byModel( { a: [ 'y', 'x' ] } ), false ) );
		expect( objectState( project.saved, 'a' ) ).toEqual( { base: 'shown', except: [ 'x', 'y' ], colors: {} } );
		expect( isObjectVisible( objectState( project.saved, 'a' ), 'x' ) ).toBe( false );
		update( project, ( draft ) => setObjectsVisible( draft.saved, byModel( { a: [ 'x' ] } ), true ) );
		expect( objectState( project.saved, 'a' ).except ).toEqual( [ 'y' ] );
		expect( objectState( project.saved, 'none' ) ).toEqual( { base: 'shown', except: [], colors: {} } );

	} );

	it( 'hides all, isolates, and shows all again', () => {

		const project = createProject();
		update( project, ( draft ) => setAllObjectsVisible( draft.saved, [ 'a', 'b' ], false ) );
		expect( objectState( project.saved, 'b' ).base ).toBe( 'hidden' );
		update( project, ( draft ) => isolateObjects( draft.saved, [ 'a', 'b' ], byModel( { a: [ 'k', 'k' ] } ) ) );
		expect( objectState( project.saved, 'a' ) ).toEqual( { base: 'hidden', except: [ 'k' ], colors: {} } );
		expect( isObjectVisible( objectState( project.saved, 'a' ), 'k' ) ).toBe( true );
		expect( objectState( project.saved, 'b' ).except ).toEqual( [] );
		update( project, ( draft ) => setAllObjectsVisible( draft.saved, [ 'a', 'b' ], true ) );
		expect( isObjectVisible( objectState( project.saved, 'a' ), 'z' ) ).toBe( true );

	} );

	it( 'paints each object with one colour, and clears the colours', () => {

		const project = createProject();
		update( project, ( draft ) => setObjectsColor( draft.saved, byModel( { a: [ 'x', 'y' ] } ), '#ff0000' ) );
		update( project, ( draft ) => setObjectsColor( draft.saved, byModel( { a: [ 'y' ] } ), '#00ff00' ) );
		expect( objectState( project.saved, 'a' ).colors ).toEqual( { '#ff0000': [ 'x' ], '#00ff00': [ 'y' ] } );
		update( project, ( draft ) => setObjectsColor( draft.saved, byModel( { a: [ 'x' ] } ), null ) );
		expect( objectState( project.saved, 'a' ).colors ).toEqual( { '#00ff00': [ 'y' ] } );
		update( project, ( draft ) => clearColors( draft.saved ) );
		expect( objectState( project.saved, 'a' ).colors ).toEqual( {} );

	} );

	it( 'changes nothing when the result is the same', () => {

		const project = createProject();
		update( project, ( draft ) => setObjectsVisible( draft.saved, byModel( { a: [ 'x' ] } ), false ) );
		update( project, ( draft ) => setObjectsColor( draft.saved, byModel( { a: [ 'x' ] } ), '#ff0000' ) );
		expect( update( project, ( draft ) => setObjectsVisible( draft.saved, byModel( { a: [ 'x' ] } ), false ) ) ).toBe( false );
		expect( update( project, ( draft ) => setObjectsColor( draft.saved, byModel( { a: [ 'x' ] } ), '#ff0000' ) ) ).toBe( false );

	} );

} );

describe( 'undo', () => {

	it( 'keeps the models loaded since, and shares the rest', () => {

		const project = createProject();
		const model = ( id: string ) => ( { id, displayName: id, connector: 'local', path: `${ id }.ifc`, sourceData: {}, transform: null, visible: true, groupId: '' } );
		update( project, ( draft ) => {

			draft.saved.federation.models.push( model( 'a' ) );
			draft.saved.objects.a = { base: 'shown', except: [], colors: {} };

		} );
		const target = project.saved;
		update( project, ( draft ) => {

			draft.saved.federation.models.push( model( 'b' ) );
			draft.saved.objects.b = { base: 'hidden', except: [], colors: {} };
			draft.saved.render.background = '#000000';

		} );
		const kept = keepModels( target, project.saved );
		expect( kept.federation.models.map( ( entry ) => entry.id ) ).toEqual( [ 'a', 'b' ] );
		expect( Object.keys( kept.objects ) ).toEqual( [ 'a' ] );
		expect( kept.render ).toBe( target.render );
		expect( kept.federation.models[ 0 ] ).toBe( target.federation.models[ 0 ] );

	} );

} );
