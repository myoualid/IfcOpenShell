// This file was generated with the assistance of an AI coding tool.
//
// Settings: the background colour, the snapshot size, and the mouse preset
// with its controls. The fog stays in the API (scene.setWorld); this
// panel does not show it.

import {
	Caption,
	Checkbox,
	CollapsiblePanel,
	FloatingDialog,
	InputColor,
	InputDropdown,
	Kbd,
	StackPanel,
	TabView,
	Text,
} from '@aeco-dev/gui';

import { hint, labeled, row } from '../../shell/form.js';
import { DialogPanel } from '../../shell/panel.js';

const DEFAULT_BACKGROUND = '#202329';

// Same keys and defaults as SNAPSHOT_SIZES in src/viewer/load.js.
const SNAPSHOT_SIZES = {
	viewport: 'Viewport',
	viewport2x: 'Viewport 2×',
	hd: '1920 × 1080',
	uhd: '3840 × 2160',
	uhd8k: '7680 × 4320',
};

const NAV_PRESETS = {
	blender: 'Blender',
	rhino: 'Rhino',
	revit: 'Revit',
	web: 'Web',
};

// Mouse buttons per preset, as ViewportCore::setNavPreset binds them.
// Select takes a whole assembly; Shift reaches its parts, Ctrl toggles, Alt removes.
const NAV_BINDINGS = {
	blender: { orbit: [ 'MMB' ], pan: [ 'Shift', 'MMB' ], select: 'LMB' },
	rhino: { orbit: [ 'RMB' ], pan: [ 'Shift', 'RMB' ], select: 'LMB' },
	revit: { orbit: [ 'Shift', 'MMB' ], pan: [ 'MMB' ], select: 'LMB' },
	web: { orbit: [ 'LMB' ], pan: [ 'MMB' ], select: 'RMB' },
};

function mouseShortcuts( preset ) {

	const { orbit, pan, select } = NAV_BINDINGS[ preset ] ?? NAV_BINDINGS.blender;
	return [
		[ 'Orbit', [ ...orbit, 'drag' ]],
		[ 'Pan', [ ...pan, 'drag' ]],
		[ 'Zoom', [ 'Wheel' ]],
		[ 'Select (whole assembly)', [ select ]],
		[ 'Select part (hovered level)', [ 'Shift', select ]],
		[ 'Next level under the pointer', [ 'Shift', 'tap' ]],
		[ 'Toggle in selection', [ 'Ctrl', select ]],
		[ 'Remove from selection', [ 'Alt', select ]],
		[ 'Box select', [ select, 'drag' ]],
		[ 'Box add / remove', [ 'Ctrl', select, 'drag' ], [ 'Alt', select, 'drag' ]],
	];

}

// One action and its key combos. Combos are alternatives, keys within a
// combo are held together. Lowercase tokens ("drag") are gestures, not keys.
function shortcut( [ label, ...combos ] ) {

	const keys = document.createElement( 'span' );
	keys.className = 'SettingsShortcut-keys';
	combos.forEach( ( combo, i ) => {

		if ( i > 0 ) keys.append( '/' );
		combo.forEach( ( token, j ) => {

			if ( j > 0 ) keys.append( token === 'drag' ? ' ' : '+' );
			keys.append( token === 'drag' ? token : new Kbd( token ).dom );

		} );

	} );

	const line = row( new Text( label ) );
	line.addClass( 'SettingsShortcut' );
	line.setStyle( 'flexWrap', [ 'nowrap' ] );
	line.dom.append( keys );
	return line;

}

function column( ...children ) {

	return new StackPanel( { isVertical: true } ).gap( '0.625rem' ).padding( '0.75rem 0.15rem 0.15rem' ).add( ...children );

}

function note( text ) {

	return new Caption( text ).setStyle( 'whiteSpace', [ 'pre-wrap' ] );

}

