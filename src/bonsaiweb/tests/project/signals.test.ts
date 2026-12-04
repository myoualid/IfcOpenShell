// This file was generated with the assistance of an AI coding tool.
//
// Signals: what happens and is not data. A load finishing, an error with
// no caller. The UI follows the data, not the signals.

import { describe, expect, it, vi } from 'vitest';
import { createProject, on, once } from '../../src/project/index.js';
import { emit, listens } from '../../src/project/signals.js';

describe( 'signals', () => {

	it( 'calls each listener with the payload, until it is removed', () => {

		const project = createProject();
		const seen: string[] = [];
		const off = on( project, 'modelLoaded', ( { modelId } ) => seen.push( modelId ) );
		expect( listens( project, 'modelLoaded' ) ).toBe( true );
		emit( project, 'modelLoaded', { modelId: 'a' } );
		off();
		emit( project, 'modelLoaded', { modelId: 'b' } );
		expect( seen ).toEqual( [ 'a' ] );
		expect( listens( project, 'modelLoaded' ) ).toBe( false );

	} );

	it( 'once runs one time', () => {

		const project = createProject();
		const fn = vi.fn();
		once( project, 'projectSaved', fn );
		emit( project, 'projectSaved', { name: 'a', warnings: [] } );
		emit( project, 'projectSaved', { name: 'b', warnings: [] } );
		expect( fn ).toHaveBeenCalledTimes( 1 );

	} );

	it( 'keeps calling the others when one throws', () => {

		const project = createProject();
		const error = vi.spyOn( console, 'error' ).mockImplementation( () => {} );
		const fn = vi.fn();
		on( project, 'error', () => { throw new Error( 'boom' ); } );
		on( project, 'error', fn );
		emit( project, 'error', { source: 'test', message: 'x' } );
		expect( fn ).toHaveBeenCalledTimes( 1 );
		error.mockRestore();

	} );

	it( 'gives two projects their own listeners', () => {

		const a = createProject();
		const b = createProject();
		const fn = vi.fn();
		on( a, 'ready', fn );
		emit( b, 'ready', undefined );
		expect( fn ).not.toHaveBeenCalled();

	} );

} );
