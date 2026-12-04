// This file was generated with the assistance of an AI coding tool.

import {
	Button,
	Caption,
	Control,
	FloatingDialog,
	InputText,
	ScrollViewer,
	StackPanel,
	Text,
} from '@aeco-dev/gui';

import { formatDropboxMissingScopeHelp } from './api.js';
import { dropboxConnector } from './connector.js';
import { FileManager } from './explorer.js';
import { dropboxState } from './state.js';
import { Panel } from '@aeco-dev/bonsaiweb/full';

const RIBBON_BUTTON_ID = 'RB_Dropbox';

function column( ...children ) {

	return new StackPanel( { isVertical: true } ).gap( '0.625rem' ).add( ...children );

}

function row( ...children ) {

	return new StackPanel( { isVertical: false } )
		.gap( '0.5rem' )
		.setStyle( 'alignItems', [ 'center' ] )
		.setStyle( 'flexWrap', [ 'wrap' ] )
		.add( ...children );

}

function note( text ) {

	return new Caption( text ).setStyle( 'whiteSpace', [ 'pre-wrap' ] );

}

function heading( label ) {

	return new Text( label ).setStyle( 'fontWeight', [ '600' ] );

}

function textButton( label, onClick ) {

	const button = new Button( label );
	button.onClick( ( event ) => {

		event?.preventDefault?.();
		onClick();

	} );
	return button;

}

function field( label, value ) {

	const input = new InputText( value ?? '' );
	input.setStyle( 'width', [ '100%' ] );
	const caption = new Text( label );
	caption.setStyle( 'fontSize', [ '0.7rem' ] );
	return {
		input,
		root: new StackPanel( { isVertical: true } ).gap( '0.15rem' ).add( caption, input ),
	};

}

class DropboxPanelUI extends Panel {

	static id = 'dropbox';

	static spec = {
		group: 'file-manager',
		position: 'left',
		id: 'file-manager-panel',
		label: 'File Manager',
		icon: 'folder',
		title: 'File Manager',
		autoShow: false,
	};

	constructor( options ) {

		super( options );
		this.clientIdInput = null;
		this.syncFolderInput = null;
		this.authCodeInput = null;
		this.workspacePanel = null;
		this._pendingShow = null;
		this.body = column();
		this.explorer = new FileManager( {
			bonsai: this.bonsai,
			onConnect: () => this.dialog.show(),
		} );
		this.root = this.explorer.root;
		// What only this panel shows: the dialog's step, its message, the sign-in link.
		this.view = 'connect';
		this.authError = '';
		this.authUrl = '';
		// The file list follows the transfers the operations record.
		this.watch( ( { context } ) => context.plugins.dropbox?.transfers, ( next = {}, previous = {} ) => {

			if ( ! Object.keys( next ).length ) return this.explorer.clearTransfers();
			for ( const path of Object.keys( previous ) ) if ( ! ( path in next ) ) this.explorer.setTransfer( path, null );
			for ( const [ path, transfer ] of Object.entries( next ) ) if ( transfer !== previous[ path ] ) this.explorer.setTransfer( path, transfer );

		} );
		// The dialog follows the connection, account and sync settings.
		this.watch( ( { context } ) => {

			const d = context.plugins.dropbox ?? {};
			return [ d.connected, d.accountLabel, d.syncFolderPath, d.lastSyncAt, d.pendingUploadCount, d.usesBundledAppKey, d.clientId, d.clientIdPreview, d.binding ];

		}, () => this.isVisible() && this.render() );

		const scroller = new ScrollViewer( { scrollable: true, fill: true } );
		scroller.add( this.body );

		this.dialog = new FloatingDialog( {
			title: 'Dropbox',
			icon: 'cloud',
			panelStyles: { width: 'min(34rem, calc(100% - 1rem))', maxHeight: '82vh' },
		} );
		this.dialog.addClass( 'DropboxDialog' );
		this.dialog.content( scroller );
		this.dialog.onShow = () => {

			this.syncRibbon();
			void this.prepare();

		};

		this.dialog.onHide = () => this.syncRibbon();

		void this.bootExplorer();

	}

	// The session's Dropbox state with what this panel adds.
	get state() {

		return { ...dropboxState( this.bonsai ), view: this.view, authError: this.authError, authUrl: this.authUrl };

	}

	attach( workspacePanel ) {

		this.workspacePanel = workspacePanel;
		if ( ! this._pendingShow ) return;
		workspacePanel.show( this._pendingShow );
		this._pendingShow = null;

	}

	revealFileManager( select ) {

		const options = { select: Boolean( select ), open: true };
		if ( this.workspacePanel ) this.workspacePanel.show( options );
		else this._pendingShow = options;

	}

