// This file was generated with the assistance of an AI coding tool.

// Serves src/ts for examples/ifcviewer. The pages are cross-origin isolated, which
// the threaded wasm needs. node scripts/serve.mjs [port]
import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath( new URL( '../../', import.meta.url ) );
const page = '/ifcopenshell-js/examples/ifcviewer/index.html';
const port = Number( process.argv[ 2 ] ?? 5192 );
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json', '.css': 'text/css' };

createServer( ( request, response ) => {

	try {

		const { pathname } = new URL( request.url, 'http://localhost' );
		if ( pathname === '/' ) return response.writeHead( 302, { Location: page } ).end();
		const file = normalize( join( root, decodeURIComponent( pathname ) ) );
		if ( ! file.startsWith( root ) || ! statSync( file ).isFile() ) throw new Error( 'not a file' );
		response.writeHead( 200, {
			'Content-Type': types[ extname( file ) ] ?? 'application/octet-stream',
			'Content-Length': statSync( file ).size,
			'Cross-Origin-Opener-Policy': 'same-origin',
			'Cross-Origin-Embedder-Policy': 'require-corp',
			'Cache-Control': 'no-store',
		} );
		createReadStream( file ).pipe( response );

	} catch {

		response.writeHead( 404 ).end( 'not found' );

	}

} ).listen( port, '127.0.0.1', () => console.log( `http://localhost:${ port }${ page }` ) );
