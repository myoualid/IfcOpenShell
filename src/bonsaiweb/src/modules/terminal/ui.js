// This file was generated with the assistance of an AI coding tool.

import {
	Button,
	Caption,
	Container,
	InputText,
	Operator,
	ScrollViewer,
	StackPanel,
	TabView,
	Text,
} from '@aeco-dev/gui';

import { applyCompletion, getCompletions as completionsIn } from '../../script/commands.js';
import { commandScope } from '../../script/core.js';
import CommandBarUI from './commandbar.js';
import { Panel } from '../../shell/panel.js';

const TOP_LEVEL = [
	'bonsai', '$sel', '$entity', '$model', '$last',
	'console', 'Math', 'JSON', 'Object', 'Array', 'Promise',
	'setTimeout', 'clearTimeout', 'fetch', 'performance',
];

// Completions see what a terminal line sees: command domains, session variables.
function getCompletions( text, cursor, bonsai ) {

	const vars = bonsai.terminal.get( bonsai.terminal.active() )?.vars ?? {};
	const scope = commandScope( bonsai, vars );
	const names = [ ...new Set( [ ...TOP_LEVEL, ...Object.keys( scope ) ] ) ];
	return completionsIn( text, cursor, scope, names );

}

const PROMPT = 'bonsai >';

// bonsai.ifc.get() and bonsai.ifc.entity() are null until a live file is
// open; the snippets below that use them need a model opened for editing.
const SNIPPETS = [
	{
		id: 'ifc',
		label: 'bonsai.ifc',
		items: [
			{ label: 'Active model', command: 'bonsai.ifc.get()' },
			{ label: 'Count walls', command: 'bonsai.ifc.get()?.byType(\'IfcWall\').length' },
			{ label: 'Storeys', command: 'bonsai.ifc.get()?.byType(\'IfcBuildingStorey\').map((s) => s.Name)' },
			{ label: 'Selected GlobalId', command: 'bonsai.ifc.globalId()' },
			{ label: 'Selected element', command: 'bonsai.ifc.summarize(bonsai.ifc.entity())' },
			{ label: 'Project document', command: 'bonsai.project.toJSON()' },
		],
	},
	{
		id: 'commands',
		label: 'Commands',
		items: [
			{ label: 'List commands', command: 'bonsai.commands.describe().map((c) => c.id)' },
			{ label: 'New model', command: 'await project.addBlankModel()' },
			{ label: 'Top view', command: 'viewer.setStandardView(\'TOP\')' },
			{ label: 'View all', command: 'viewer.viewAll()' },
			{ label: 'Isolate selection', command: 'await viewer.isolate()' },
			{ label: 'Section', command: 'viewer.toggleSection()' },
			{ label: 'Clear cuts', command: 'viewer.clearSection()' },
			{ label: 'Show all', command: 'await viewer.showAll()' },
			{ label: 'Undo', command: 'bonsai.undo()' },
		],
	},
];

function row( ...children ) {

	return new StackPanel( { isVertical: false } )
		.gap( '0.5rem' )
		.setStyle( 'alignItems', [ 'center' ] )
		.setStyle( 'flexWrap', [ 'wrap' ] )
		.add( ...children );

}

class TerminalPanelUI extends Panel {

	static id = 'terminal';

	static spec = {
		group: 'terminal',
		position: 'bottom',
		id: 'terminal-panel',
		label: 'Terminal',
		icon: 'terminal',
		title: 'Terminal',
		autoShow: false,
		panelStyles: { height: '100%', maxHeight: '100%', display: 'flex', flexDirection: 'column' },
	};

	constructor( options ) {

		super( options );
		this.visible = false;
		this.workspacePanel = null;

		this.activeTerminalGuid = null;
		this.historyIndex = - 1;
		this.tabs = null;
		this.promptInput = null;
		this.executing = false;
		this._outputs = new Map();

		this._completions = null;
		this._completionItems = [];
		this._completionIndex = - 1;
		this._onPointerDown = ( event ) => {

			if ( ! this._completions?.dom.contains( event.target ) ) this._closeCompletions();

		};

		this._onResize = () => {

			if ( this._completionItems.length > 0 ) this._positionCompletions();

		};

		this.listen( 'terminalChanged', ( { action, guid } ) => this._onTerminalChanged( action, guid ) );

		this._buildCompletionsPopup();
		this.build();

		if ( this.bonsai.terminal.list().length === 0 ) this.bonsai.run( 'terminal.new', { name: 'Terminal 1' } );
		const first = this.bonsai.terminal.list()[ 0 ];
		if ( first ) this.selectTerminal( first.guid );

	}

	attach( workspacePanel ) {

		this.workspacePanel = workspacePanel;
		this._syncVisible();

	}