function dropdown( options, tip ) {

	const input = hint( new InputDropdown(), tip );
	input.setOptions( options );
	input.setStyle( 'width', [ '100%' ] );
	return input;

}

class SettingsPanelUI extends DialogPanel {

	static ribbonButton = 'RB_Settings';

	static id = 'settings';

	constructor( options ) {

		super( options );
		this._background = DEFAULT_BACKGROUND;

		this._color = hint( new InputColor(), 'Viewport clear colour.' );
		this._color.setValue( DEFAULT_BACKGROUND );
		this._color.setStyle( 'width', [ '100%' ] );
		this._color.dom.addEventListener( 'input', () => this._onBackground() );
		this._color.onChange( () => this._onBackground() );

		this._snapshotSize = dropdown( SNAPSHOT_SIZES, 'Image size the Snapshot button renders at.' );
		this._snapshotSize.setValue( 'viewport' );
		this._snapshotTransparent = new Checkbox( false );
		this._snapshotTransparent.dom.setAttribute( 'aria-label', 'Transparent background' );
		const setSnapshot = () => this.run( 'preferences.set', { snapshot: { size: this._snapshotSize.getValue(), transparent: this._snapshotTransparent.getValue() } } );
		this._snapshotSize.onChange( setSnapshot );
		this._snapshotTransparent.onChange( setSnapshot );

		this._navPreset = dropdown( NAV_PRESETS, 'Which mouse buttons orbit, pan and select.' );
		this._navPreset.setValue( 'blender' );
		this._navPreset.onChange( () => this.run( 'preferences.set', { navPreset: this._navPreset.getValue() } ) );
		this._mouseShortcuts = new StackPanel( { isVertical: true } ).gap( '0.2rem' );
		this._paintNavPreset( 'blender' );

		const tabs = new TabView();
		tabs.addTab( 'settings-view', 'View', column(
			labeled( 'Background', this._color ),
			labeled( 'Snapshot size', this._snapshotSize ),
			row( this._snapshotTransparent, new Text( 'Transparent background' ) ),
			note( 'The Snapshot button in the ribbon renders the current view with these options and downloads it.' ),
		) );
		tabs.addTab( 'settings-controls', 'Controls', column(
			labeled( 'Preset', this._navPreset ),
			new CollapsiblePanel( { title: 'Mouse', collapsed: false, className: 'SettingsSection' } ).add( this._mouseShortcuts ),
		) );
		tabs.select( 'settings-view' );

		this.dialog = new FloatingDialog( {
			title: 'Settings',
			icon: 'settings',
			panelStyles: { width: 'min(24rem, calc(100% - 1rem))', maxHeight: 'min(32rem, calc(100% - 2rem))' },
		} );
		this.dialog.content( tabs );
		this.useDialog( this.dialog );

		this.watch( ( state ) => state.doc.render.background, ( color ) => color && this._paintBackground( color ), { immediate: true } );
		this.watch( ( state ) => state.session.navPreset, ( preset ) => preset && this._paintNavPreset( preset ) );

	}

	_paintNavPreset( preset ) {

		if ( this._navPreset.getValue() !== preset ) this._navPreset.setValue( preset );
		this._mouseShortcuts.clear();
		this._mouseShortcuts.add( ...mouseShortcuts( preset ).map( shortcut ) );

	}

	_onBackground() {

		const color = this._color.getValue();
		if ( ! color || color === this._background ) return;
		this._background = color;
		if ( this.bonsai.tool.Viewer.api() ) this.run( 'scene.setWorld', { background: color } );

	}

	_paintBackground( color ) {

		if ( this._color.dom.matches( ':focus' ) || typeof color !== 'string' ) return;
		const hex = color.startsWith( '#' ) ? color.slice( 0, 7 ) : color;
		if ( ! /^#[0-9a-fA-F]{6}$/.test( hex ) ) return;
		this._background = hex;
		this._color.setValue( hex );

	}

}

export default [ SettingsPanelUI ];
