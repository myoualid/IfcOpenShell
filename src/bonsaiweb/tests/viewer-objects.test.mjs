// This file was generated with the assistance of an AI coding tool.
//
// The element rows of the viewer and the ids operations take
// (src/viewer/objects.js).

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { guidsByModel, guidsOf, objectIdsOf } from '../src/viewer/objects.js';

const rows = [
	{ objectId: 1, guid: 'wall', sourceId: 10 },
	{ objectId: 2, guid: 'wall', sourceId: 10 },
	{ objectId: 3, guid: 'slab', sourceId: 10 },
	{ objectId: 4, guid: 'door', sourceId: 20 },
	{ objectId: 5, guid: 'mesh', sourceId: 99 },
];
const modelIdOf = ( sourceId ) => ( { 10: 'a', 20: 'b' } )[ sourceId ] ?? null;

describe( 'viewer objects', () => {

	it( 'gives the objectIds of a source, all or by GlobalId', () => {

		assert.deepEqual( objectIdsOf( rows, 10 ), [ 1, 2, 3 ] );
		assert.deepEqual( objectIdsOf( rows, 10, [ 'wall' ] ), [ 1, 2 ] );
		assert.deepEqual( objectIdsOf( rows, 30 ), [] );

	} );

	it( 'gives the GlobalIds of a source once each', () => {

		assert.deepEqual( guidsOf( rows, 10 ), [ 'wall', 'slab' ] );

	} );

	it( 'groups objectIds, GlobalIds and picks by model, without meshes', () => {

		const out = guidsByModel( rows, [ 1, 'door', { objectId: 3 }, { guid: 'wall' }, 5 ], modelIdOf );
		assert.deepEqual( [ ...out ], [ [ 'a', [ 'wall', 'slab' ] ], [ 'b', [ 'door' ] ] ] );
		assert.deepEqual( [ ...guidsByModel( rows, [ 99 ], modelIdOf ) ], [] );

	} );

} );
