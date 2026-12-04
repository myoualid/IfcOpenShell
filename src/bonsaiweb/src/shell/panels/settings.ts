// This file was generated with the assistance of an AI coding tool.
//
// Settings: the background colour, the snapshot size, and the mouse preset
// with its controls. It follows saved.render.background and the current
// preferences, and changes them with operations.

import { preferencesSet } from '../../operations/preferences.js';
import { sceneSetBackground } from '../../operations/scene.js';
import type { NavPreset } from '../../view/preferences.js';
import { definePanel } from '../plugins.js';
import { hint, labeled, row } from './form.js';
import { Caption, Checkbox, CollapsiblePanel, InputColor, InputDropdown, Kbd, StackPanel, TabView, Text } from '../gui.js';
import type { Control } from '../gui.js';

const DEFAULT_BACKGROUND = '#202329';

// The keys of SNAPSHOT_SIZES (engine/types.ts), as the dropdown names them.
const SNAPSHOT_SIZES: Record<string, string> = {
	viewport: 'Viewport',
	viewport2x: 'Viewport 2×',
	hd: '1920 × 1080',
	uhd: '3840 × 2160',
	uhd8k: '7680 × 4320',
};

const NAV_PRESETS: Record<string, string> = { blender: 'Blender', rhino: 'Rhino', revit: 'Revit', web: 'Web' };

// Mouse buttons per preset, as the viewer binds them. Select takes a whole
// assembly; Shift reaches its parts, Ctrl toggles, Alt removes.
const NAV_BINDINGS: Record<string, { orbit: string[], pan: string[], select: string }> = {
	blender: { orbit: [ 'MMB' ], pan: [ 'Shift', 'MMB' ], select: 'LMB' },
	rhino: { orbit: [ 'RMB' ], pan: [ 'Shift', 'RMB' ], select: 'LMB' },
	revit: { orbit: [ 'Shift', 'MMB' ], pan: [ 'MMB' ], select: 'LMB' },
	web: { orbit: [ 'LMB' ], pan: [ 'MMB' ], select: 'RMB' },
};

type Shortcut = [ string, ...string[][] ];

export function mouseShortcuts( preset: string ): Shortcut[] {

	const { orbit, pan, select } = NAV_BINDINGS[ preset ] ?? NAV_BINDINGS.blender!;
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

// One action and its key combos: combos are alternatives, the keys of a
// combo are held together. "drag" is a gesture, not a key.
function shortcut( [ label, ...combos ]: Shortcut ): Control {

	const keys = document.createElement( 'span' );
	keys.className = 'SettingsShortcut-keys';
	combos.forEach( ( combo, i ) => {

		if ( i > 0 ) keys.append( '/' );
		combo.forEach( ( token, j ) => {

			if ( j > 0 ) keys.append( token === 'drag' ? ' ' : '+' );
			keys.append( token === 'drag' ? token : new Kbd( token ).dom );

		} );

	} );
	const line = row( new Text( label ) ).addClass( 'SettingsShortcut' ).setStyle( 'flexWrap', [ 'nowrap' ] );
	line.dom.append( keys );
	return line;

}

const column = ( ...children: Control[] ): Control => new StackPanel( { isVertical: true } ).gap( '0.625rem' ).padding( '0.75rem 0.15rem 0.15rem' ).add( ...children );

function dropdown( options: Record<string, string>, tip: string, value: string ): InputDropdown {

	const input = hint( new InputDropdown(), tip );
	input.setOptions( options );
	input.setStyle( 'width', [ '100%' ] );
	input.setValue( value );
	return input;

}

export default definePanel( {
	id: 'settings',
	dialog: { title: 'Settings', icon: 'settings', width: 'min(24rem, calc(100% - 1rem))', maxHeight: 'min(32rem, calc(100% - 2rem))', ribbonButton: 'RB_Settings' },
	mount( { project, run, watch } ) {

		const state = { background: DEFAULT_BACKGROUND };
		const color = hint( new InputColor(), 'Viewport clear colour.' );
		color.setValue( DEFAULT_BACKGROUND );
		color.setStyle( 'width', [ '100%' ] );
		const onBackground = (): void => {

			const value = color.getValue();
			if ( ! value || value === state.background ) return;
			state.background = value;
			if ( project.engine?.viewer ) void run( sceneSetBackground, { background: value } );

		};

		color.dom.addEventListener( 'input', onBackground );
		color.onChange( onBackground );

		const size = dropdown( SNAPSHOT_SIZES, 'Image size the Snapshot button renders at.', project.current.snapshot.size );
		const transparent = new Checkbox( project.current.snapshot.transparent );
		transparent.dom.setAttribute( 'aria-label', 'Transparent background' );
		const setSnapshot = (): void => void run( preferencesSet, { snapshot: { size: size.getValue(), transparent: transparent.getValue() } } );
		size.onChange( setSnapshot );
		transparent.onChange( setSnapshot );

		const preset = dropdown( NAV_PRESETS, 'Which mouse buttons orbit, pan and select.', 'blender' );
		preset.onChange( () => void run( preferencesSet, { navPreset: preset.getValue() as NavPreset } ) );
		const mouse = new StackPanel( { isVertical: true } ).gap( '0.2rem' );

		const tabs = new TabView();
		tabs.addTab( 'settings-view', 'View', [ column(
			labeled( 'Background', color ),
			labeled( 'Snapshot size', size ),
			row( transparent, new Text( 'Transparent background' ) ),
			new Caption( 'The Snapshot button in the ribbon renders the current view with these options and downloads it.' ).setStyle( 'whiteSpace', [ 'pre-wrap' ] ),
		) ] );
		tabs.addTab( 'settings-controls', 'Controls', [ column(
			labeled( 'Preset', preset ),
			new CollapsiblePanel( { title: 'Mouse', collapsed: false, className: 'SettingsSection' } ).add( mouse ),
		) ] );
		tabs.select( 'settings-view' );

		watch( ( p ) => p.saved.render.background, ( value ) => {

			const hex = typeof value === 'string' ? value.slice( 0, 7 ) : '';
			if ( color.dom.matches( ':focus' ) || ! /^#[0-9a-fA-F]{6}$/.test( hex ) ) return;
			state.background = hex;
			color.setValue( hex );

		}, { immediate: true } );
		watch( ( p ) => p.current.navPreset ?? 'blender', ( value ) => {

			if ( preset.getValue() !== value ) preset.setValue( value );
			mouse.clear();
			mouse.add( ...mouseShortcuts( value ).map( shortcut ) );

		}, { immediate: true } );
		watch( ( p ) => p.current.snapshot, ( snapshot ) => {

			size.setValue( snapshot.size );
			transparent.setValue( snapshot.transparent );

		} );
		return { root: tabs };

	},
} );
