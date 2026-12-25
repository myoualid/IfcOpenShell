// This file was generated with the assistance of an AI coding tool.

import type { UiView, ViewState } from 'ui-kit';
import type { Action } from './core/feature.js';
import { signal, type Signal } from './core/signal.js';

/** What a person does with the view, and not with the model. Only a page has these actions. */
export function viewActions( view: UiView ): Action[] {

	const state: Signal<ViewState> = signal( view.state );
	view.addEventListener( 'ui-view', () => state.value = view.state );
	const some: Action[ 'isEnabled' ] = ( { sessions } ) => [ ...sessions.value.values() ].filter( ( { selection } ) => selection.value.length ).length > 0; // reads all of them, to hear of each
	const toggle = ( what: 'xray' | 'section' | 'fly' ): Pick<Action, 'run' | 'isOn'> => ( { run: () => view.use( ( viewer ) => viewer.toggle( what ) ), isOn: () => state.value[ what ] } );
	const style = ( id: ViewState[ 'style' ], label: string, icon: string ): Action => ( { id, label, icon, bar: 'view', run: () => view.use( ( viewer ) => { viewer.style = id; } ), isOn: () => state.value.style === id } );
	return [
		style( 'shaded', 'Shaded', 'deployed_code' ),
		style( 'technical', 'Technical', 'architecture' ),
		{ id: 'xray', label: 'X-ray', icon: 'opacity', bar: 'view', ...toggle( 'xray' ) },
		{ id: 'section', label: 'Section', icon: 'content_cut', split: true, help: 'Click a surface to cut there. Drag the arrow of a cut to move it', ...toggle( 'section' ) },
		{ id: 'fly', label: 'Fly', icon: 'flight', help: 'W, A, S, D and the mouse. Escape stops it', ...toggle( 'fly' ) },
		{ id: 'frame-all', label: 'Frame', icon: 'fit_screen', help: 'Turn the camera to all models', run: () => view.use( ( viewer ) => viewer.frame( false ) ) },
		{ id: 'show-all', label: 'Show all', icon: 'visibility', run: () => view.use( ( viewer ) => viewer.only( null ) ) },
		{ id: 'frame', label: 'Frame', icon: 'fit_screen', bar: 'act', text: true, isEnabled: some, run: () => view.use( ( viewer ) => viewer.frame( true ) ) },
		{ id: 'isolate', label: 'Isolate', icon: 'center_focus_strong', bar: 'act', text: true, isEnabled: some, run: () => view.use( ( viewer ) => viewer.only( view.selection ) ) },
		{ id: 'hide', label: 'Hide', icon: 'visibility_off', bar: 'act', text: true, isEnabled: some, run: () => view.use( ( viewer ) => viewer.hide( view.selection ) ) },
		{ id: 'full-screen', label: 'Full screen', icon: 'fullscreen', bar: 'app', run: () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen() },
	];

}
