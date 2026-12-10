// This file was generated with the assistance of an AI coding tool.
//
// Serves a folder for development and for the browser tests.
//
//   node scripts/serve.mjs [port] [--root <folder>]
//
// Without --root it serves this package. The pages map the dependencies
// into node_modules, and a linked dependency (file:, npm link) is read
// through its link.
//
// It listens on 127.0.0.1 only: no other computer of the network can read
// the folder.
//
// python -m http.server sends no Cache-Control, and the browser then keeps
// the previous bundle: a refresh never shows the latest build. Every
// response here is no-store.

import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const given = process.argv.indexOf( '--root' );
const root = given > 0 ? resolve( process.argv[ given + 1 ] ) : resolve( fileURLToPath( new URL( '.', import.meta.url ) ), '..' );
const port = Number( process.argv.slice( 2 ).find( ( arg, index, list ) => /^\d+$/.test( arg ) && list[ index - 1 ] !== '--root' ) || 8080 );

const types = {
	'.html': 'text/html; charset=utf-8',
	'.js': 'text/javascript; charset=utf-8',
	'.mjs': 'text/javascript; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.json': 'application/json; charset=utf-8',
	'.wasm': 'application/wasm',
	'.svg': 'image/svg+xml',
	'.png': 'image/png',
	'.ico': 'image/x-icon',
	'.ifc': 'application/octet-stream',
	'.map': 'application/json; charset=utf-8',
};

const server = createServer( async ( request, response ) => {

	try {

		const url = new URL( request.url, 'http://127.0.0.1' );
		let pathname = decodeURIComponent( url.pathname );
		if ( pathname.endsWith( '/' ) ) pathname += 'index.html';
		const path = normalize( join( root, pathname ) );
		if ( path !== root && ! path.startsWith( root + sep ) ) {

			response.writeHead( 403 );
			response.end();
			return;

		}

		const info = await stat( path );
		if ( ! info.isFile() ) {

			response.writeHead( 404 );
			response.end();
			return;

		}

		response.writeHead( request.method === 'HEAD' || request.method === 'GET' ? 200 : 405, {
			'Content-Type': types[ extname( path ).toLowerCase() ] || 'application/octet-stream',
			'Content-Length': info.size,
			'Cache-Control': 'no-store',
		} );
		if ( request.method === 'HEAD' ) {

			response.end();
			return;

		}

		if ( request.method !== 'GET' ) {

			response.end();
			return;

		}

		createReadStream( path ).pipe( response );

	} catch ( error ) {

		response.writeHead( error?.code === 'ENOENT' ? 404 : 500 );
		response.end();

	}

} );

server.listen( port, '127.0.0.1', () => {

	console.log( `no-store  http://127.0.0.1:${ port }/` );
	console.log( root );

} );
