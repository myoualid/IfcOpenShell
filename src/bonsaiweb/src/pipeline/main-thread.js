// Main-thread counterpart of worker.js. Loader imports it on demand; the
// build inlines it into the bundle.

import { createLogger } from '../util/log.js';

const log = createLogger( 'convert-main' );

let ready = null;

export async function convertBytes( bytes, filename, { kernel, numThreads, settings, exclude, onProgress, onPart } ) {

	ready ??= import( './ifcopenshell/convert.js' );
	const pipeline = await ready;
	log.log( `${ filename } (kernel=${ kernel })` );
	return pipeline.convertBytes( bytes, filename, { kernel, numThreads, settings, exclude, onProgress, onPart } );

}
