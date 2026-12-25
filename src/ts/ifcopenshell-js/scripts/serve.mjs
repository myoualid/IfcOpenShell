// This file was generated with the assistance of an AI coding tool.

// Serves src/ts for ifcviewer.html. The pages are cross-origin isolated, which
// the threaded wasm needs. node scripts/serve.mjs [port] [viewer]
// With `viewer`, the dist folder of a local viewer build, the page uses that
// build and not the published one.
import { createServer } from 'node:http';
import { createReadStream, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath( new URL( '../../', import.meta.url ) );
const page = '/ifcopenshell-js/ifcviewer.html';
const port = Number( process.argv[ 2 ] ?? 5192 );
const viewer = process.argv[ 3 ] && resolve( process.argv[ 3 ] );
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json' };

createServer( ( request, response ) => {

	try {

		const { pathname } = new URL( request.url, 'http://localhost' );
		if ( pathname === '/' ) return response.writeHead( 302, { Location: page } ).end();
		const [ folder, path ] = viewer && pathname.startsWith( '/viewer/' ) ? [ viewer, pathname.slice( 7 ) ] : [ root, pathname ];
		const file = normalize( join( folder, decodeURIComponent( path ) ) );
		if ( ! file.startsWith( folder ) || ! statSync( file ).isFile() ) throw new Error( 'not a file' );
		const local = viewer && pathname === page && Buffer.from( readFileSync( file, 'utf8' ).replace( /https:\/\/cdn\.jsdelivr\.net\/npm\/@aeco-dev\/viewer@[^/]+\/dist\//g, '/viewer/' ) );
		response.writeHead( 200, {
			'Content-Type': types[ extname( file ) ] ?? 'application/octet-stream',
			'Content-Length': local ? local.length : statSync( file ).size,
			'Cross-Origin-Opener-Policy': 'same-origin',
			'Cross-Origin-Embedder-Policy': 'require-corp',
			'Cache-Control': 'no-store',
		} );
		if ( local ) response.end( local );
		else createReadStream( file ).pipe( response );

	} catch {

		response.writeHead( 404 ).end( 'not found' );

	}

} ).listen( port, '127.0.0.1', () => console.log( `http://localhost:${ port }${ page }` ) );
