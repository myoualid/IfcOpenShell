// This file was generated with the assistance of an AI coding tool.
//
// Serves the 002_Projects tree so the app, drawUI, and IfcOpenShell resolve.
// python -m http.server sends no Cache-Control, and the browser then keeps
// the previous bundle: a refresh never shows the latest build. Every
// response here is no-store.

import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve( fileURLToPath( new URL( '.', import.meta.url ) ), '../../../../..' );
const port = Number( process.argv[ 2 ] || 8080 );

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

server.listen( port, '0.0.0.0', () => {

	console.log( `no-store  http://127.0.0.1:${ port }/` );
	console.log( root );

} );
