// This file was generated with the assistance of an AI coding tool.
//
// Signals: what happens and is not data. A load finishing, an error with
// no caller. The UI follows the data, not the signals.

import { describe, expect, it, vi } from 'vitest';
import { createContext, on } from '../../src/context/index.js';
import { emit } from '../../src/context/signals.js';

describe( 'signals', () => {

	it( 'calls each listener with the payload, until it is removed', () => {

		const context = createContext();
		const seen: string[] = [];
		const off = on( context, 'modelLoaded', ( { modelId } ) => seen.push( modelId ) );
		emit( context, 'modelLoaded', { modelId: 'a' } );
		off();
		emit( context, 'modelLoaded', { modelId: 'b' } );
		expect( seen ).toEqual( [ 'a' ] );

	} );

	it( 'keeps calling the others when one throws', () => {

		const context = createContext();
		const error = vi.spyOn( console, 'error' ).mockImplementation( () => {} );
		const fn = vi.fn();
		on( context, 'error', () => { throw new Error( 'boom' ); } );
		on( context, 'error', fn );
		emit( context, 'error', { source: 'test', message: 'x' } );
		expect( fn ).toHaveBeenCalledTimes( 1 );
		error.mockRestore();

	} );

	it( 'gives two projects their own listeners', () => {

		const a = createContext();
		const b = createContext();
		const fn = vi.fn();
		on( a, 'modelLoaded', fn );
		emit( b, 'modelLoaded', { modelId: 'm1' } );
		expect( fn ).not.toHaveBeenCalled();

	} );

} );
