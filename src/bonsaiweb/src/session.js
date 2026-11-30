// This file was generated with the assistance of an AI coding tool.

// Bonsai: one session. It owns its state, its events, its commands, its
// services and its viewer. Two sessions share nothing; destroy() releases
// everything one holds.
//
//   const bonsai = new Bonsai( { container, geometry, plugins, storage } );
//   await bonsai.start();
//   await bonsai.run( 'project.load', { source: file } );
//
// A shell, if the page has one, is built between the two lines, so its
// layout exists before the viewer draws.

import { Commands } from './core/commands.js';
import { blankDoc } from './core/document.js';
import { Events } from './core/events.js';
import { Plugins } from './core/plugins.js';
import { Store } from './core/store.js';
import { registerModules } from './modules/index.js';
import { initIfcOpenShell } from './runtime.js';
import { Converter } from './services/converter.js';
import { Drop } from './services/drop.js';
import { IfcService } from './services/ifc.js';
import { Loader } from './services/loader.js';
import { Models } from './services/models.js';
import { Project } from './services/project.js';
import { Terminal } from './services/terminal.js';
import { ViewerService } from './services/viewer.js';
import { Measure } from './services/measure.js';
import { createLogger } from './util/log.js';

const log = createLogger( 'bonsai' );

function createViewport() {

	const viewport = document.createElement( 'div' );
	viewport.className = 'bonsai-viewport';
	viewport.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden;';
	return viewport;

}

export class Bonsai {

	/**
	 * @param {object} [options]
	 * @param {HTMLElement} [options.container] - where the viewport goes; document.body by default
	 * @param {object} [options.geometry] - conversion defaults { kernel, thread, delivery }
	 * @param {object[]} [options.plugins] - from definePlugin or loadPlugins
	 * @param {string[]} [options.modules] - built-in module ids to register; all by default
	 * @param {object} [options.storage] - where bonsai.project.write() saves (persistence/storage.js)
	 * @param {boolean} [options.debug] - log every event
	 */
	constructor( options = {} ) {

		this.options = options;
		this.container = options.container ?? document.body;
		this.viewport = createViewport();
		this.container.appendChild( this.viewport );

		this.events = new Events();
		this.state = new Store( {
			doc: blankDoc(),
			session: {
				ready: false,
				selection: [],
				active: null,
				tools: null,
				navPreset: null,
				geometry: null,
				savedRevision: 0,
				modelRevision: 0,
				savedModelRevision: 0,
			},
		} );
		this.commands = new Commands( this );

		this.models = new Models( this );
		this.viewer = new ViewerService( this );
		this.ifc = new IfcService( this );
		this.converter = new Converter( this );
		this.loader = new Loader( this );
		this.drop = new Drop( this );
		this.measure = new Measure();
		this.terminal = new Terminal( this );
		this.project = new Project( this );
		this.state.setSession( { geometry: this.converter.configure( options.geometry ) } );

		this.cleanups = [];
		this.modules = registerModules( this, options.modules );
		this.plugins = new Plugins( this );
		this.plugins.install( options.plugins );

		if ( options.debug ) {

			const emit = this.events.emit.bind( this.events );
			this.events.emit = ( name, payload ) => {

				log.log( name, payload );
				emit( name, payload );

			};

		}

	}

	// EVENTS AND COMMANDS

	on( name, fn ) {

		return this.events.on( name, fn );

	}

	once( name, fn ) {

		return this.events.once( name, fn );

	}

	off( name, fn ) {

		this.events.off( name, fn );

	}

	emit( name, payload ) {

		this.events.emit( name, payload );

	}

	run( id, args ) {

		return this.commands.run( id, args );

	}

	undo() {

		return this.commands.undo();

	}

	redo() {

		return this.commands.redo();

	}

	// LIFECYCLE

	// Creates the viewer and starts ifcopenshell. Resolves when both are up.
	async start() {

		const t = performance.now();
		const api = await this.viewer.create( this.viewport );
		this.emit( 'viewerReady', api );
		log.log( `viewer ready in ${ ( performance.now() - t ).toFixed( 0 ) }ms` );

		this.cleanups.push(
			this.state.subscribe( ( state ) => state.doc, ( next, previous ) => this.viewer.reconcile( previous, next ) ),
			this.on( 'modelLoaded', () => this.loader.modelLoaded() ),
			// Assemblies in a live IFC select as a whole; Shift reaches their parts.
			this.on( 'liveIfcReady', ( { sourceId, file } ) => {

				this.viewer.useIfcAssemblies( sourceId, file ).catch( ( error ) => log.warn( 'assemblies:', error ) );
				// A pick made during conversion fills in now the file is open.
				const active = this.state.get().session.active;
				if ( active ) this.emit( 'objectPicked', active );

			} ),
			this.drop.enable( this.viewport, ( payload ) => this._onDrop( payload ) ),
		);

		await initIfcOpenShell();
		log.log( `ifcopenshell ready in ${ ( performance.now() - t ).toFixed( 0 ) }ms` );
		this.state.setSession( { ready: true } );
		this.emit( 'ready' );
		this.converter.warmRuntimes();
		return this;

	}

	_onDrop( payload ) {

		const report = ( promise ) => Promise.resolve( promise ).then( ( result ) => {

			if ( result?.status === 'ERROR' ) this.emit( 'error', { source: 'drop', message: result.message } );

		} );
		if ( payload.entries ) return report( this.run( 'project.openBag', { entries: payload.entries, label: payload.label } ) );
		for ( const file of payload.files ?? [ payload.file ].filter( Boolean ) ) report( this.run( 'project.load', { source: file } ) );

	}

	destroy() {

		this.emit( 'destroyed' );
		this.plugins.destroy();
		for ( const cleanup of this.cleanups.splice( 0 ) ) cleanup();
		this.converter.destroy();
		this.models.clear();
		this.viewer.destroy();
		this.viewport.remove();
		this.events.clear();
		this.state.clear();

	}

}

// new Bonsai( options ), started.
export async function createBonsai( options ) {

	const bonsai = new Bonsai( options );
	await bonsai.start();
	return bonsai;

}
