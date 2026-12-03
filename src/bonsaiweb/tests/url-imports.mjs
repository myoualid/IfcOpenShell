// This file was generated with the assistance of an AI coding tool.

// Lets the tests import src/ directly in Node. `import url from 'pkg/file?url'`
// is a build feature (../../ts/build/browser-imports.mjs) that gives the file's
// URL instead of running it. This hook does the same: the file URL, not the file.
// And `@aeco-dev/bonsaiweb` (and `/full`), what a plugin imports (the tests of
// ../bonsaiweb-addons load this hook too), is the source.
// Loaded with `node --import`; Node runs the hooks themselves in a worker.

import { register } from 'node:module';
import { isMainThread } from 'node:worker_threads';

if ( isMainThread ) register( import.meta.url );

const PACKAGE = {
	'@aeco-dev/bonsaiweb': new URL( '../src/index.js', import.meta.url ).href,
	'@aeco-dev/bonsaiweb/full': new URL( '../src/full.js', import.meta.url ).href,
	'@aeco-dev/bonsaiweb/testing': new URL( '../src/testing.js', import.meta.url ).href,
};

export async function resolve( specifier, context, next ) {

	if ( PACKAGE[ specifier ] ) return { url: PACKAGE[ specifier ], shortCircuit: true };
	if ( ! specifier.endsWith( '?url' ) ) return next( specifier, context );
	const { url } = await next( specifier.slice( 0, - 4 ), context );
	const source = `export default ${ JSON.stringify( url ) };`;
	return { url: `data:text/javascript,${ encodeURIComponent( source ) }`, shortCircuit: true };

}
