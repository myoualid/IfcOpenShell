import { test } from 'node:test';
import assert from 'node:assert/strict';

import { Ifc } from '../src/tools/ifc.js';

test( 'numThreads is 1 when the runtime has no thread support, even if requested', () => {

	const coi = { crossOriginIsolated: true, navigator: { hardwareConcurrency: 16 } };
	assert.equal( Ifc.threads( undefined, {} ), 1 );
	assert.equal( Ifc.threads( undefined, coi ), 1 );
	assert.equal( Ifc.threads( 4, coi ), 1 );
	assert.equal( Ifc.threads( 4, {}, true ), 1 );

} );

test( 'numThreads follows cores up to 8 with thread support and isolation', () => {

	const coi = { crossOriginIsolated: true, navigator: { hardwareConcurrency: 16 } };
	assert.equal( Ifc.threads( undefined, coi, true ), 8 );
	assert.equal( Ifc.threads( 4, coi, true ), 4 );
	assert.equal( Ifc.threads( 64, coi, true ), 8 );

} );
