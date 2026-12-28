// This file was generated with the assistance of an AI coding tool.

// Completes the two folders of the viewer page.
//
// node scripts/link-ifcviewer.mjs, once:
// - examples/ifcviewer/vendor/build gets links to the folders where the builds are made. So the
//   page always has the last build of each: build, and load the page again.
// - examples/ifcviewer-npm gets links to the page and the worker of examples/ifcviewer, and to
//   what is not on npm. Windows makes a link to a file only in its Developer Mode.
//
// node scripts/link-ifcviewer.mjs ship, for a web host:
// - examples/ship gets both folders with the builds of this moment, to zip or to upload. The
//   folder of the builds has a name made from the files, and deps.js that name: a browser that
//   kept another build does not mix the two. The files are hard links, so they take no space and
//   Windows can zip them (it cannot zip a link to a folder).
import { createHash } from 'node:crypto';
import { cpSync, linkSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath( new URL( '../', import.meta.url ) );
const examples = join( root, 'examples' );
const ifcopenshell = '../aeco-ifcopenshell/package';
const viewer = '../../../../ifcviewer-horsepower/src/ifcviewer-web/npm'; // the branch that @aeco-dev/viewer is made from: npm run stage

const SOURCES = {
	'viewer/package.json': `${ viewer }/package.json`, // the page shows the version
	'viewer/dist': `${ viewer }/dist`,
	'viewer/COPYING': `${ viewer }/COPYING`,
	'viewer/COPYING.LESSER': `${ viewer }/COPYING.LESSER`,
	'ifcopenshell/package.json': `${ ifcopenshell }/package.json`,
	'ifcopenshell/dist': `${ ifcopenshell }/dist`,
	'ifcopenshell/wasm': `${ ifcopenshell }/wasm`,
	'ifcopenshell/wasm-threads': `${ ifcopenshell }/wasm-threads`,
	'ifcopenshell/COPYING': `${ ifcopenshell }/COPYING`,
	'ifcopenshell/COPYING.LESSER': `${ ifcopenshell }/COPYING.LESSER`,
	'temporal-polyfill': `${ ifcopenshell }/node_modules/temporal-polyfill`,
	'temporal-utils': `${ ifcopenshell }/node_modules/temporal-utils`,
	// for a .bcf: a zip, and XML with the packages that its parser needs
	...Object.fromEntries( [ 'fast-xml-parser', '@nodable/entities', 'fast-xml-builder', 'is-unsafe', 'path-expression-matcher', 'strnum', 'anynum', 'xml-naming', 'fflate' ].map( ( name ) => [ name, `${ ifcopenshell }/node_modules/${ name }` ] ) ),
	ifcview: '../../../../ifcview-rs/crates/ifcview-wasm/pkg-web', // wasm-pack build crates/ifcview-wasm --release --target web --out-dir pkg-web
	'bloody-ifc/dist': '../../../../bloody-ifc/packages/js/dist', // @aeco-dev/bloody-ifc: npm run build
	'bloody-ifc/COPYING': '../../../../bloody-ifc/COPYING',
	'bloody-ifc/COPYING.LESSER': '../../../../bloody-ifc/COPYING.LESSER',
	'bloody-ifc/THIRD-PARTY-NOTICES.md': '../../../../bloody-ifc/THIRD-PARTY-NOTICES.md',
};

if ( process.argv[ 2 ] !== 'ship' ) {

	const links = Object.entries( SOURCES ).map( ( [ name, source ] ) => [ `ifcviewer/vendor/build/${ name }`, source ] );
	links.push( [ 'ifcviewer-npm/vendor/ifcview', SOURCES.ifcview ] );
	for ( const name of [ 'index.html', 'ifcviewer-worker.js' ] ) links.push( [ `ifcviewer-npm/${ name }`, `examples/ifcviewer/${ name }` ] );
	for ( const [ name, source ] of links ) {

		const link = join( examples, name );
		mkdirSync( dirname( link ), { recursive: true } );
		rmSync( link, { force: true } ); // the link of before. It does not remove a real folder
		symlinkSync( join( root, source ), link, statSync( join( root, source ) ).isFile() ? 'file' : 'junction' ); // by path, so it still works after a build made the folder again
		console.log( `${ name } -> ${ source }` );

	}

} else {

	const UNUSED = /\.map$|\.d\.ts$|\.gitignore$|package\.json$/; // what the page never loads
	const files = []; // [ file, its place in the build ]
	for ( const [ name, source ] of Object.entries( SOURCES ) ) {

		const from = join( root, source );
		const all = statSync( from ).isFile() ? [ from ] : readdirSync( from, { recursive: true, withFileTypes: true } ).filter( ( entry ) => entry.isFile() ).map( ( entry ) => join( entry.parentPath, entry.name ) );
		for ( const file of all.sort() ) if ( file === from || ! UNUSED.test( file ) ) files.push( [ file, join( name, relative( from, file ) ).replaceAll( '\\', '/' ) ] );

	}

	const pages = {
		ifcviewer: [ 'build', files ],
		'ifcviewer-npm': [ 'ifcview', files.filter( ( [ , name ] ) => name.startsWith( 'ifcview/' ) ).map( ( [ file, name ] ) => [ file, name.slice( 8 ) ] ) ],
	};
	for ( const [ page, [ kind, links ] ] of Object.entries( pages ) ) {

		const from = join( examples, page );
		const to = join( examples, 'ship', page );
		const local = join( from, 'vendor', kind ); // the links to the folders, and all builds of before
		rmSync( to, { recursive: true, force: true } );
		cpSync( from, to, { recursive: true, dereference: true, filter: ( path ) => ! path.startsWith( local ) } );

		const hash = createHash( 'sha256' );
		for ( const [ file, name ] of links ) hash.update( name ).update( readFileSync( file ) );
		const build = `${ kind }-${ hash.digest( 'hex' ).slice( 0, 8 ) }`;
		for ( const [ file, name ] of links ) {

			const link = join( to, 'vendor', build, name );
			mkdirSync( dirname( link ), { recursive: true } );
			linkSync( file, link );

		}

		const deps = readFileSync( join( from, 'deps.js' ), 'utf8' );
		if ( ! deps.includes( `'./vendor/${ kind }` ) ) throw new Error( `deps.js of ${ page } does not name ./vendor/${ kind }` );
		writeFileSync( join( to, 'deps.js' ), deps.replace( `'./vendor/${ kind }`, `'./vendor/${ build }` ) );
		console.log( `${ links.length } files in ${ join( to, 'vendor', build ) }` );
		if ( page === 'ifcviewer' ) writeFileSync( join( to, 'vendor/SOURCES.txt' ), `Where each file comes from. Made by scripts/link-ifcviewer.mjs of ifcopenshell-js.

${ Object.entries( SOURCES ).map( ( [ name, source ] ) => `${ build }/${ name }\n    ${ relative( join( root, '../../../..' ), join( root, source ) ).replaceAll( '\\', '/' ) }\n` ).join( '' ) }es-module-shims
    downloaded: es-module-shims 2.8.4 from npm
fonts
    downloaded: Google Fonts, the addresses are in fonts.css
` );

	}

}
