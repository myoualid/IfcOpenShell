// This file was generated with the assistance of an AI coding tool.
//
// Bonsai Web Exchange: Zero inside a CDE. Each file comes from the server of
// the CDE (cde.ts), at the address of the `cde` parameter, or ../cde/.
//
//   index.html             the uploader: Open sends the file to the CDE, and
//                          the .ifcview that this browser makes goes there too
//   index.html?file=<name> a user who opens files/<name> of the CDE, with the
//                          .ifcview of the uploader

import { loadModel, opfsViewCache } from '@aeco-dev/bonsaiweb';
import { bootApp, viewerRibbon } from '../shared/boot.js';
import { cdeStorage, cdeViewCache, uploadFile } from './cde.js';

const params = new URLSearchParams( location.search );
const base = new URL( params.get( 'cde' ) ?? '../cde/', location.href ).href;
const name = params.get( 'file' );

const { context } = await bootApp( document.body, {
	title: 'Bonsai Web Exchange',
	ribbon: viewerRibbon(),
	storage: cdeStorage( base ),
	viewCache: cdeViewCache( base, { upload: ! name, local: opfsViewCache() } ),
	recovery: false,
} );
// the upload that Open does, for the console and the browser tests
window.bonsai.upload = async ( file: File ) => {

	await uploadFile( base, file );
	return loadModel( context, file );

};

if ( name ) await loadModel( context, `${ base }files/${ encodeURIComponent( name ) }` );
