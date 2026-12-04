// This file was generated with the assistance of an AI coding tool.

// The base of a panel. The shell constructs it with { bonsai, shell }.
//
//   class PropertiesPanel extends Panel {
//
//       static id = 'properties';
//       static spec = { position: 'right', label: 'Properties', icon: 'list' };
//
//       constructor( options ) {
//
//           super( options );
//           this.root = …;
//           this.watch( ( { context } ) => [ context.active, context.models ], () => this.refresh(), { immediate: true } );
//
//       }
//
//   }
//
// A panel follows the state: watch() the part it shows, and redraw when it
// changes. A selector may return an array; it compares item by item. A
// panel does not listen to signals: what it shows is state (a plugin's own
// is bonsai.plugins.context( id )). watch() is undone by destroy().
//
// Every panel can be shown from anywhere: shell.panels.toggle( id ) calls
// isVisible() and toggle(), shell.panels.request( id, data ) calls
// onRequest( data ). A docked panel has them from this class; a panel that
// shows itself in another way (a dialog, a footer) gives its own.

import { watch } from '../core/state.js';
import { setPanelMounted } from './docking.js';
import { runFromUi } from './report.js';

export class Panel {

	static id = '';

	constructor( { bonsai, shell } ) {

		this.bonsai = bonsai;
		this.shell = shell;
		this.cleanups = [];
		shell?.panels.register( this.constructor.id, this );

	}

	// selector( { state, context, revision } ) picks a part. Runs
	// fn( part, previous ) when it changes; with { immediate: true } also once now.
	watch( selector, fn, options ) {

		this.cleanups.push( watch( this.bonsai, selector, fn, options ) );

	}

	// Runs an operation for this panel: resolves with its result, or with
	// undefined once the shell has reported the failure. Await
	// this.bonsai.ops.run() instead to handle a failure here.
	run( id, args ) {

		return runFromUi( this.bonsai, id, args );

	}

	// The shell gives the layout panel that holds this.root.
	attach( workspacePanel ) {

		this.workspacePanel = workspacePanel;

	}

	isVisible() {

		return Boolean( this.workspacePanel?.isVisible() );

	}

	toggle() {

		setPanelMounted( this.workspacePanel, ! this.isVisible(), this.constructor.spec );

	}

	// What shell.panels.request( id, data ) gave: { show } shows or hides.
	onRequest( data ) {

		if ( ( data.show ?? true ) !== this.isVisible() ) this.toggle();

	}

	destroy() {

		for ( const cleanup of this.cleanups.splice( 0 ) ) cleanup();
		this.shell?.panels.unregister( this.constructor.id, this );

	}

}

// A panel in a floating dialog (Settings, Georeferencing). The ribbon button
// whose id is `static ribbonButton` shows whether the dialog is open.
// Give the dialog with useDialog( dialog ); refresh() runs when it opens.
export class DialogPanel extends Panel {

	static ribbonButton = '';

	useDialog( dialog ) {

		this.dialog = dialog;
		dialog.onShow = () => {

			this.syncRibbon();
			this.refresh();

		};

		dialog.onHide = () => this.syncRibbon();

	}

	toggle() {

		this.dialog.toggle();
		return this;

	}

	isVisible() {

		return Boolean( this.dialog?.isActive );

	}

	syncRibbon() {

		document.getElementById( this.constructor.ribbonButton )?.classList.toggle( 'Active', this.isVisible() );

	}

	refresh() {}

}
