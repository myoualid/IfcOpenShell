// This file was generated with the assistance of an AI coding tool.
//
// The one error the library throws: a plain Error with a code.

import { describe, expect, it } from 'vitest';
import { ERROR_CODES, bonsaiError, errorData, isBonsaiError } from '../../src/project/index.js';
import { toBonsaiError } from '../../src/project/errors.js';

describe( 'errors', () => {

	it( 'is an Error with a code and an operation', () => {

		const error = bonsaiError( 'NOT_FOUND', 'no such model', { operation: 'model.remove' } );
		expect( error ).toBeInstanceOf( Error );
		expect( error.name ).toBe( 'BonsaiError' );
		expect( error.code ).toBe( 'NOT_FOUND' );
		expect( error.operation ).toBe( 'model.remove' );
		expect( isBonsaiError( error ) ).toBe( true );
		expect( isBonsaiError( new Error( 'x' ) ) ).toBe( false );
		expect( errorData( error ) ).toEqual( { code: 'NOT_FOUND', message: 'no such model', operation: 'model.remove' } );

	} );

	it( 'reads a cancel as an AbortError', () => {

		expect( bonsaiError( 'ABORTED', 'cancelled' ).name ).toBe( 'AbortError' );

	} );

	it( 'turns any other error into FAILED, with the original as cause', () => {

		const cause = new Error( 'boom' );
		const error = toBonsaiError( cause, 'view.fitAll' );
		expect( error.code ).toBe( 'FAILED' );
		expect( error.cause ).toBe( cause );
		expect( error.operation ).toBe( 'view.fitAll' );
		expect( toBonsaiError( Object.assign( new Error( 'closed' ), { name: 'AbortError' } ) ).code ).toBe( 'ABORTED' );
		const own = bonsaiError( 'NOT_ALLOWED', 'not now' );
		expect( toBonsaiError( own, 'view.fitAll' ) ).toBe( own );
		expect( own.operation ).toBe( 'view.fitAll' );
		expect( toBonsaiError( 'text' ).message ).toBe( 'text' );

	} );

	it( 'knows its codes', () => {

		expect( ERROR_CODES ).toContain( 'INVALID_ARGUMENT' );
		// @ts-expect-error: not a code
		expect( () => bonsaiError( 'NOPE', 'x' ) ).toThrow( TypeError );

	} );

} );
