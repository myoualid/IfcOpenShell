// This file was generated with the assistance of an AI coding tool.

// Bonsai: one session. It has six parts:
//
//   bonsai.state     what a project saves (core/state.js)
//   bonsai.context   what is current and never saved (core/context.js)
//   bonsai.ops       every change, and its undo (core/operations.js, src/modules)
//   bonsai.tool      the only code that touches the viewer, ifcopenshell, the
//                    worker and the storage (src/tools)
//   bonsai.plugins   the features from outside the core (core/plugins.js)
//   bonsai.signals    what happens and is not state (core/signals.js)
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
import { Signals } from './core/signals.js';
import { createLogger } from './core/log.js';
import { Plugins } from './core/plugins.js';
import { Context } from './core/context.js';
import { State } from './core/state.js';
import { operations } from './modules/index.js';
import { bindTools } from './core/tool.js';
import * as tools from './tools/index.js';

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
	 * @param {object} [options.storage] - where tool.Federation.write() saves (core/storage.js)
	 * @param {object} [options.viewerApi] - an object with the IfcViewer methods, used in place of it (the tests)
	 * @param {boolean} [options.debug] - log every signal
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

		this.state = new State();
		this.context = new Context();
		this.signals = new Signals();
		this.ops = new Ops( this );
		for ( const OperationClass of operations ) this.ops.register( OperationClass );
		this.tool = bindTools( this, tools );
		this._cleanups = [];
		this.plugins = new Plugins( this );
		this.plugins.install( options.plugins );

		if ( options.debug ) {

			const emit = this.signals.emit.bind( this.signals );
			this.signals.emit = ( name, payload ) => {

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
			this.signals.emit( 'viewerReady', api );
			log.log( `viewer ready in ${ ( performance.now() - t ).toFixed( 0 ) }ms` );

		} else {

			Viewer.none();

		}

		this._cleanups.push(
			// The viewer follows the state.
			this.state.subscribe( ( state ) => state, ( next, previous ) => Viewer.reconcile( previous, next ) ),
			// In volume mode, the measurement follows the selection.
			this.context.subscribe( ( context ) => context.selection, ( ids ) => Measure.syncVolume( ids ) ),
			// Assemblies in a live IFC select as a whole; Shift reaches their parts.
			this.signals.on( 'liveIfcReady', ( { modelId } ) => {

				Viewer.useIfcAssemblies( modelId ).catch( ( error ) => Viewer.failed( 'assemblies', error ) );

			} ),
		);

		await this.tool.Ifc.runtime();
		log.log( `ifcopenshell ready in ${ ( performance.now() - t ).toFixed( 0 ) }ms` );
		this.context.set( { ready: true } );
		this.signals.emit( 'ready' );
		Geometry.warm();
		return this;

	}

	destroy() {

		this.signals.emit( 'destroyed' );
		this.plugins.destroy();
		for ( const cleanup of this._cleanups.splice( 0 ) ) cleanup();
		this.tool.Geometry.destroy();
		this.tool.Models.clear();
		this.tool.Viewer.destroy();
		this.viewport?.remove();
		this.signals.clear();
		this.state.clear();
		this.context.clear();

	}

}

// new Bonsai( options ), started.
export async function createBonsai( options ) {

	const bonsai = new Bonsai( options );
	await bonsai.start();
	return bonsai;

}
