// This file was generated with the assistance of an AI coding tool.
//
// The ribbon that createShell() gives when the page gives none: the work
// modes Federation, Navigate and View, and their groups. An app that wants
// fewer groups filters `defaultRibbon.buttons`; an app that wants more
// appends its own groups, or a plugin adds them.

import { newModel } from '../model/load.js';
import { hideAll, isolate, setHidden, showAll } from '../object/visibility.js';
import { reveal, selectAll } from '../object/selection.js';
import { fitAll, fitSelection, lookFrom, setCamera } from '../view/camera.js';
import { setClipping, setOverlay } from '../view/display.js';
import { clearMeasure, undoMeasurePoint } from '../view/measure.js';
import { pointerOf, setPointer } from '../view/pointer.js';
import { setBackground } from '../view/scene.js';
import { restoreViewpoint, saveViewpoint, setHomeViewpoint } from '../view/viewpoints.js';
import type { Context } from '../context/types.js';
import type { RibbonConfig, RibbonControl, RibbonGroup } from './types.js';

const button = ( id: string, name: string, icon: string, what: Partial<RibbonControl> ): RibbonControl => ( { id, name, type: 'Button', icon, ...what } );

const group = ( id: string, name: string, workMode: string, children: RibbonControl[] ): RibbonGroup => ( { id, name, type: 'RibbonGroup', workMode, children } );

// pressed while the viewer flag is on
const flag = ( name: string ) => ( context: Context ): boolean => Boolean( context.viewerFlags?.[ name ] );

// makes the mode what a click does, or goes back to select when it already is
const pointer = ( mode: string ): Partial<RibbonControl> => ( { operation: setPointer, pressed: ( context ) => pointerOf( context ) === mode, value: ( on ) => [ on ? mode : 'select' ] } );

const checkbox = ( id: string, name: string, operation: RibbonControl[ 'operation' ], state: string, value: RibbonControl[ 'value' ] ): RibbonControl => ( { id, name, type: 'Checkbox', operation, pressed: flag( state ), value } );

/**
 * The ribbon of createShell() when its options give none.
 *
 * @example
 * ```ts
 * import { createContext, createEngine, createShell, defaultRibbon, showContext } from '@aeco-dev/bonsaiweb';
 *
 * // keep only some groups of the default ribbon
 * const groups = new Set( [ 'RG_File', 'RG_Views', 'RG_Camera', 'RG_Visibility' ] );
 * const ribbon = { ...defaultRibbon, buttons: defaultRibbon.buttons.filter( ( group ) => groups.has( group.id ) ) };
 *
 * const shell = await createShell( document.body, { ribbon } );
 * await showContext( shell, createContext( await createEngine( shell.canvas, { assets: '/bonsai/' } ) ) );
 * ```
 */
