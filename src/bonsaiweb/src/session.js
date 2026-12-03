// This file was generated with the assistance of an AI coding tool.

// Bonsai: one session. It has six parts:
//
//   bonsai.state     every value of the session, one copy (core/store.js)
//   bonsai.ops       every change (core/operations.js, src/ops)
//   bonsai.history   the undo steps of those changes (core/history.js)
//   bonsai.tool      the only code that touches the viewer, ifcopenshell, the
//                    worker and the storage (src/tools)
//   bonsai.plugins   the features from outside the core (core/plugins.js)
//   bonsai.events    what happens and is not state (core/events.js)
//
// Two sessions share nothing; destroy() releases everything one holds.
//
//   const bonsai = new Bonsai( { container, plugins, storage } );
//   await bonsai.start();
//   await bonsai.ops.run( 'model.load', { source: file } );
//
// A shell, if the page has one, is built between the two lines, so its
// layout exists before the viewer draws.
//
// `viewport: false` makes a session with no viewer and no DOM, for Node, a
// worker or an agent server: IFC files open as live files only, and
// operations that need the viewer cancel with a reason.


import { Ops } from './core/operations.js';
import { blankDoc } from './core/document.js';
import { Events } from './core/events.js';
import { History } from './core/history.js';
import { createLogger } from './core/log.js';
import { Plugins } from './core/plugins.js';
import { Store } from './core/store.js';
import { operations } from './modules/index.js';
import { initIfcOpenShell } from './runtime.js';
import { createTools } from './tools/create.js';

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
	 * @param {boolean} [options.viewport] - false for a session with no viewer and no DOM
	 * @param {object[]} [options.plugins] - from definePlugin or loadPlugins
	 * @param {object} [options.storage] - where tool.Files.write() saves (storage/storage.js)
	 * @param {object} [options.viewerApi] - an object with the IfcViewer methods, used in place of it (the tests)
	 * @param {boolean} [options.debug] - log every event
	 */
	constructor( options = {} ) {

		this.options = options;
		// null when options.viewport is false: no viewer, no DOM.
		this.viewport = null;
		this.container = null;
		if ( options.viewport !== false ) {

			this.container = options.container ?? document.body;
			this.viewport = createViewport();
			this.container.appendChild( this.viewport );

		}

		this.state = new Store( {
			doc: blankDoc(),
			session: {
				ready: false,
				selection: [],
				// the active object: { objectId?, guid, modelId, name?, type? }
				active: null,
				// what the viewer has on: { fly, section, grid, ortho, … }, or null before it is up
				viewerFlags: null,
				navPreset: null,
				// one record per loaded model (tools/models.js)
				models: [],
				// the number of steps on each undo stack
				history: { undo: 0, redo: 0 },
				// the measurement (tools/measure.js), or null
				measure: null,
				// plugin id → its working state (bonsai.plugins.session( id ))
				plugins: {},
				// what the last save or open wrote: the document revision and each model's
				saved: { revision: 0, models: {} },
			},
		} );
		this.events = new Events();
		this.ops = new Ops( this );
		this.history = new History( this );
		for ( const OperationClass of operations ) this.ops.register( OperationClass );
		this.tool = createTools( this );
		this.cleanups = [];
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

	// LIFECYCLE

	// Creates the viewer and starts ifcopenshell. Resolves when both are up.
	async start() {

		const t = performance.now();
		const { Viewer, Measure, Geometry } = this.tool;
		if ( this.viewport ) {

			const api = await Viewer.create( this.viewport );
			this.events.emit( 'viewerReady', api );
			log.log( `viewer ready in ${ ( performance.now() - t ).toFixed( 0 ) }ms` );

		} else {

			Viewer.none();

		}

		this.cleanups.push(
			// The viewer follows the document.
			this.state.subscribe( ( state ) => state.doc, ( next, previous ) => Viewer.reconcile( previous, next ) ),
			// In volume mode, the measurement follows the selection.
			this.state.subscribe( ( state ) => state.session.selection, ( ids ) => Measure.syncVolume( ids ) ),
			// Assemblies in a live IFC select as a whole; Shift reaches their parts.
			this.events.on( 'liveIfcReady', ( { modelId } ) => {

				Viewer.useIfcAssemblies( modelId ).catch( ( error ) => Viewer.failed( 'assemblies', error ) );

			} ),
		);

		await initIfcOpenShell();
		log.log( `ifcopenshell ready in ${ ( performance.now() - t ).toFixed( 0 ) }ms` );
		this.state.setSession( { ready: true } );
		this.events.emit( 'ready' );
		Geometry.warm();
		return this;

	}

	destroy() {

		this.events.emit( 'destroyed' );
		this.plugins.destroy();
		for ( const cleanup of this.cleanups.splice( 0 ) ) cleanup();
		this.tool.Geometry.destroy();
		this.tool.Models.clear();
		this.tool.Viewer.destroy();
		this.viewport?.remove();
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
