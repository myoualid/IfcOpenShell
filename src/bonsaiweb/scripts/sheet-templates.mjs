// This file was generated with the assistance of an AI coding tool.
//
// Writes apps/files/ifc/sheet-templates.ifc: the standard title block
// templates (standardTitleblocks() of src/drawing/templates.ts) as
// IfcTypeProducts of ApplicableOccurrence
// IfcAnnotation/TITLEBLOCK, in an IFC4 file in millimetres.
// It builds the source in memory, so it needs no dist/.
//
//   node scripts/sheet-templates.mjs

import { rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath( new URL( '..', import.meta.url ) );
const output = join( root, 'apps/files/ifc/sheet-templates.ifc' );

const { outputFiles } = await build( {
	stdin: {
		contents: [
			'export { blankIfc } from "./src/ifc/file.ts";',
			'export { addTitleblock } from "./src/ifc/titleblock.ts";',
			'export { standardTitleblocks } from "./src/drawing/templates.ts";',
		].join( '\n' ),
		resolveDir: root,
		loader: 'ts',
	},
	bundle: true,
	format: 'esm',
	platform: 'node',
	packages: 'external',
	write: false,
} );

// next to this script, so that Node finds @aeco-dev/ifcopenshell
const module = join( root, 'scripts', '.sheet-templates.tmp.mjs' );
try {

	await writeFile( module, outputFiles[ 0 ].text );
	const { addTitleblock, blankIfc, standardTitleblocks } = await import( pathToFileURL( module ).href );
	const library = await blankIfc( 'Sheet templates' );
	for ( const template of standardTitleblocks() ) addTitleblock( library, template );
	await writeFile( output, library.toString() );
	console.log( `${ output }: ${ standardTitleblocks().length } templates` );

} finally {

	await rm( module, { force: true } );

}