	async showFileManager( { select = false, path } = {} ) {

		const state = this.state;
		this.revealFileManager( select );
		if ( ! state.connected ) {

			this.explorer.setConnected( false );
			return;

		}

		await this.explorer.open( path ?? this.explorer.path ?? '' );

	}

	hideFileManager() {

		this._pendingShow = null;
		this.explorer.setConnected( false );
		this.workspacePanel?.hide( { closeIfEmpty: true } );

	}

	async bootExplorer() {

		try {

			await this.bonsai.ops.run( 'dropbox.refreshStatus' );

		} catch ( error ) {

			console.error( error );
			return;

		}

		const state = this.state;
		if ( state.connected ) await this.showFileManager( { select: false } );

	}

	toggle() {

		this.dialog.toggle();
		return this;

	}

	isVisible() {

		return Boolean( this.dialog?.isActive );

	}

	syncRibbon() {

		document.getElementById( RIBBON_BUTTON_ID )?.classList.toggle( 'Active', this.isVisible() );

	}

	async prepare() {

		await this.bonsai.ops.run( 'dropbox.refreshStatus' );
		const state = this.state;
		if ( this.view === 'authorizing' ) {

			this.render();
			return;

		}

		this.view = state.connected ? 'browse' : 'connect';
		this.render();
		if ( state.connected && this.workspacePanel?.isVisible?.() ) await this.explorer.reload();

	}

	render() {

		this.body.clear();
		const state = this.state;
		if ( this.view === 'authorizing' ) this.renderAuthorizing( state );
		else if ( this.view === 'browse' && state.connected ) this.renderBrowse( state );
		else this.renderConnect( state );

	}

	renderConnect( state ) {

		const children = [
			note( 'Dropbox uses OAuth with PKCE. Authorize file access, then paste the code Dropbox shows. Tokens stay encrypted in this browser. No redirect URI is required.' ),
			note( state.connected ? `Connected as ${ state.accountLabel || 'Dropbox' }.` : 'Not connected.' ),
		];

		this.clientIdInput = null;
		if ( state.usesBundledAppKey ) {

			children.push( note(
				`Dropbox app key is configured for this build (${ state.clientIdPreview || 'bundled' }). Enable file permissions on that app at dropbox.com/developers.`,
			) );

		} else {

			const client = field( 'Dropbox app key', state.clientId );
			this.clientIdInput = client.input;
			children.push( client.root );

		}

		const folder = field( 'Sync folder', state.syncFolderPath || '/bonsai-web' );
		this.syncFolderInput = folder.input;
		children.push( folder.root );
		children.push( note( 'The folder is created in your Dropbox on first sync. App-folder apps should use / or a subfolder such as /bonsai-web.' ) );

		if ( state.authError ) children.push( note( state.authError ) );

		children.push( row(
			textButton( 'Save settings', () => void this.saveSettings() ),
			textButton( state.connected ? 'Re-authenticate' : 'Authenticate', () => void this.beginAuthentication() ),
		) );

		if ( state.connected ) {

			children.push( textButton( 'Open File Manager', () => {

				void this.showFileManager( { select: true } );

			} ) );

		}

		this.body.add( ...children );

	}

	renderAuthorizing( state ) {

		const code = field( 'Authorization code', '' );
		this.authCodeInput = code.input;
		code.input.dom.setAttribute( 'autocapitalize', 'off' );
		code.input.dom.setAttribute( 'autocorrect', 'off' );
		code.input.dom.setAttribute( 'spellcheck', 'false' );

		const children = [
			note( 'Open the Dropbox page, approve access, then paste the authorization code or the whole callback URL.' ),
			code.root,
		];
		if ( state.authError ) children.push( note( state.authError ) );
		if ( state.authUrl ) {

			const link = document.createElement( 'a' );
			link.href = state.authUrl;
			link.target = '_blank';
			link.rel = 'noopener noreferrer';
			link.textContent = state.authUrl;
			link.style.wordBreak = 'break-all';
			children.push( heading( 'Authorization URL' ) );
			children.push( new Control( link ) );

		} else {

			children.push( note( 'Preparing authorization link…' ) );

		}

		children.push( row(
			textButton( 'Complete authentication', () => void this.completeAuthentication() ),
			textButton( 'Cancel', () => {

				dropboxConnector.cancelAuth();
				this.authUrl = '';
				this.authError = '';
				this.view = 'connect';
				this.render();

			} ),
		) );
		this.body.add( ...children );

	}

