// This file was generated with the assistance of an AI coding tool.
//
// The changes of context.objects: visibility and colours by GlobalId.

import { describe, expect, it } from 'vitest';
import { createContext, update } from '../../src/context/index.js';
import { isObjectVisible, objectState } from '../../src/context/data.js';
import { clearColors, isolateObjects, setAllObjectsVisible, setObjectsColor, setObjectsVisible } from '../../src/object/state.js';

const byModel = ( entries: Record<string, string[]> ) => new Map( Object.entries( entries ) );

describe( 'objects', () => {

	it( 'hides and shows by GlobalId, and keeps the lists sorted', () => {

		const context = createContext();
		update( context, ( draft ) => setObjectsVisible( draft, byModel( { a: [ 'y', 'x' ] } ), false ) );
		expect( objectState( context, 'a' ) ).toEqual( { base: 'shown', except: [ 'x', 'y' ], colors: {} } );
		expect( isObjectVisible( objectState( context, 'a' ), 'x' ) ).toBe( false );
		update( context, ( draft ) => setObjectsVisible( draft, byModel( { a: [ 'x' ] } ), true ) );
		expect( objectState( context, 'a' ).except ).toEqual( [ 'y' ] );
		expect( objectState( context, 'none' ) ).toEqual( { base: 'shown', except: [], colors: {} } );

	} );

	it( 'hides all, isolates, and shows all again', () => {

		const context = createContext();
		update( context, ( draft ) => setAllObjectsVisible( draft, [ 'a', 'b' ], false ) );
		expect( objectState( context, 'b' ).base ).toBe( 'hidden' );
		update( context, ( draft ) => isolateObjects( draft, [ 'a', 'b' ], byModel( { a: [ 'k', 'k' ] } ) ) );
		expect( objectState( context, 'a' ) ).toEqual( { base: 'hidden', except: [ 'k' ], colors: {} } );
		expect( isObjectVisible( objectState( context, 'a' ), 'k' ) ).toBe( true );
		expect( objectState( context, 'b' ).except ).toEqual( [] );
		update( context, ( draft ) => setAllObjectsVisible( draft, [ 'a', 'b' ], true ) );
		expect( isObjectVisible( objectState( context, 'a' ), 'z' ) ).toBe( true );

	} );

	it( 'paints each object with one colour, and clears the colours', () => {

		const context = createContext();
		update( context, ( draft ) => setObjectsColor( draft, byModel( { a: [ 'x', 'y' ] } ), '#ff0000' ) );
		update( context, ( draft ) => setObjectsColor( draft, byModel( { a: [ 'y' ] } ), '#00ff00' ) );
		expect( objectState( context, 'a' ).colors ).toEqual( { '#ff0000': [ 'x' ], '#00ff00': [ 'y' ] } );
		update( context, ( draft ) => setObjectsColor( draft, byModel( { a: [ 'x' ] } ), null ) );
		expect( objectState( context, 'a' ).colors ).toEqual( { '#00ff00': [ 'y' ] } );
		update( context, ( draft ) => clearColors( draft ) );
		expect( objectState( context, 'a' ).colors ).toEqual( {} );

	} );

	it( 'changes nothing when the result is the same', () => {

		const context = createContext();
		update( context, ( draft ) => setObjectsVisible( draft, byModel( { a: [ 'x' ] } ), false ) );
		update( context, ( draft ) => setObjectsColor( draft, byModel( { a: [ 'x' ] } ), '#ff0000' ) );
		expect( update( context, ( draft ) => setObjectsVisible( draft, byModel( { a: [ 'x' ] } ), false ) ) ).toBe( false );
		expect( update( context, ( draft ) => setObjectsColor( draft, byModel( { a: [ 'x' ] } ), '#ff0000' ) ) ).toBe( false );

	} );

} );
