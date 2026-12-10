// This file was generated with the assistance of an AI coding tool.
//
// Settings: the background colour, the snapshot size, and the mouse preset
// with its controls. It follows render.background, snapshot and navPreset
// of the context, and changes them with operations.

import { caption, checkbox, colorInput, column, dropdown, field, kbd, labeled, row, section, tabs, text } from '@aeco-dev/gui';
import { setPreferences } from '../../view/preferences.js';
import { setBackground } from '../../view/scene.js';
import type { NavPreset } from '../../view/preferences.js';
import { definePanel } from '../plugins.js';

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
function shortcut( [ label, ...combos ]: Shortcut ): HTMLElement {

	const keys = document.createElement( 'span' );
	keys.className = 'SettingsShortcut-keys';
	combos.forEach( ( combo, i ) => {

		if ( i > 0 ) keys.append( '/' );
		combo.forEach( ( token, j ) => {

			if ( j > 0 ) keys.append( token === 'drag' ? ' ' : '+' );
			keys.append( token === 'drag' ? token : kbd( token ) );

		} );

	} );
	const line = row( text( label ), keys );
	line.classList.add( 'SettingsShortcut' );
	return line;

}

function page( ...children: HTMLElement[] ): HTMLElement {

	const root = column( ...children );
	Object.assign( root.style, { gap: '0.625rem', padding: '0.75rem 0.15rem 0.15rem' } );
	return root;

}

export default definePanel( {
	id: 'settings',
	dialog: { title: 'Settings', icon: 'settings', width: 'min(24rem, calc(100% - 1rem))', maxHeight: 'min(32rem, calc(100% - 2rem))' },
	mount( { context, run, watch } ) {

		const state = { background: DEFAULT_BACKGROUND };
		const color = colorInput( DEFAULT_BACKGROUND, ( value ) => {

			if ( value === state.background ) return;
			state.background = value;
			if ( context.engine?.viewer ) void run( setBackground, { background: value } );

		} );
		color.title = 'Viewport clear colour.';
		color.style.width = '100%';

		const setSnapshot = (): void => void run( setPreferences, { snapshot: { size: size.value, transparent: transparent.checked } } );
		const size = dropdown( SNAPSHOT_SIZES, context.snapshot.size, setSnapshot );
		const transparent = checkbox( context.snapshot.transparent, setSnapshot );

		const preset = dropdown( NAV_PRESETS, 'blender', ( value ) => void run( setPreferences, { navPreset: value as NavPreset } ) );
		const mouse = column();
		mouse.style.gap = '0.2rem';
		const note = caption( 'The Snapshot button in the ribbon renders the current view with these options and downloads it.' );
		note.style.whiteSpace = 'pre-wrap';

		const root = tabs( [
			{ id: 'settings-view', label: 'View', content: page(
				field( 'Background', color ),
				field( 'Snapshot size', size, 'Image size the Snapshot button renders at.' ),
				labeled( transparent, 'Transparent background' ),
				note,
			) },
			{ id: 'settings-controls', label: 'Controls', content: page( field( 'Preset', preset, 'Which mouse buttons orbit, pan and select.' ), section( { title: 'Mouse' }, mouse ) ) },
		] );

		watch( ( p ) => p.render.background, ( value ) => {

			const hex = typeof value === 'string' ? value.slice( 0, 7 ) : '';
			if ( color.matches( ':focus' ) || ! /^#[0-9a-fA-F]{6}$/.test( hex ) ) return;
			state.background = hex;
			color.value = hex;

		}, { immediate: true } );
		watch( ( p ) => p.navPreset ?? 'blender', ( value ) => {

			preset.value = value;
			mouse.replaceChildren( ...mouseShortcuts( value ).map( shortcut ) );

		}, { immediate: true } );
		watch( ( p ) => p.snapshot, ( snapshot ) => {

			size.value = snapshot.size;
			transparent.checked = snapshot.transparent;

		} );
		return { root };

	},
} );