	renderBrowse( state ) {

		const binding = state.binding;
		const children = [
			note( state.accountLabel
				? `Connected as ${ state.accountLabel }. Folder: ${ state.syncFolderPath }`
				: 'Connected to Dropbox.' ),
		];
		if ( binding?.path ) children.push( note( `Linked file: ${ binding.path }` ) );
		if ( state.pendingUploadCount > 0 ) {

			children.push( note( `${ state.pendingUploadCount } upload(s) queued until the next sync.` ) );

		}

		if ( state.authError ) children.push( note( state.authError ) );
		children.push( note( 'Folders and files are in the File Manager panel on the left. Double-click a model to open it.' ) );
		children.push( row(
			textButton( 'Open File Manager', () => {

				void this.showFileManager( { select: true } );

			} ),
			textButton( 'Account', () => {

				this.view = 'connect';
				this.render();

			} ),
			textButton( 'Sync now', () => void this.syncNow() ),
			textButton( 'Save project', () => void this.saveProject() ),
			textButton( 'Reload', () => void this.pullProject() ),
			textButton( 'Disconnect', () => void this.disconnect() ),
		) );

		this.body.add( ...children );

	}

	async saveSettings() {

		const state = this.state;
		this.authError = '';
		try {

			const clientId = state.usesBundledAppKey ? '' : ( this.clientIdInput?.getValue?.() ?? '' );
			await this.bonsai.ops.run( 'dropbox.saveSettings', { clientId } );
			const syncFolderPath = this.syncFolderInput?.getValue?.() ?? '';
			if ( syncFolderPath.trim() ) {

				await this.bonsai.ops.run( 'dropbox.saveSyncFolder', { syncFolderPath } );

			}

			await this.bonsai.ops.run( 'dropbox.refreshStatus' );
			this.render();

		} catch ( error ) {

			console.error( error );
			this.authError = error instanceof Error ? error.message : String( error );
			this.render();

		}

	}

	async beginAuthentication() {

		const state = this.state;
		this.authError = '';
		this.authUrl = '';
		try {

			await this.saveSettings();
			if ( state.authError ) return;
			const settings = await dropboxConnector.getSettings();
			if ( ! settings.clientId ) {

				throw new Error( 'Paste your Dropbox app key, save settings, then authenticate again.' );

			}

			this.view = 'authorizing';
			this.render();
			const begun = await this.bonsai.ops.run( 'dropbox.beginAuth' );
			this.authUrl = begun?.authUrl ?? state.authUrl;
			this.render();
			dropboxConnector.openAuthorizationPage( this.authUrl );

		} catch ( error ) {

			console.error( error );
			this.authError = error instanceof Error ? error.message : String( error );
			this.view = 'connect';
			this.render();

		}

	}

	async completeAuthentication() {

		const authCode = this.authCodeInput?.getValue?.() ?? '';
		if ( ! authCode.trim() ) {

			this.authError = 'Paste the authorization code from Dropbox.';
			this.render();
			return;

		}

		try {

			this.authError = '';
			await this.bonsai.ops.run( 'dropbox.completeAuth', { authCode } );
			this.view = 'browse';
			this.render();
			await this.showFileManager( { select: true, path: '' } );

		} catch ( error ) {

			console.error( error );
			this.authError = formatDropboxMissingScopeHelp( error );
			this.render();

		}

	}

	async disconnect() {

		await this.bonsai.ops.run( 'dropbox.disconnect' );
		await this.bonsai.ops.run( 'dropbox.refreshStatus' );
		this.view = 'connect';
		this.hideFileManager();
		this.render();

	}

	async syncNow() {

		try {

			await this.bonsai.ops.run( 'dropbox.sync' );
			await this.bonsai.ops.run( 'dropbox.refreshStatus' );
			this.authError = '';
			this.render();
			if ( this.workspacePanel?.isVisible?.() ) await this.explorer.reload();

		} catch ( error ) {

			console.error( error );
			this.authError = formatDropboxMissingScopeHelp( error );
			this.render();

		}

	}

	async saveProject() {

		try {

			const saved = await this.bonsai.ops.run( 'dropbox.saveProject' );
			this.authError = saved?.queued
				? `Queued for upload: ${ saved.path }`
				: `Saved to Dropbox: ${ saved?.path ?? '' }`;
			await this.bonsai.ops.run( 'dropbox.refreshStatus' );
			if ( this.workspacePanel?.isVisible?.() ) await this.explorer.reload();
			this.render();

		} catch ( error ) {

			console.error( error );
			this.authError = formatDropboxMissingScopeHelp( error );
			this.render();

		}

	}

	async pullProject() {

		try {

			const pulled = await this.bonsai.ops.run( 'dropbox.pullProject' );
			this.authError = pulled?.changed ? 'Reloaded the linked file from Dropbox.' : 'Dropbox file is already up to date.';
			this.render();

		} catch ( error ) {

			console.error( error );
			this.authError = formatDropboxMissingScopeHelp( error );
			this.render();

		}

	}

}

export default [ DropboxPanelUI ];
