// This file was generated with the assistance of an AI coding tool.
//
// The project: plain data in two branches, `saved` (what the files hold)
// and `current` (what is current and never written). update() copies only
// what a recipe changes; subscribe() follows a part of the project.

import { describe, expect, it, vi } from 'vitest';
import { createProject, isDirty, subscribe, update } from '../../src/project/index.js';
import { markSaved, replaceSaved } from '../../src/project/project.js';
import { expectPlain } from '../helpers/plain.js';

describe( 'createProject', () => {

	it( 'is plain data with no engine', () => {

		const project = createProject();
		expect( project.engine ).toBe( null );
		expect( project.revision ).toBe( 0 );
		expectPlain( project.saved );
		expectPlain( project.current );
		expect( project.saved.federation.models ).toEqual( [] );
		expect( project.current.selection ).toEqual( [] );

	} );

	it( 'gives two projects nothing in common', () => {

		const a = createProject();
		const b = createProject();
		update( a, ( draft ) => { draft.saved.render.background = '#ffffff'; } );
		expect( b.saved.render.background ).toBe( null );
		expect( a.saved.views ).not.toBe( b.saved.views );

	} );

} );

describe( 'update', () => {

	it( 'shares what the recipe did not touch', () => {

		const project = createProject();
		update( project, ( draft ) => { draft.saved.objects.a = { base: 'shown', except: [ 'x' ], colors: {} }; } );
		const before = project.saved;
		expect( update( project, ( draft ) => { draft.saved.render.background = '#ffffff'; } ) ).toBe( true );
		expect( project.saved ).not.toBe( before );
		expect( before.render.background ).toBe( null );
		expect( project.saved.objects ).toBe( before.objects );
		expect( project.saved.federation ).toBe( before.federation );
		expect( project.saved.views ).toBe( before.views );

	} );

	it( 'leaves the project and its revision when the recipe changes nothing', () => {

		const project = createProject();
		update( project, ( draft ) => { draft.saved.objects.a = { base: 'shown', except: [ 'x', 'y' ], colors: { '#ff0000': [ 'x' ] } }; } );
		const saved = project.saved;
		const current = project.current;
		const revision = project.revision;
		for ( const recipe of [
			() => {},
			( draft: { saved: { render: { background: string | null } } } ) => { draft.saved.render.background = null; },
		] ) expect( update( project, recipe ) ).toBe( false );
		expect( update( project, ( draft ) => { draft.saved.objects.a!.except = [ 'x', 'y' ]; } ) ).toBe( false );
		expect( update( project, () => structuredClone( { saved, current } ) ) ).toBe( false );
		expect( project.saved ).toBe( saved );
		expect( project.current ).toBe( current );
		expect( project.revision ).toBe( revision );

	} );

	it( 'counts a revision only when the saved branch changes', () => {

		const project = createProject();
		update( project, ( draft ) => { draft.current.selection = [ 'a', 'b' ]; } );
		expect( project.revision ).toBe( 0 );
		update( project, ( draft ) => { draft.saved.render.mode = 'clay'; } );
		expect( project.revision ).toBe( 1 );

	} );

	it( 'costs the same when 100,000 elements are hidden', () => {

		const project = createProject();
		const many = Array.from( { length: 100_000 }, ( _, index ) => `guid-${ String( index ).padStart( 6, '0' ) }` );
		update( project, ( draft ) => { draft.saved.objects.a = { base: 'shown', except: many, colors: {} }; } );
		const objects = project.saved.objects;
		const start = performance.now();
		for ( let index = 0; index < 200; index ++ ) update( project, ( draft ) => { draft.saved.render.background = `#0000${ String( index % 100 ).padStart( 2, '0' ) }`; } );
		const elapsed = performance.now() - start;
		expect( project.saved.objects ).toBe( objects );
		expect( elapsed ).toBeLessThan( 200 );

	} );

} );

describe( 'subscribe', () => {

	it( 'runs when the selected part changes, with the previous one', () => {

		const project = createProject();
		const seen: Array<[ string[], string[] | undefined ]> = [];
		const off = subscribe( project, ( p ) => p.current.selection, ( next, previous ) => seen.push( [ next, previous ] ) );
		update( project, ( draft ) => { draft.saved.render.mode = 'clay'; } );
		update( project, ( draft ) => { draft.current.selection = [ 'd' ]; } );
		off();
		update( project, ( draft ) => { draft.current.selection = [ 'e' ]; } );
		expect( seen ).toEqual( [[[ 'd' ], []]] );

	} );

	it( 'compares an array selector item by item, and runs at once with immediate', () => {

		const project = createProject();
		const fn = vi.fn();
		subscribe( project, ( p ) => [ p.saved.render, p.current.selection ], fn, { immediate: true } );
		expect( fn ).toHaveBeenCalledTimes( 1 );
		update( project, ( draft ) => { draft.current.measure = null; } );
		expect( fn ).toHaveBeenCalledTimes( 1 );
		update( project, ( draft ) => { draft.saved.render.edges = true; } );
		expect( fn ).toHaveBeenCalledTimes( 2 );

	} );

	it( 'keeps calling the others when one throws', () => {

		const project = createProject();
		const error = vi.spyOn( console, 'error' ).mockImplementation( () => {} );
		const fn = vi.fn();
		subscribe( project, ( p ) => p.revision, () => { throw new Error( 'boom' ); } );
		subscribe( project, ( p ) => p.revision, fn );
		update( project, ( draft ) => { draft.saved.render.mode = 'clay'; } );
		expect( fn ).toHaveBeenCalledTimes( 1 );
		expect( error ).toHaveBeenCalled();
		error.mockRestore();

	} );

} );

describe( 'replaceSaved and the dirty flag', () => {

	it( 'replaces the saved branch, as open and undo do', () => {

		const project = createProject();
		const saved = structuredClone( project.saved );
		saved.render.mode = 'clay';
		replaceSaved( project, saved, { revision: 0 } );
		expect( project.saved ).toBe( saved );
		expect( project.revision ).toBe( 0 );
		replaceSaved( project, { ...saved, views: [] } );
		expect( project.revision ).toBe( 1 );

	} );

	it( 'is dirty after a saved change or a model edit, until it is marked saved', () => {

		const project = createProject();
		expect( isDirty( project ) ).toBe( false );
		update( project, ( draft ) => { draft.current.selection = [ 'a' ]; } );
		expect( isDirty( project ) ).toBe( false );
		update( project, ( draft ) => { draft.saved.render.mode = 'clay'; } );
		expect( isDirty( project ) ).toBe( true );
		markSaved( project );
		expect( isDirty( project ) ).toBe( false );
		update( project, ( draft ) => { draft.current.models.push( { id: 'm', name: 'm.ifc', live: true, drawn: false, viewStale: false, revision: 2 } ); } );
		expect( isDirty( project ) ).toBe( true );
		markSaved( project );
		expect( isDirty( project ) ).toBe( false );

	} );

} );
