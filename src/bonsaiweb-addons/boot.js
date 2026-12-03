// This file was generated with the assistance of an AI coding tool.
//
// Bonsai Web with every add-on: the core's example page (../bonsaiweb/app)
// and the plugins of this folder, built by `npm run build` into dist/.

import { bootBonsai } from '../bonsaiweb/app/boot-bonsai.js';

// The Dropbox app key this page ships with.
const DROPBOX = { clientId: 'idh1h4o0gs8nx2z' };

const { loadPlugins } = await import( '../bonsaiweb/dist/bonsai-full.js' );
const loaded = await loadPlugins( [
	'./dist/sequence/',
	'./dist/cost/',
	'./dist/review/',
	'./dist/library/',
	'./dist/profiler/',
	'./dist/terminal/',
	'./dist/selection-log/',
	'./dist/hello-world/',
] );
// Dropbox is a factory: it takes the app key.
const dropbox = await import( './dist/dropbox/index.js' )
	.then( ( module ) => [ module.default( DROPBOX ) ] )
	.catch( ( error ) => {

		console.error( `[bonsai] plugin ./dist/dropbox/: ${ error.message }` );
		return [];

	} );

await bootBonsai( document.body, { plugins: [ ...dropbox, ...loaded ] } );
