// This file was generated with the assistance of an AI coding tool.

// The shell: the GUI around a session. Layout, ribbon, panels, progress,
// keyboard shortcuts, and the unsaved-changes prompt. It moves
// bonsai.viewport into the layout's #Viewport region.
//
//   const bonsai = new Bonsai( { container: document.body, storage: fileSystemStorage() } );
//   const shell = new Shell( bonsai, { ui, ribbon } );
//   await bonsai.start();
//
// Panels are built with { bonsai, shell }. shell.panels opens them by id,
// shell.actions runs the ribbon's actions.

import { Layout, World } from '@aeco-dev/layout';
import guiCss from '@aeco-dev/gui/gui.css?url';
import layoutCss from '@aeco-dev/layout/layout.css?url';
import { modulePanels } from '../modules/ui.js';
import { createLogger } from '../util/log.js';
import { bindKeyboard, createActions } from './actions.js';
import { createPanelDialog, createWindows, mountPanel, PanelRegistry } from './panels.js';
import { bindModelProgress, createProgress } from './progress.js';
import { bindRibbon, withPluginRibbons } from './ribbon.js';

const log = createLogger( 'shell' );

// The gui and layout stylesheets, first in <head> so the page overrides them.
function addStylesheets() {

	for ( const href of [ layoutCss, guiCss ] ) {

		if ( document.querySelector( `link[rel="stylesheet"][href="${ href }"]` ) ) continue;
		const link = document.createElement( 'link' );
		link.rel = 'stylesheet';
		link.href = href;
		document.head.prepend( link );

	}

}

export class Shell {

	/**
	 * @param {object} bonsai - the session, not started yet
	 * @param {object} options
	 * @param {object} options.ui - { WorldComponent, layout }
	 * @param {object} options.ribbon - { workModes, defaultWorkMode, buttons }
	 * @param {boolean} [options.keyboard] - Ctrl+Z / Y / S / O; on by default
	 * @param {boolean} [options.confirmUnload] - ask before leaving with unsaved changes; on by default
	 * @param {string} [options.title] - the page title; a • marks unsaved changes
	 */
	constructor( bonsai, options ) {

		const t0 = performance.now();
		this.bonsai = bonsai;
		// Page code reaches the shell of a session here; the session itself never does.
		bonsai.shell = this;
		this.options = options;
		this.cleanups = [];
		this.panels = new PanelRegistry();
		this.actions = createActions( this );
		this.workMode = null;

		const plugins = bonsai.plugins.all();
		const { ui, ribbon } = withPluginRibbons( options.ui, options.ribbon, plugins, bonsai );

		addStylesheets();
		this.world = new World( ui.WorldComponent );
		this.world.root.addClass( 'World' );
		this.world.mount( bonsai.container );
		this.layout = new Layout( ui.layout ).init( this.world );
		this.viewportRegion = this.world.dom.querySelector( '#Viewport' );
		this.viewportRegion.appendChild( bonsai.viewport );

		this.progress = createProgress( this.world.dom.querySelector( '#Footer' ) );
		this.cleanups.push( bindModelProgress( bonsai, this.progress ) );
		this.setWorkMode = bindRibbon( this, ribbon, this.layout );

		this.windows = createWindows( this.viewportRegion, this );
		const ids = new Set( bonsai.modules.map( ( module ) => module.id ) );
		for ( const UI of modulePanels ) if ( ids.has( UI.module ?? UI.id ) ) mountPanel( this, this.layout, UI, this.windows );
		this.panelDialog = createPanelDialog( this.panels );
		this.ready = this._mountPlugins( plugins );

		if ( options.keyboard !== false ) this.cleanups.push( bindKeyboard( this ) );
		if ( options.confirmUnload !== false ) this._confirmUnload();
		this._trackTitle( options.title ?? document.title );

		this.progress.show( 'Loading viewer…', null );
		this.cleanups.push(
			bonsai.on( 'viewerReady', () => this.progress.show( 'Loading IfcOpenShell…', null ) ),
			bonsai.on( 'ready', () => this.progress.settle( 'Ready', 400 ) ),
			bonsai.on( 'destroyed', () => this.destroy() ),
		);
		log.log( `ready in ${ ( performance.now() - t0 ).toFixed( 0 ) }ms` );

	}

	// Each plugin's panels, from its lazily loaded ui module: a default
	// export of panel classes (or { panels }), and optionally `windows`.
	async _mountPlugins( plugins ) {

		for ( const plugin of plugins ) {

			if ( ! plugin.ui ) continue;
			try {

				const module = await plugin.ui();
				const ui = module.default ?? module;
				const panels = Array.isArray( ui ) ? ui : ui.panels ?? [];
				this.windows.add( module.windows ?? ui.windows );
				for ( const UI of panels ) mountPanel( this, this.layout, UI, this.windows, plugin.id );
				ui.setup?.( this );

			} catch ( error ) {

				console.error( `[bonsai] plugin ${ plugin.id } ui:`, error );

			}

		}

	}

	_confirmUnload() {

		const onBeforeUnload = ( event ) => {

			if ( ! this.bonsai.project.dirty ) return;
			event.preventDefault();
			event.returnValue = '';

		};

		window.addEventListener( 'beforeunload', onBeforeUnload );
		this.cleanups.push( () => window.removeEventListener( 'beforeunload', onBeforeUnload ) );

	}

	_trackTitle( base ) {

		const update = () => {

			const { doc } = this.bonsai.state.get();
			const name = this.bonsai.models.list().length ? doc.project.name : '';
			document.title = `${ this.bonsai.project.dirty ? '• ' : '' }${ name ? `${ name } — ` : '' }${ base }`;

		};

		this.cleanups.push( this.bonsai.state.subscribe( ( s ) => `${ s.revision }:${ s.session.savedRevision }:${ s.session.modelRevision }:${ s.session.savedModelRevision }`, update ) );

	}

	destroy() {

		for ( const cleanup of this.cleanups.splice( 0 ) ) cleanup();
		for ( const entry of this.panels.entries.splice( 0 ) ) {

			entry.panel?.destroy?.();
			entry.instance.destroy?.();

		}

		this.world?.dom?.remove?.();

	}

}