	_syncVisible() {

		this.visible = Boolean( this.workspacePanel?.isVisible?.() );
		return this.visible;

	}

	_buildCompletionsPopup() {

		this._completions = new StackPanel( { isVertical: true } )
			.addClass( 'bonsai-completions' )
			.setStyle( 'display', [ 'none' ] )
			.setStyle( 'position', [ 'fixed' ] )
			.setStyle( 'zIndex', [ '999' ] );
		document.body.appendChild( this._completions.dom );
		document.addEventListener( 'mousedown', this._onPointerDown );
		window.addEventListener( 'resize', this._onResize );

	}

	_openCompletions( items, selectedIndex = 0 ) {

		const popup = this._completions;
		popup.clear();
		this._completionItems = items;
		this._completionIndex = selectedIndex;

		items.forEach( ( item, index ) => {

			const choice = new Button( item )
				.addClass( 'secondary' )
				.setTooltip( item );
			if ( index === selectedIndex ) choice.addClass( 'is-active' );
			choice.dom.addEventListener( 'mousedown', ( event ) => {

				event.preventDefault();
				this._applyCompletionAt( index );

			} );
			popup.add( choice );

		} );

		popup.setStyle( 'display', [ 'flex' ] );
		this._positionCompletions();

	}

	_positionCompletions() {

		if ( ! this.promptInput?.dom || ! this._completions ) return;
		const rect = this.promptInput.dom.getBoundingClientRect();
		const popup = this._completions.dom;
		const popH = Math.min( popup.scrollHeight, 200 );
		popup.style.left = `${ rect.left }px`;
		popup.style.top = `${ rect.top - popH - 6 }px`;
		popup.style.minWidth = `${ Math.max( 180, rect.width ) }px`;

	}

	_closeCompletions() {

		this._completions?.setStyle( 'display', [ 'none' ] );
		this._completionItems = [];
		this._completionIndex = - 1;

	}

	_highlightCompletion( index ) {

		if ( ! this._completions ) return;
		this._completionIndex = index;
		const buttons = this._completions.dom.querySelectorAll( '.Button' );
		buttons.forEach( ( button, i ) => {

			button.classList.toggle( 'is-active', i === index );

		} );
		buttons[ index ]?.scrollIntoView( { block: 'nearest' } );

	}

	_applyCompletionAt( index ) {

		const item = this._completionItems[ index ];
		if ( ! item || ! this.promptInput ) return;
		const dom = this.promptInput.dom;
		const text = dom.value;
		const cursor = dom.selectionStart ?? text.length;
		const { chain } = getCompletions( text, cursor, this.bonsai );
		const { text: newText, cursor: newCursor } = applyCompletion( text, cursor, chain, item );
		this.promptInput.setValue( newText );
		requestAnimationFrame( () => {

			dom.selectionStart = newCursor;
			dom.selectionEnd = newCursor;

		} );
		this._closeCompletions();

	}

	_triggerCompletions() {

		if ( ! this.promptInput ) return;
		const dom = this.promptInput.dom;
		const text = dom.value;
		const cursor = dom.selectionStart ?? text.length;
		const { completions, chain } = getCompletions( text, cursor, this.bonsai );
		if ( completions.length === 0 ) return;

		if ( completions.length === 1 ) {

			const { text: newText, cursor: newCursor } = applyCompletion( text, cursor, chain, completions[ 0 ] );
			this.promptInput.setValue( newText );
			requestAnimationFrame( () => {

				dom.selectionStart = newCursor;
				dom.selectionEnd = newCursor;

			} );
			return;

		}

		this._openCompletions( completions, 0 );

	}

