// This file was generated with the assistance of an AI coding tool.
//
// Starts Bonsai Web (full flavour) in a container: the example app's
// configuration. index.html uses it; a page with plugins passes them
// (../../bonsaiweb-addons/index.html). Returns { bonsai, shell }.
//
// What a library leaves to its page is here: where a
// project is saved, autosave and recovery, ?src= links, ?debug.

export async function bootBonsai( container = document.body, { plugins = [] } = {} ) {

	const bonsaiweb = await import( '../dist/bonsai-full.js' );
	const { Bonsai, Shell, fileSystemStorage, opfsStorage, autosave } = bonsaiweb;
	const { fetchSharedFile, sharedSrc } = await import( './remote.js' );
	const { BonsaiWebConfiguration: configuration } = await import( './configuration/config.js' );
	const params = new URLSearchParams( location.search );

	const bonsai = new Bonsai( {
		container,
		plugins,
		storage: fileSystemStorage(),
		debug: params.has( 'debug' ),
	} );
	const shell = new Shell( bonsai, configuration );
	window.bonsai = bonsai;
	window.shell = shell;
	await bonsai.start();

	// A shared link (?src=) opens that file. Otherwise offer the autosave.
	const recovery = opfsStorage();
	const src = sharedSrc( location.search );
	if ( src ) {

		try {

			await bonsai.ops.run( 'model.load', { source: await fetchSharedFile( src, document.baseURI ) } );

		} catch ( error ) {

			console.error( `[bonsai] shared link: ${ error.message }` );

		}

	} else if ( recovery.supported ) {

		const saved = await recovery.read();
		if ( saved && confirm( 'Bonsai Web found an unsaved project from your last visit. Open it?' ) ) {

			await bonsai.tool.Federation.open( saved );

		} else if ( saved ) {

			await recovery.clear();

		}

	}

	// Unsaved work is copied to the browser's private storage a few seconds
	// after each change, and dropped once the project is saved.
	if ( recovery.supported ) {

		autosave( bonsai, recovery );
		bonsai.signals.on( 'projectSaved', () => void recovery.clear() );

	}

	return { bonsai, shell };

}
