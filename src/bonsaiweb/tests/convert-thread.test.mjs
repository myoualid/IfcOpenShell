import { test } from 'node:test';
import assert from 'node:assert/strict';

import { resolveNumThreads } from '../src/geometry/kernel.js';

test( 'numThreads is 1 when the runtime has no thread support, even if requested', () => {

	const coi = { crossOriginIsolated: true, navigator: { hardwareConcurrency: 16 } };
	assert.equal( resolveNumThreads( undefined, {} ), 1 );
	assert.equal( resolveNumThreads( undefined, coi ), 1 );
	assert.equal( resolveNumThreads( 4, coi ), 1 );
	assert.equal( resolveNumThreads( 4, {}, true ), 1 );

} );

test( 'numThreads follows cores up to 8 with thread support and isolation', () => {

	const coi = { crossOriginIsolated: true, navigator: { hardwareConcurrency: 16 } };
	assert.equal( resolveNumThreads( undefined, coi, true ), 8 );
	assert.equal( resolveNumThreads( 4, coi, true ), 4 );
	assert.equal( resolveNumThreads( 64, coi, true ), 8 );

} );