	build() {

		this.tabs = new TabView();

		this.promptInput = new InputText();
		this.promptInput.dom.spellcheck = false;
		this.promptInput.dom.placeholder = 'JavaScript expression…';
		this.promptInput.setStyle( 'flex', [ '1' ] );
		this.promptInput.dom.setAttribute( 'aria-label', 'Terminal input' );
		this.promptInput.dom.addEventListener( 'keydown', ( event ) => this._onPromptKeyDown( event ) );

		const promptRow = row(
			new Text( PROMPT ).setStyle( 'color', [ 'var(--dui-color-accent)' ] ),
			this.promptInput,
		).setStyle( 'flexWrap', [ 'nowrap' ] );

		const snippets = new TabView().addClass( 'bonsai-terminal-snippets' );
		for ( const group of SNIPPETS ) {

			const list = new StackPanel( { isVertical: true } )
				.addClass( 'bonsai-terminal-snippet-list' )
				.gap( '0.25rem' );
			for ( const item of group.items ) {

				list.add( new Button( item.label )
					.addClass( 'secondary' )
					.setTooltip( item.command )
					.onClick( ( event ) => {

						event.preventDefault();
						this.promptInput.setValue( item.command );
						this._focusInput();

					} ) );

			}

			const scroll = new ScrollViewer( { scrollable: true, fill: true } ).add( list );
			snippets.addTab( `terminal-snippets-${ group.id }`, group.label, scroll );

		}

		snippets.select( `terminal-snippets-${ SNIPPETS[ 0 ].id }` );

		// The tab strip moves into the header; TabView keeps its own
		// reference to it, so tab selection still works.
		const header = row(
			new Container().addClass( 'bonsai-terminal-tabs' ).add( this.tabs.tabsDiv ),
			new Operator( 'add' )
				.setTooltip( 'New terminal' )
				.onClick( ( event ) => {

					event.preventDefault();
					this.bonsai.run( 'terminal.new' );

				} ),
			new Operator( 'clear_all' )
				.setTooltip( 'Clear terminal' )
				.onClick( ( event ) => {

					event.preventDefault();
					this.bonsai.run( 'terminal.clear' );

				} ),
			new Operator( 'close' )
				.setTooltip( 'Close terminal' )
				.onClick( ( event ) => {

					event.preventDefault();
					this.bonsai.run( 'terminal.close' );

				} ),
		).addClass( 'bonsai-terminal-header' ).setStyle( 'flexWrap', [ 'nowrap' ] );

		const output = new StackPanel( { isVertical: true } )
			.addClass( 'bonsai-terminal-console' )
			.gap( '0.5rem' )
			.add( this.tabs, promptRow );

		const body = new StackPanel( { isVertical: false } )
			.addClass( 'bonsai-terminal-body' )
			.gap( '0.75rem' )
			.add( output, snippets );

		this.root = new StackPanel( { isVertical: true } )
			.addClass( 'bonsai-terminal' )
			.gap( '0.5rem' )
			.setStyle( 'height', [ '100%' ] )
			.setStyle( 'minHeight', [ '0' ] )
			.add( header, body );

	}

	_onPromptKeyDown( event ) {

		const completionsOpen = this._completionItems.length > 0;

		if ( event.key === 'Tab' ) {

			event.preventDefault();
			if ( completionsOpen ) {

				const next = ( this._completionIndex + ( event.shiftKey ? - 1 : 1 ) + this._completionItems.length ) % this._completionItems.length;
				this._highlightCompletion( next );

			} else {

				this._triggerCompletions();

			}

			return;

		}

		if ( event.key === 'Enter' ) {

			event.preventDefault();
			if ( completionsOpen && this._completionIndex >= 0 ) this._applyCompletionAt( this._completionIndex );
			else void this._submitCommand();
			return;

		}

		if ( event.key === 'Escape' ) {

			if ( completionsOpen ) {

				event.preventDefault();
				this._closeCompletions();

			}

			return;

		}

		if ( event.key === 'ArrowUp' ) {

			event.preventDefault();
			if ( completionsOpen ) {

				const prev = ( this._completionIndex - 1 + this._completionItems.length ) % this._completionItems.length;
				this._highlightCompletion( prev );

			} else {

				this._historyStep( - 1 );

			}

			return;

		}

		if ( event.key === 'ArrowDown' ) {

			event.preventDefault();
			if ( completionsOpen ) {

				const next = ( this._completionIndex + 1 ) % this._completionItems.length;
				this._highlightCompletion( next );

			} else {

				this._historyStep( 1 );

			}

			return;

		}

		if ( completionsOpen ) this._closeCompletions();

	}

	toggle() {

		if ( this.isVisible() ) this.hide();
		else this.show();
		return this;

	}

	isVisible() {

		return this.workspacePanel ? this._syncVisible() : this.visible;

	}

	show() {

		const panel = this.workspacePanel;
		if ( panel && ! panel.isVisible() ) {

			const layout = panel.layout;
			const needsOpen = typeof layout?.isWorkspaceOpen === 'function'
				&& ! layout.isWorkspaceOpen( panel.position );
			panel.show( { open: needsOpen, select: needsOpen } );

		}

		this.visible = this.workspacePanel ? this.isVisible() : true;
		if ( this.visible ) this._focusInput();
		return this;

	}

	hide() {

		const panel = this.workspacePanel;
		if ( panel?.isVisible() ) panel.hide( { closeIfEmpty: true } );
		this.visible = false;
		this._closeCompletions();
		return this;

	}

