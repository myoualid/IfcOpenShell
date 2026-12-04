// This file was generated with the assistance of an AI coding tool.
//
// The element rows of the viewer and the ids that functions take.

import { describe, expect, it } from 'vitest';
import { guidsByModel, guidsOf, objectIdsOf } from '../../src/engine/objects.js';

const rows = [
	{ objectId: 1, guid: 'wall', sourceId: 10 },
	{ objectId: 2, guid: 'wall', sourceId: 10 },
	{ objectId: 3, guid: 'slab', sourceId: 10 },
	{ objectId: 4, guid: 'door', sourceId: 20 },
	{ objectId: 5, guid: 'mesh', sourceId: 99 },
];
const modelIdOf = ( sourceId: number | null | undefined ) => ( { 10: 'a', 20: 'b' } as Record<number, string> )[ sourceId ?? - 1 ] ?? null;

describe( 'viewer objects', () => {

	it( 'gives the objectIds of a source, all or by GlobalId', () => {

		expect( objectIdsOf( rows, 10 ) ).toEqual( [ 1, 2, 3 ] );
		expect( objectIdsOf( rows, 10, [ 'wall' ] ) ).toEqual( [ 1, 2 ] );
		expect( objectIdsOf( rows, 30 ) ).toEqual( [] );

	} );

	it( 'gives the GlobalIds of a source once each', () => {

		expect( guidsOf( rows, 10 ) ).toEqual( [ 'wall', 'slab' ] );

	} );

	it( 'groups objectIds, GlobalIds and picks by model, without meshes', () => {

		const out = guidsByModel( rows, [ 1, 'door', { objectId: 3 }, { guid: 'wall' }, 5 ], modelIdOf );
		expect( [ ...out ] ).toEqual( [[ 'a', [ 'wall', 'slab' ]], [ 'b', [ 'door' ]]] );
		expect( [ ...guidsByModel( rows, [ 99 ], modelIdOf ) ] ).toEqual( [] );

	} );

} );