export const defaultRibbon: RibbonConfig = {
	workModes: [
		{ id: 'Federation', name: 'Federation' },
		{ id: 'Navigate', name: 'Navigate' },
		{ id: 'View', name: 'View' },
	],
	defaultWorkMode: 'Federation',
	buttons: [
		group( 'RG_File', 'File', 'Federation', [
			button( 'RB_Open', 'Open', 'folder_open', { action: 'open' } ),
			button( 'RB_Save', 'Save', 'save', { action: 'save' } ),
			button( 'RB_SaveAs', 'Save as', 'save_as', { action: 'saveAs' } ),
			button( 'RB_New', 'New', 'clear', { action: 'new' } ),
		] ),
		group( 'RG_Models', 'Models', 'Federation', [
			button( 'RB_NewModel', 'New model', 'note_add', { operation: newModel } ),
		] ),
		group( 'RG_History', 'History', 'Federation', [
			button( 'RB_Undo', 'Undo', 'undo', { action: 'undo' } ),
			button( 'RB_Redo', 'Redo', 'redo', { action: 'redo' } ),
		] ),
		group( 'RG_Georeferencing', 'Federation', 'Federation', [
			button( 'RB_SurveyPoint', 'Federation', 'my_location', { panel: 'georeferencing' } ),
		] ),
		group( 'RG_Settings', 'Settings', 'Federation', [
			button( 'RB_Settings', 'Settings', 'settings', { panel: 'settings' } ),
			button( 'RB_Display', 'Display', 'tune', { panel: 'display' } ),
		] ),
		group( 'RG_Capture', 'Capture', 'Federation', [
			button( 'RB_Snapshot', 'Snapshot', 'photo_camera', { action: 'snapshot' } ),
		] ),

		group( 'RG_Views', 'Views', 'Navigate', [
			button( 'RB_ViewFront', 'Front', 'filter_center_focus', { operation: lookFrom, args: [ 'FRONT' ] } ),
			button( 'RB_ViewBack', 'Back', 'flip_to_back', { operation: lookFrom, args: [ 'BACK' ] } ),
			button( 'RB_ViewLeft', 'Left', 'chevron_left', { operation: lookFrom, args: [ 'LEFT' ] } ),
			button( 'RB_ViewRight', 'Right', 'chevron_right', { operation: lookFrom, args: [ 'RIGHT' ] } ),
			button( 'RB_ViewTop', 'Top', 'vertical_align_top', { operation: lookFrom, args: [ 'TOP' ] } ),
			button( 'RB_ViewBottom', 'Bottom', 'vertical_align_bottom', { operation: lookFrom, args: [ 'BOTTOM' ] } ),
		] ),
		group( 'RG_Camera', 'Camera', 'Navigate', [
			button( 'RB_ViewAll', 'View all', 'zoom_out_map', { operation: fitAll } ),
			button( 'RB_FrameSelection', 'Focus', 'center_focus_strong', { operation: fitSelection } ),
			button( 'RB_Ortho', 'Ortho', 'crop_square', { operation: setCamera, pressed: flag( 'ortho' ), value: ( ortho ) => [ { ortho } ] } ),
			button( 'RB_Fly', 'Fly', 'videocam', pointer( 'fly' ) ),
		] ),
		group( 'RG_SavedViews', 'Saved views', 'Navigate', [
			button( 'RB_SaveView', 'Save view', 'bookmark_add', { operation: saveViewpoint } ),
			button( 'RB_HomeView', 'Home', 'home', { operation: restoreViewpoint, args: [ 'home' ] } ),
			button( 'RB_SetHome', 'Set home', 'add_home', { operation: setHomeViewpoint } ),
		] ),

		group( 'RG_Viewport', 'Viewport', 'View', [
			checkbox( 'RB_Grid', 'Grid', setOverlay, 'grid', ( grid ) => [ { grid } ] ),
			checkbox( 'RB_Axes', 'Axes', setOverlay, 'axes', ( originAxes ) => [ { originAxes } ] ),
			checkbox( 'RB_Fog', 'Fog', setBackground, 'fog', ( enabled ) => [ { fog: { enabled } } ] ),
		] ),
		group( 'RG_Section', 'Section', 'View', [
			button( 'RB_Section', 'Section', 'content_cut', { operation: setClipping, pressed: flag( 'section' ), value: ( enabled ) => [ { enabled } ] } ),
			button( 'RB_ClearSection', 'Clear', 'delete_sweep', { operation: setClipping, args: [ { planes: [] } ] } ),
		] ),
		group( 'RG_Measure', 'Measure', 'View', [
			button( 'RB_MeasureLength', 'Length', 'straighten', pointer( 'measure.length' ) ),
			button( 'RB_MeasureVolume', 'Volume', 'view_in_ar', pointer( 'measure.volume' ) ),
			button( 'RB_MeasureUndo', 'Undo point', 'undo', { operation: undoMeasurePoint } ),
			button( 'RB_MeasureClear', 'Clear', 'close', { operation: clearMeasure } ),
		] ),
		group( 'RG_Visibility', 'Objects', 'View', [
			button( 'RB_HideSelection', 'Hide', 'visibility_off', { operation: setHidden } ),
			button( 'RB_ShowSelection', 'Show', 'visibility', { operation: setHidden, args: [ undefined, false ] } ),
			button( 'RB_ShowAll', 'Show all', 'visibility', { operation: showAll } ),
			button( 'RB_HideAll', 'Hide all', 'visibility_off', { operation: hideAll } ),
			button( 'RB_Isolate', 'Isolate', 'filter_center_focus', { operation: isolate } ),
			button( 'RB_ClearSelection', 'Clear selection', 'deselect', { operation: selectAll, args: [ false ] } ),
			{ id: 'RB_SelectGlobalId', type: 'Search', placeholder: 'GlobalId', operation: reveal, value: ( guid ) => [ guid ], title: 'Select by GlobalId' },
		] ),
		group( 'RG_Workspace', 'Workspace', 'View', [
			button( 'RB_Panels', 'Panels', 'view_sidebar', { action: 'panels' } ),
		] ),
	],
};

