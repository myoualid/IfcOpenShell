// This file was generated with the assistance of an AI coding tool.

// Plugins: features that live outside the core, built-in or loaded by URL.
//
//   export default definePlugin( {
//       id: 'review',
//       name: '4D/5D Review',
//       description: 'Plays the schedules on the model.',
//       operations: [ ReviewPlay, ReviewPause ],            // ids review.*: the plugin id, in camelCase
//       signals: { reviewExported: [ '{ name: string }', 'a still was written' ] },
//       state: { version: 1, initial: { moments: [] } },   // saved in the project
//       requires: [ 'sequence', 'cost' ],                  // installed first; missing → not installed
//       tools: { Review },                                 // bonsai.tool.Review: what its operations, its panels and a page call
//       setup( bonsai ) { …; return () => { /* cleanup */ }; },
//       ui: () => import( './ui.js' ),                     // only a shell calls it
//       ribbon: { tab, group, buttons: [ { operation, args, icon } ] },
//       drop: { types: [ [ type, parse ] ], handle( payload, bonsai ) },   // the shell's drop target
//   } );
//
// The session receives the plugins in its options and installs them in
// order, each after the plugins it requires. A plugin gets the session in
// setup(); its operations get it too (execute( args, { tool, state } )), with
// the tools of the plugin in `tool`. There is no global, and no
// unregistering at runtime: the page chooses its plugins before it creates
// the session.
//
// A plugin keeps its working state in bonsai.plugins.context( id ) and what
// the project saves in bonsai.plugins.state( id ); its panels watch both.
// Plugins talk to each other through operations, state and tools:
// tool.Sequence is undefined when the plugin sequence is not loaded, so an operation
// can use another plugin when it is there.

import { addTool } from './tool.js';

const EMPTY = Object.freeze( {} );

// The domain of a plugin's operations: its id in camelCase. 'hello-world'
// gives helloWorld.greet.
function operationDomain( pluginId ) {

	return String( pluginId ).replace( /-([a-z0-9])/g, ( match, char ) => char.toUpperCase() );

}

