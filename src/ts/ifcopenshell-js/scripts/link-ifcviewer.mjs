// This file was generated with the assistance of an AI coding tool.

// Completes the two folders of the viewer page: node scripts/link-ifcviewer.mjs
// - examples/ifcviewer-npm gets the page and the worker of examples/ifcviewer
// - examples/ifcviewer/vendor/build-<name> gets the builds, and deps.js that name. The
//   name is made from the files: a browser that kept another build does not mix the two.
// Then zip or copy either folder to ship the page. The files are hard links, so they
// take no space and Windows can zip them (it cannot zip symlinks). A build or an editor
// that writes a file again leaves the old one here: run this again after each build,
// and before you ship.
import { createHash } from 'node:crypto';
import { linkSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath( new URL( '../', import.meta.url ) );
const page = join( root, 'examples/ifcviewer' );
const vendor = join( page, 'vendor' );
const ifcopenshell = '../aeco-ifcopenshell/package';
const viewer = '../../../../ifcopenshell-fork/src/ifcviewer-web/npm'; // the build of the other checkout, newer than the one on npm

const SOURCES = {
	'viewer/dist': `${ viewer }/dist`,
	'viewer/COPYING': `${ viewer }/COPYING`,
	'viewer/COPYING.LESSER': `${ viewer }/COPYING.LESSER`,
	'ifcopenshell/dist': `${ ifcopenshell }/dist`,
	'ifcopenshell/wasm': `${ ifcopenshell }/wasm`,
	'ifcopenshell/wasm-threads': `${ ifcopenshell }/wasm-threads`,
	'ifcopenshell/COPYING': `${ ifcopenshell }/COPYING`,
	'ifcopenshell/COPYING.LESSER': `${ ifcopenshell }/COPYING.LESSER`,
	'temporal-polyfill': `${ ifcopenshell }/node_modules/temporal-polyfill`,
	'temporal-utils': `${ ifcopenshell }/node_modules/temporal-utils`,
};
const UNUSED = /\.map$|\.d\.ts$|[\\/]dist[\\/]toolkit[\\/]/; // what the page never loads

const links = []; // [ file, its place in the build ]
for ( const [ name, source ] of Object.entries( SOURCES ) ) {

	const from = join( root, source );
	const files = statSync( from ).isFile() ? [ from ] : readdirSync( from, { recursive: true, withFileTypes: true } ).filter( ( entry ) => entry.isFile() ).map( ( entry ) => join( entry.parentPath, entry.name ) );
	for ( const file of files.sort() ) if ( ! UNUSED.test( file ) ) links.push( [ file, join( name, relative( from, file ) ).replaceAll( '\\', '/' ) ] );

}

const hash = createHash( 'sha256' );
for ( const [ file, name ] of links ) hash.update( name ).update( readFileSync( file ) );
const build = `build-${ hash.digest( 'hex' ).slice( 0, 8 ) }`;

for ( const name of readdirSync( vendor ) ) if ( name.startsWith( 'build-' ) ) rmSync( join( vendor, name ), { recursive: true } );
for ( const [ file, name ] of links ) {

	const link = join( vendor, build, name );
	mkdirSync( dirname( link ), { recursive: true } );
	linkSync( file, link );

}

const deps = readFileSync( join( page, 'deps.js' ), 'utf8' );
writeFileSync( join( page, 'deps.js' ), deps.replace( /vendor\/build-\w+/, `vendor/${ build }` ) );

for ( const name of [ 'index.html', 'ifcviewer-worker.js' ] ) {

	const link = join( root, 'examples/ifcviewer-npm', name );
	rmSync( link, { force: true } );
	linkSync( join( page, name ), link );

}

const projects = join( root, '../../../..' ); // the folder with both checkouts
writeFileSync( join( vendor, 'SOURCES.txt' ), `Where each file comes from. Made by scripts/link-ifcviewer.mjs of ifcopenshell-js.

${ Object.entries( SOURCES ).map( ( [ name, source ] ) => `${ build }/${ name }\n    ${ relative( projects, join( root, source ) ).replaceAll( '\\', '/' ) }\n` ).join( '' ) }es-module-shims
    downloaded: es-module-shims 2.8.4 from npm
fonts
    downloaded: Google Fonts, the addresses are in fonts.css
` );
console.log( `${ links.length } files in ${ join( vendor, build ) }` );
