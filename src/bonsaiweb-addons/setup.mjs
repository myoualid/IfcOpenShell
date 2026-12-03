// This file was generated with the assistance of an AI coding tool.
//
// The add-ons are built and tested against the Bonsai Web next to them, with
// its node_modules: the same esbuild, ifcopenshell and gui, linked or not.
// This links ../bonsaiweb/node_modules here (a junction on Windows).
//
//   npm run setup        once, after npm install in ../bonsaiweb

import { existsSync, lstatSync, symlinkSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname( fileURLToPath( import.meta.url ) );
const target = resolve( here, '../bonsaiweb/node_modules' );
const link = resolve( here, 'node_modules' );

if ( ! existsSync( target ) ) throw new Error( `${ target } is missing: run npm install in ../bonsaiweb first` );
if ( existsSync( link ) || lstatSync( link, { throwIfNoEntry: false } ) ) {

	console.log( `${ link } is there already` );

} else {

	symlinkSync( target, link, 'junction' );
	console.log( `${ link } → ${ target }` );

}
