// This file was generated with the assistance of an AI coding tool.
//
// Frame3DD as WebAssembly: runFrame3dd() runs the Frame3DD program on the
// text of an input file (.3dd), in memory, and gives the text of the files it
// writes. GPL-3.0-or-later, as Frame3DD and HPGnumlib (source/).

import createFrame3dd from './dist/frame3dd.mjs';

/**
 * Runs Frame3DD on the text of an input file, as `frame3dd -i model.3dd -o model.out -q` does.
 *
 * @param {string} input the text of a Frame3DD input file (.3dd)
 * @param {{ args?: string[] }} [options] more options of the command line, as `[ '-s', '1' ]`
 * @returns {Promise<import('./index.js').Frame3ddRun>}
 */
export async function runFrame3dd( input, { args = [] } = {} ) {

	const messages = [];
	const frame3dd = await createFrame3dd( { print: ( line ) => messages.push( line ), printErr: ( line ) => messages.push( line ) } );
	frame3dd.FS.mkdir( '/work' );
	// Frame3DD writes its temporary and output files in FRAME3DD_OUTDIR
	frame3dd.ENV.FRAME3DD_OUTDIR = '/work';
	frame3dd.FS.writeFile( '/work/model.3dd', input );
	let status = 0;
	// in Node, the exit of Frame3DD sets the exit code of the process: it is put back after
	const exitCode = globalThis.process?.exitCode;
	try {

		status = frame3dd.callMain( [ '-i', '/work/model.3dd', '-o', '/work/model.out', '-q', ...args ] ) ?? 0;

	} catch ( error ) {

		// Frame3DD ends with exit(): the status is in the error
		if ( typeof error?.status !== 'number' ) throw error;
		status = error.status;

	} finally {

		if ( globalThis.process ) globalThis.process.exitCode = exitCode;

	}

	const files = {};
	for ( const name of frame3dd.FS.readdir( '/work' ) ) {

		if ( name === '.' || name === '..' || name === 'model.3dd' || name === 'frame3dd.3dd' ) continue;
		files[ name ] = frame3dd.FS.readFile( `/work/${ name }`, { encoding: 'utf8' } );

	}

	return { status, files, messages };

}
