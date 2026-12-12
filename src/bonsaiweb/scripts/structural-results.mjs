// This file was generated with the assistance of an AI coding tool.
//
// Adds the results of the analysis of Bonsai Web to the structural examples
// that scripts/structural-examples.py makes. Build the library first:
//
//     npm run build && node scripts/structural-results.mjs

import { readFile, writeFile } from 'node:fs/promises';
import { analyse, openIfc, readStructural, writeResults } from '../dist/index.js';

const files = [ 'office_frame.ifc', 'footbridge.ifc' ];

for ( const name of files ) {

	const path = new URL( `../apps/files/ifc/${ name }`, import.meta.url );
	const ifc = await openIfc( new Uint8Array( await readFile( path ) ), name );
	for ( const model of await readStructural( ifc ) ) {

		const { results, warnings } = await analyse( model );
		if ( warnings.length ) throw new Error( `${ name }: ${ warnings.join( ' ' ) }` );
		await writeResults( ifc, model.id, results );
		console.log( `${ name }: ${ model.name }, ${ results.length } results` );

	}

	await writeFile( path, ifc.toString() );

}
