// This file was generated with the assistance of an AI coding tool.
//
// Starts Bonsai Web (full flavour) in a container: the example app's
// configuration and plugins. index.html and library.html both use it; the
// studio calls it the first time the Bonsai Web mode is opened.
//
// What a library leaves to its page is here: which plugins load, where a
// project is saved, autosave and recovery, ?src= links, ?debug.

export async function bootBonsai( container = document.body ) {

	const bonsaiweb = await import( '../dist/bonsai-full.js' );
	const { Bonsai, Shell, loadPlugins, enabledPlugins, fileSystemStorage, opfsStorage, autosave, fetchSharedFile, sharedSrc } = bonsaiweb;
	const { BonsaiWebConfiguration: configuration } = await import( './configuration/config.js' );
	const params = new URLSearchParams( location.search );

	// Planning, Costing, 4D/5D Review, Library, Dropbox and the profiler are
	// plugins, not part of the core bundles: `npm run build:addons` builds
	// them into addons/dist/.
	// Without that build they are skipped with an error. Site Logistics lives
	// in the ConstructionProtocol checkout, next to AECGeeks: serve their
	// common parent (002_Projects) to load it.
	const loaded = await loadPlugins( [
		'../addons/dist/planning/',
		'../addons/dist/costing/',
		'../addons/dist/review/',
		'../addons/dist/library/',
		'../addons/dist/profiler/',
		'./addons/hello-world.js',
		'./addons/selection-log.js',
		'../../../../../ConstructionProtocol/addons/site-logistics/',
	] );
	// Dropbox is a factory: it takes the app key this page ships with.
	const dropbox = await import( '../addons/dist/dropbox/index.js' )
		.then( ( module ) => [ module.default( configuration.dropbox ) ] )
		.catch( ( error ) => {

			console.error( `[bonsai] plugin ../addons/dist/dropbox/: ${ error.message }` );
			return [];

		} );
	const plugins = enabledPlugins( [ ...dropbox, ...loaded ] );

	const bonsai = new Bonsai( {
		container,
		geometry: configuration.geometry,
		plugins,
		storage: fileSystemStorage(),
		debug: params.has( 'debug' ),
	} );
	new Shell( bonsai, configuration );
	window.bonsai = bonsai;
	await bonsai.start();

	// A shared link (?src=) opens that file. Otherwise offer the autosave.
	const recovery = opfsStorage();
	const src = sharedSrc( location.search );
	if ( src ) {

		try {

			await bonsai.run( 'project.load', { source: await fetchSharedFile( src, document.baseURI ) } );

		} catch ( error ) {

			console.error( `[bonsai] shared link: ${ error.message }` );

		}

	} else if ( recovery.supported ) {

		const saved = await recovery.read();
		if ( saved && confirm( 'Bonsai Web found an unsaved project from your last visit. Open it?' ) ) {

			await bonsai.project.open( saved );

		} else if ( saved ) {

			await recovery.clear();

		}

	}

	// Unsaved work is copied to the browser's private storage a few seconds
	// after each change, and dropped once the project is saved.
	if ( recovery.supported ) {

		autosave( bonsai, recovery );
		bonsai.on( 'projectSaved', () => void recovery.clear() );

	}

	return bonsai;

}