	refreshTerminalList() {

		if ( ! this.tabs ) return;
		const sessions = this.bonsai.terminal.list();
		const live = new Set( sessions.map( ( session ) => session.guid ) );

		for ( const guid of [ ...this._outputs.keys() ] ) {

			if ( live.has( guid ) ) continue;
			this.tabs.removeTab( guid );
			this._outputs.delete( guid );

		}

		for ( const session of sessions ) {

			if ( this._outputs.has( session.guid ) ) continue;
			const lines = new StackPanel( { isVertical: true } ).gap( '0.25rem' );
			const scroll = new ScrollViewer( { scrollable: true, fill: true } );
			scroll.add( lines );
			this.tabs.addTab( session.guid, session.name, scroll );
			this._outputs.set( session.guid, { lines, scroll } );
			const tab = this.tabs.tabs.find( ( item ) => item.dom.id === session.guid );
			tab?.onClick( () => this.selectTerminal( session.guid, { focusInput: true } ) );

		}

		if ( this.activeTerminalGuid && live.has( this.activeTerminalGuid ) ) {

			this.tabs.select( this.activeTerminalGuid );

		}

	}

	// Operators change the sessions and dispatch terminalChanged; the panel follows.
	_onTerminalChanged( action, guid ) {

		if ( action === 'created' ) {

			this.refreshTerminalList();
			this.selectTerminal( guid, { focusInput: this.isVisible() } );

		} else if ( action === 'cleared' ) {

			if ( guid === this.activeTerminalGuid ) this.renderActiveTerminal();

		} else if ( action === 'closed' ) {

			const wasActive = guid === this.activeTerminalGuid;
			if ( wasActive ) this.activeTerminalGuid = null;
			this.refreshTerminalList();
			if ( ! wasActive ) return;
			const next = this.bonsai.terminal.list()[ 0 ];
			if ( next ) this.selectTerminal( next.guid );
			else this.bonsai.run( 'terminal.new' );

		} else if ( action === 'output' ) {

			if ( guid === this.activeTerminalGuid ) this.renderActiveTerminal();
			this.refreshTerminalList();

		}

	}

	selectTerminal( guid, { focusInput = false } = {} ) {

		const session = this.bonsai.terminal.get( guid );
		if ( ! session ) return;
		this.activeTerminalGuid = guid;
		this.bonsai.run( 'terminal.activate', { terminalGuid: guid } );
		this.historyIndex = - 1;
		this.refreshTerminalList();
		this.renderActiveTerminal();
		if ( focusInput ) this._focusInput();

	}

	renderActiveTerminal() {

		const slot = this._outputs.get( this.activeTerminalGuid );
		if ( ! slot ) return;
		slot.lines.clear();

		const session = this.bonsai.terminal.get( this.activeTerminalGuid );
		if ( ! session ) {

			slot.lines.add( new Caption( 'No terminal selected.' ) );
			return;

		}

		for ( const entry of session.history ) {

			slot.lines.add( row(
				new Text( PROMPT ).setStyle( 'color', [ 'var(--dui-color-accent)' ] ),
				new Text( entry.command ),
			).setStyle( 'flexWrap', [ 'nowrap' ] ) );

			if ( entry.output ) {

				slot.lines.add(
					new Text( entry.output )
						.setStyle( 'color', [ entry.success ? 'var(--dui-color-info)' : 'var(--dui-color-danger)' ] )
						.setStyle( 'whiteSpace', [ 'pre-wrap' ] )
						.setStyle( 'overflowWrap', [ 'anywhere' ] ),
				);

			}

		}

		const scroller = slot.scroll.dom;
		scroller.scrollTop = scroller.scrollHeight;

	}

	async _submitCommand() {

		if ( this.executing || ! this.promptInput ) return;
		const command = this.promptInput.getValue();
		if ( ! String( command ).trim() ) return;
		this.executing = true;
		this.promptInput.setValue( '' );
		this.historyIndex = - 1;
		try {

			await this.bonsai.run( 'terminal.execute', { command, terminalGuid: this.activeTerminalGuid } );

		} finally {

			this.executing = false;
			this._focusInput();

		}

	}

	_historyStep( delta ) {

		const session = this.bonsai.terminal.get( this.activeTerminalGuid );
		if ( ! session || ! this.promptInput ) return;
		const commands = session.commandHistory;
		if ( commands.length === 0 ) return;

		if ( this.historyIndex < 0 ) this.historyIndex = commands.length;
		this.historyIndex = Math.max( 0, Math.min( commands.length, this.historyIndex + delta ) );
		if ( this.historyIndex >= commands.length ) {

			this.promptInput.setValue( '' );
			this.historyIndex = commands.length;
			return;

		}

		this.promptInput.setValue( commands[ this.historyIndex ] );

	}

	_focusInput() {

		this.promptInput?.dom.focus();

	}

	destroy() {

		document.removeEventListener( 'mousedown', this._onPointerDown );
		window.removeEventListener( 'resize', this._onResize );
		this._completions?.dom.remove();
		this._completions = null;
		this.workspacePanel?.hide();
		this.workspacePanel = null;

	}

}

export default [ TerminalPanelUI, CommandBarUI ];