export function definePlugin( plugin ) {

	if ( ! plugin || typeof plugin !== 'object' ) throw new Error( 'definePlugin: a plugin is an object' );
	if ( ! /^[a-z][a-z0-9-]*$/.test( plugin.id ?? '' ) ) throw new Error( `definePlugin: "${ plugin.id }" is not a lower-case id` );
	return Object.freeze( { operations: [], ...plugin } );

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
		this._installed = [];
		this._cleanups = [];

	}

	install( plugins = [] ) {

		for ( const plugin of dependencyOrder( plugins.filter( Boolean ) ) ) {

			const builtIn = this.bonsai.ops.describe().some( ( entry ) => ! entry.plugin && entry.id.startsWith( `${ operationDomain( plugin.id ) }.` ) );
			if ( this.get( plugin.id ) || builtIn ) {

				throw new Error( `bonsai: plugin "${ plugin.id }" is listed twice or uses the domain of built-in operations` );

			}

			const entry = { plugin, error: null };
			this._installed.push( entry );
			const missing = ( plugin.requires ?? [] ).filter( ( id ) => ! this.has( id ) );
			if ( missing.length ) {

				entry.error = `needs ${ missing.join( ', ' ) }`;
				console.error( `[bonsai] plugin ${ plugin.id }: ${ entry.error }` );
				continue;

			}

			try {

				for ( const [ name, ToolClass ] of Object.entries( plugin.tools ?? {} ) ) addTool( this.bonsai, name, ToolClass );

				for ( const [ name, payload ] of Object.entries( plugin.signals ?? {} ) ) this.bonsai.signals.define( name, payload );
				const domain = operationDomain( plugin.id );
				const stray = ( plugin.operations ?? [] ).find( ( OperationClass ) => OperationClass.id?.split( '.' )[ 0 ] !== domain );
				if ( stray ) throw new Error( `the operation "${ stray.id }" is not in the domain ${ domain }` );
				for ( const OperationClass of plugin.operations ?? [] ) this.bonsai.ops.register( OperationClass, plugin.id );
				const cleanup = plugin.setup?.( this.bonsai );
				if ( typeof cleanup === 'function' ) this._cleanups.push( cleanup );

			} catch ( error ) {

				entry.error = error.message;
				console.error( `[bonsai] plugin ${ plugin.id }: ${ error.message }` );

			}

		}

	}

	get( id ) {

		return this._installed.find( ( entry ) => entry.plugin.id === id )?.plugin ?? null;

	}

	// Whether a plugin is installed and works. What it gives the others is
	// its tools (bonsai.tool).
	has( id ) {

		const entry = this._installed.find( ( item ) => item.plugin.id === id );
		return Boolean( entry && ! entry.error );

	}

	list() {

		return this._installed.map( ( { plugin, error } ) => ( {
			id: plugin.id,
			name: plugin.name ?? plugin.id,
			version: plugin.version ?? '',
			description: plugin.description ?? '',
			error,
		} ) );

	}

	all() {

		return this._installed.filter( ( entry ) => ! entry.error ).map( ( entry ) => entry.plugin );

	}

	// A plugin's working state for this session, such as the active
	// schedule: bonsai.context, at plugins[ id ], not saved. Read it here, change
	// it with setContext(), and panels watch it like any other state.
	context( id ) {

		return this.bonsai.context.get().plugins[ id ] ?? EMPTY;

	}

	// Shallow-merges `patch` (or recipe( current ) → patch) into the plugin's
	// working state.
	setContext( id, patch ) {

		const current = this.context( id );
		const changes = typeof patch === 'function' ? patch( current ) : patch;
		if ( ! changes || Object.keys( changes ).every( ( key ) => current[ key ] === changes[ key ] ) ) return;
		const plugins = this.bonsai.context.get().plugins;
		this.bonsai.context.set( { plugins: { ...plugins, [ id ]: { ...current, ...changes } } } );

	}

	// What a plugin saved in the project, or its initial state.
	state( id ) {

		const saved = this.bonsai.state.get().plugins[ id ];
		return saved ?? structuredClone( this.get( id )?.state?.initial ?? null );

	}

	// recipe( current ) → next. Saved in the project, and part of undo when
	// an operation with `undoable` calls it.
	setState( id, recipe ) {

		const plugin = this.get( id );
		this.bonsai.state.update( ( draft ) => {

			const current = draft.plugins[ id ] ?? structuredClone( plugin?.state?.initial ?? null );
			const next = typeof recipe === 'function' ? recipe( current ) : recipe;
			draft.plugins[ id ] = next === undefined ? current : next;
			if ( plugin?.state?.version && draft.plugins[ id ] && typeof draft.plugins[ id ] === 'object' ) draft.plugins[ id ].version = plugin.state.version;

		} );

	}

	destroy() {

		for ( const cleanup of this._cleanups.reverse() ) {

			try {

				cleanup();

			} catch ( error ) {

				console.error( '[bonsai] plugin cleanup:', error );

			}

		}

		this._cleanups = [];

	}

}

// The plugins in the order given, each moved after the plugins it requires
// that are in the list too. Only the order changes: a plugin listed twice
// stays twice, and install() refuses it.
function dependencyOrder( plugins ) {

	const byId = new Map();
	for ( const plugin of plugins ) if ( ! byId.has( plugin.id ) ) byId.set( plugin.id, plugin );
	const ordered = [];
	const placed = new Set();
	const place = ( plugin, path = [] ) => {

		if ( placed.has( plugin ) || path.includes( plugin ) ) return;
		for ( const id of plugin.requires ?? [] ) if ( byId.has( id ) ) place( byId.get( id ), [ ...path, plugin ] );
		placed.add( plugin );
		ordered.push( plugin );

	};

	for ( const plugin of plugins ) place( plugin );
	return ordered;

}
