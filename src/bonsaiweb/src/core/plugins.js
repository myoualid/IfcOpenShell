// This file was generated with the assistance of an AI coding tool.

// Plugins: features that live outside the core, built-in or loaded by URL.
//
//   export default definePlugin( {
//       id: 'review',
//       name: '4D/5D Review',
//       description: 'Plays the schedules on the model.',
//       commands: [ ReviewPlay, ReviewStop ],
//       events: { reviewState: '{ playing, time }' },
//       state: { version: 1, initial: { moments: [] } },   // saved in the project
//       setup( bonsai ) { …; return () => { /* cleanup */ }; },
//       ui: () => import( './ui.js' ),                     // only a shell calls it
//       ribbon: { tab, group, buttons: [ { command, args, icon } ] },
//   } );
//
// The session receives the plugins in its options and installs them in
// order. A plugin gets the session in setup() and in its commands
// (this.bonsai). There is no global, and no unregistering at runtime: the
// page chooses its plugins before it creates the session.

export function definePlugin( plugin ) {

	if ( ! plugin || typeof plugin !== 'object' ) throw new Error( 'definePlugin: a plugin is an object' );
	if ( ! /^[a-z][a-z0-9-]*$/.test( plugin.id ?? '' ) ) throw new Error( `definePlugin: "${ plugin.id }" is not a lower-case id` );
	return Object.freeze( { commands: [], ...plugin } );

}

// Loads plugins by URL, in order: each module's default export. A plugin that
// fails to load is logged and left out.
export async function loadPlugins( urls = [], { base = globalThis.document?.baseURI } = {} ) {

	const loaded = await Promise.all( urls.map( async ( entry ) => {

		if ( typeof entry !== 'string' ) return entry;
		const href = new URL( entry.endsWith( '/' ) ? `${ entry }index.js` : entry, base ).href;
		try {

			const module = await import( href );
			return definePlugin( module.default ?? module.plugin );

		} catch ( error ) {

			console.error( `[bonsai] plugin ${ entry }: ${ error.message }` );
			return null;

		}

	} ) );

	return loaded.filter( Boolean );

}

export class Plugins {

	constructor( bonsai ) {

		this.bonsai = bonsai;
		this.installed = [];
		this.cleanups = [];

	}

	install( plugins = [] ) {

		for ( const plugin of plugins ) {

			if ( ! plugin ) continue;
			if ( this.get( plugin.id ) || this.bonsai.modules.some( ( module ) => module.id === plugin.id ) ) {

				throw new Error( `bonsai: plugin "${ plugin.id }" is listed twice or uses a module id` );

			}

			const entry = { plugin, error: null };
			this.installed.push( entry );
			try {

				for ( const [ name, payload ] of Object.entries( plugin.events ?? {} ) ) this.bonsai.events.define( name, payload );
				for ( const CommandClass of plugin.commands ?? [] ) this.bonsai.commands.register( CommandClass, plugin.id );
				for ( const [ type, parse ] of plugin.drop?.types ?? [] ) this.bonsai.drop.types.set( type, parse );
				if ( plugin.drop?.handle ) this.bonsai.drop.handlers.push( ( payload ) => plugin.drop.handle( payload, this.bonsai ) );
				const cleanup = plugin.setup?.( this.bonsai );
				if ( typeof cleanup === 'function' ) this.cleanups.push( cleanup );

			} catch ( error ) {

				entry.error = error.message;
				console.error( `[bonsai] plugin ${ plugin.id }: ${ error.message }` );

			}

		}

	}

	get( id ) {

		return this.installed.find( ( entry ) => entry.plugin.id === id )?.plugin ?? null;

	}

	list() {

		return this.installed.map( ( { plugin, error } ) => ( {
			id: plugin.id,
			name: plugin.name ?? plugin.id,
			version: plugin.version ?? '',
			description: plugin.description ?? '',
			error,
		} ) );

	}

	all() {

		return this.installed.filter( ( entry ) => ! entry.error ).map( ( entry ) => entry.plugin );

	}

	// A plugin's working state for this session: an object it may change,
	// such as the active schedule. Not saved. The plugin emits its own event
	// when it changes it.
	runtime( id ) {

		this.runtimes ??= new Map();
		if ( ! this.runtimes.has( id ) ) this.runtimes.set( id, {} );
		return this.runtimes.get( id );

	}

	// What a plugin saved in the project, or its initial state.
	state( id ) {

		const saved = this.bonsai.state.get().doc.plugins[ id ];
		return saved ?? structuredClone( this.get( id )?.state?.initial ?? null );

	}

	// recipe( current ) → next. Saved in the project, and part of undo when
	// a command with `undoable` calls it.
	setState( id, recipe ) {

		const plugin = this.get( id );
		this.bonsai.state.updateDoc( ( doc ) => {

			const current = doc.plugins[ id ] ?? structuredClone( plugin?.state?.initial ?? null );
			const next = typeof recipe === 'function' ? recipe( current ) : recipe;
			doc.plugins[ id ] = next === undefined ? current : next;
			if ( plugin?.state?.version && doc.plugins[ id ] && typeof doc.plugins[ id ] === 'object' ) doc.plugins[ id ].version = plugin.state.version;

		} );

	}

	destroy() {

		for ( const cleanup of this.cleanups.reverse() ) {

			try {

				cleanup();

			} catch ( error ) {

				console.error( '[bonsai] plugin cleanup:', error );

			}

		}

		this.cleanups = [];

	}

}
