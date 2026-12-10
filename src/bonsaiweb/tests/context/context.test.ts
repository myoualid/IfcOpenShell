// This file was generated with the assistance of an AI coding tool.
//
// The context: plain data in two branches, `saved` (what the files hold)
// and `current` (what is current and never written). update() copies only
// what a recipe changes; subscribe() follows a part of the context.

import { describe, expect, it, vi } from 'vitest';
import { createContext, isDirty, subscribe, update } from '../../src/context/index.js';
import { dataOf, markSaved, replaceData } from '../../src/context/context.js';
import type { ContextData } from '../../src/context/index.js';
import { expectPlain } from '../helpers/plain.js';

describe( 'createContext', () => {

	it( 'is plain data with no engine', () => {

		const context = createContext();
		expect( context.engine ).toBe( null );
		expect( context.revision ).toBe( 0 );
		expectPlain( dataOf( context ) );
		expect( context.federation.models ).toEqual( [] );
		expect( context.selection ).toEqual( [] );

	} );

	it( 'gives two projects nothing in common', () => {

		const a = createContext();
		const b = createContext();
		update( a, ( draft ) => { draft.render.background = '#ffffff'; } );
		expect( b.render.background ).toBe( null );
		expect( a.views ).not.toBe( b.views );

	} );

} );

describe( 'update', () => {

	it( 'shares what the recipe did not touch', () => {

		const context = createContext();
		update( context, ( draft ) => { draft.objects.a = { base: 'shown', except: [ 'x' ], colors: {} }; } );
		const before = dataOf( context );
		expect( update( context, ( draft ) => { draft.render.background = '#ffffff'; } ) ).toBe( true );
		expect( context.render ).not.toBe( before.render );
		expect( before.render.background ).toBe( null );
		expect( context.objects ).toBe( before.objects );
		expect( context.federation ).toBe( before.federation );
		expect( context.views ).toBe( before.views );

	} );

	it( 'leaves the context and its revision when the recipe changes nothing', () => {

		const context = createContext();
		update( context, ( draft ) => { draft.objects.a = { base: 'shown', except: [ 'x', 'y' ], colors: { '#ff0000': [ 'x' ] } }; } );
		const saved = dataOf( context );
		const revision = context.revision;
		for ( const recipe of [
			() => {},
			( draft: ContextData ) => { draft.render.background = null; },
		] ) expect( update( context, recipe ) ).toBe( false );
		expect( update( context, ( draft ) => { draft.objects.a!.except = [ 'x', 'y' ]; } ) ).toBe( false );
		expect( update( context, ( draft ) => { Object.assign( draft, structuredClone( saved ) ); } ) ).toBe( false );
		expect( Object.entries( saved ).every( ( [ key, value ] ) => context[ key as keyof ContextData ] === value ) ).toBe( true );
		expect( context.revision ).toBe( revision );

	} );

	it( 'counts a revision for each change but a page fact', () => {

		const context = createContext();
		update( context, ( draft ) => { draft.undo = { undo: 1, redo: 0 }; } );
		expect( context.revision ).toBe( 0 );
		update( context, ( draft ) => { draft.selection = [ 'a', 'b' ]; } );
		expect( context.revision ).toBe( 1 );

	} );

} );

describe( 'subscribe', () => {

	it( 'runs when the selected part changes, with the previous one', () => {

		const context = createContext();
		const seen: Array<[ string[], string[] | undefined ]> = [];
		const off = subscribe( context, ( p ) => p.selection, ( next, previous ) => seen.push( [ next, previous ] ) );
		update( context, ( draft ) => { draft.render.mode = 'clay'; } );
		update( context, ( draft ) => { draft.selection = [ 'd' ]; } );
		off();
		update( context, ( draft ) => { draft.selection = [ 'e' ]; } );
		expect( seen ).toEqual( [[[ 'd' ], []]] );

	} );

	it( 'compares an array selector item by item, and runs at once with immediate', () => {

		const context = createContext();
		const fn = vi.fn();
		subscribe( context, ( p ) => [ p.render, p.selection ], fn, { immediate: true } );
		expect( fn ).toHaveBeenCalledTimes( 1 );
		update( context, ( draft ) => { draft.measure = null; } );
		expect( fn ).toHaveBeenCalledTimes( 1 );
		update( context, ( draft ) => { draft.render.edges = true; } );
		expect( fn ).toHaveBeenCalledTimes( 2 );

	} );

	it( 'keeps calling the others when one throws', () => {

		const context = createContext();
		const error = vi.spyOn( console, 'error' ).mockImplementation( () => {} );
		const fn = vi.fn();
		subscribe( context, ( p ) => p.revision, () => { throw new Error( 'boom' ); } );
		subscribe( context, ( p ) => p.revision, fn );
		update( context, ( draft ) => { draft.render.mode = 'clay'; } );
		expect( fn ).toHaveBeenCalledTimes( 1 );
		expect( error ).toHaveBeenCalled();
		error.mockRestore();

	} );

} );

describe( 'replaceData and the dirty flag', () => {

	it( 'replaces the data, as open and undo do', () => {

		const context = createContext();
		const saved = structuredClone( dataOf( context ) );
		saved.render.mode = 'clay';
		replaceData( context, saved, { revision: 0 } );
		expect( context.render ).toBe( saved.render );
		expect( context.revision ).toBe( 0 );
		replaceData( context, { ...saved, views: [] } );
		expect( context.revision ).toBe( 1 );

	} );

	it( 'is dirty after a change or a model edit, until it is marked saved', () => {

		const context = createContext();
		expect( isDirty( context ) ).toBe( false );
		update( context, ( draft ) => { draft.undo = { undo: 1, redo: 0 }; } );
		expect( isDirty( context ) ).toBe( false );
		update( context, ( draft ) => { draft.selection = [ 'a' ]; } );
		expect( isDirty( context ) ).toBe( true );
		markSaved( context );
		expect( isDirty( context ) ).toBe( false );
		update( context, ( draft ) => { draft.models.push( { id: 'm', name: 'm.ifc', live: true, drawn: false, viewStale: false, revision: 2 } ); } );
		expect( isDirty( context ) ).toBe( true );
		markSaved( context );
		expect( isDirty( context ) ).toBe( false );

	} );

} );
