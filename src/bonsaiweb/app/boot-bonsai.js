// This file was generated with the assistance of an AI coding tool.
//
// Starts Bonsai Web in a container: the example app. index.html uses it; a
// page with plugins passes them. Resolves { shell, engine, context }, which
// it also puts on window.bonsai for the console and the browser tests.
//
// What a library leaves to its page is here: where a context is saved,
// autosave and recovery, ?src= links.

export async function bootBonsai( container = document.body, { plugins = [] } = {} ) {

	const lib = await import( '../dist/index.js' );
	const { attachUndo, autosave, createEngine, createContext, createShell, fileSystemStorage, loadModel, measureReadout, on, opfsStorage, opfsViewCache, panelVisible, requestPanel, showContext, togglePanel } = lib;
	const { fetchSharedFile, sharedSrc } = await import( './remote.js' );
	const { BonsaiWebConfiguration: configuration } = await import( './configuration/config.js' );

	// The page draws at once; the viewer loads into it.
	const shell = await createShell( container, configuration );
	const engine = await createEngine( shell.canvas, { viewCache: opfsViewCache() } );
	const context = createContext( engine );
	attachUndo( context );
	await showContext( shell, context, { plugins, storage: fileSystemStorage() } );
	window.bonsai = {
		shell,
		engine,
		context,
		// the main entry, for the console: bonsai.lib.fitAll( bonsai.context )
		lib,
		measureReadout: () => measureReadout( context ),
		togglePanel: ( id, show ) => togglePanel( shell, id, show ),
		panelVisible: ( id ) => panelVisible( shell, id ),
		requestPanel: ( id, data ) => requestPanel( shell, id, data ),
		ready: true,
	};

	// A shared link (?src=) opens that file. Otherwise offer the autosave.
	const recovery = opfsStorage();
	const src = sharedSrc( location.search );
	if ( src ) {

		try {

			await loadModel( context, await fetchSharedFile( src, document.baseURI ) );

		} catch ( error ) {

			console.error( `[bonsai] shared link: ${ error.message }` );

		}

	} else if ( recovery.supported ) {

		const saved = await recovery.read();
		if ( saved && confirm( 'Bonsai Web found unsaved work from your last visit. Open it?' ) ) {

			await loadModel( context, saved );

		} else if ( saved ) {

			await recovery.clear();

		}

	}

	// Unsaved work is copied to the browser's private storage a few seconds
	// after each change, and dropped once the context is saved.
	if ( recovery.supported ) {

		autosave( context, recovery );
		on( context, 'contextSaved', () => void recovery.clear() );

	}

	return { shell, engine, context };

}
