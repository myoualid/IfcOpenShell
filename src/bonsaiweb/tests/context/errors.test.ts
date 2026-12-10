// This file was generated with the assistance of an AI coding tool.
//
// The one error the library throws: a plain Error with a code.

import { describe, expect, it } from 'vitest';
import { bonsaiError, isBonsaiError } from '../../src/context/index.js';
import { toBonsaiError } from '../../src/context/errors.js';

describe( 'errors', () => {

	it( 'is an Error with a code and an operation', () => {

		const error = bonsaiError( 'NOT_FOUND', 'no such model', { operation: 'removeModel' } );
		expect( error ).toBeInstanceOf( Error );
		expect( error.name ).toBe( 'BonsaiError' );
		expect( error.code ).toBe( 'NOT_FOUND' );
		expect( error.operation ).toBe( 'removeModel' );
		expect( isBonsaiError( error ) ).toBe( true );
		expect( isBonsaiError( new Error( 'x' ) ) ).toBe( false );

	} );

	it( 'reads a cancel as an AbortError', () => {

		expect( bonsaiError( 'ABORTED', 'cancelled' ).name ).toBe( 'AbortError' );

	} );

	it( 'turns any other error into FAILED, with the original as cause', () => {

		const cause = new Error( 'boom' );
		const error = toBonsaiError( cause, 'fitAll' );
		expect( error.code ).toBe( 'FAILED' );
		expect( error.cause ).toBe( cause );
		expect( error.operation ).toBe( 'fitAll' );
		expect( toBonsaiError( Object.assign( new Error( 'closed' ), { name: 'AbortError' } ) ).code ).toBe( 'ABORTED' );
		const own = bonsaiError( 'NOT_ALLOWED', 'not now' );
		expect( toBonsaiError( own, 'fitAll' ) ).toBe( own );
		expect( own.operation ).toBe( 'fitAll' );
		expect( toBonsaiError( 'text' ).message ).toBe( 'text' );

	} );

} );
