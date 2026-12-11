// This file was generated with the assistance of an AI coding tool.
// tag::example
import { expect, it } from 'vitest';
import { createContext, runOperation } from '@aeco-dev/bonsaiweb';
import { setFireRating } from './fire.js';

it( 'refuses when no wall is active', async () => {

	await expect( runOperation( createContext(), setFireRating ) ).rejects.toMatchObject( { code: 'NOT_ALLOWED' } );

} );
// end::example
