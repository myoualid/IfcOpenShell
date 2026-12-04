// This file was generated with the assistance of an AI coding tool.
//
// Starts Bonsai Web in a container: the example app. index.html uses it; a
// page with plugins passes them. Resolves { shell, engine, project }, which
// it also puts on window.bonsai for the console and the browser tests.
//
// What a library leaves to its page is here: where a project is saved,
// autosave and recovery, ?src= links.

export async function bootBonsai( container = document.body, { plugins = [] } = {} ) {

	const [ { createEngine, createProject, on }, { attachUndo }, storage, { createShell, showProject, togglePanel, panelVisible, requestPanel }, { run }, { measureReadout } ] = await Promise.all( [
		import( '../dist/index.js' ),
		import( '../dist/undo.js' ),
		import( '../dist/storage.js' ),
		import( '../dist/shell.js' ),
		import( '../dist/catalog.js' ),
		import( '../dist/measure.js' ),
	] );
	const { fetchSharedFile, sharedSrc } = await import( './remote.js' );
	const { BonsaiWebConfiguration: configuration } = await import( './configuration/config.js' );

	// The page draws at once; the viewer loads into it.
	const shell = createShell( container, configuration );
	const engine = await createEngine( shell.canvas, { viewCache: storage.opfsViewCache() } );
	const project = createProject( engine );
	attachUndo( project );
	await showProject( shell, project, { plugins, storage: storage.fileSystemStorage() } );
	window.bonsai = {
		shell,
		engine,
		project,
		run: ( id, args ) => run( project, id, args ),
		measureReadout: () => measureReadout( project ),
		togglePanel: ( id, show ) => togglePanel( shell, id, show ),
		panelVisible: ( id ) => panelVisible( shell, id ),
		requestPanel: ( id, data ) => requestPanel( shell, id, data ),
		ready: true,
	};

	// A shared link (?src=) opens that file. Otherwise offer the autosave.
	const recovery = storage.opfsStorage();
	const src = sharedSrc( location.search );
	if ( src ) {

		try {

			await run( project, 'model.load', { source: await fetchSharedFile( src, document.baseURI ) } );

		} catch ( error ) {

			console.error( `[bonsai] shared link: ${ error.message }` );

		}

	} else if ( recovery.supported ) {

		const saved = await recovery.read();
		if ( saved && confirm( 'Bonsai Web found an unsaved project from your last visit. Open it?' ) ) {

			await run( project, 'model.load', { source: saved } );

		} else if ( saved ) {

			await recovery.clear();

		}

	}

	// Unsaved work is copied to the browser's private storage a few seconds
	// after each change, and dropped once the project is saved.
	if ( recovery.supported ) {

		storage.autosave( project, recovery );
		on( project, 'projectSaved', () => void recovery.clear() );

	}

	return { shell, engine, project };

}
