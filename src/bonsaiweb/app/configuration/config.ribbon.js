// This file was generated with the assistance of an AI coding tool.

import { clearMeasure, pointerOf, setPointer, undoMeasurePoint, loadModel, newModel, hideAll, isolate, reveal, selectAll, setHidden, showAll, setBackground, fitAll, fitSelection, lookFrom, restoreViewpoint, saveViewpoint, setHomeViewpoint, setCamera, setClipping, setOverlay } from '../../dist/index.js';

/**
 * Work modes swap the ribbon. A group or control with `workMode` is shown
 * only in that mode; entries without one stay visible in every mode.
 *
 * A control does one thing:
 *   operation: fitAll, args: [ … ]   runs an operation of the library
 *   action: 'save'                        runs a shell action: open, save, saveAs, new,
 *                                         snapshot, undo, redo, panels, exportModel
 *   panel: 'settings'                     shows or hides a panel
 *
 * `type: "RibbonGroup"` is a category; its `name` is the label under it.
 * `type: "Search"` is a text field; Enter gives `value` the text.
 * `type: "Checkbox"` gives `value` the checked value; `value` returns the
 * arguments of the operation. `pressed( context )` keeps a checkbox or a
 * button in step; a button with `pressed` gives `value` the opposite. A
 * failure shows in the footer.
 *
 * Federation, Navigate and View are the official work modes. Plugins add their
 * own (see ../../docs/guides/plugins.md).
 */

// The sample model, a small house with a window and a wall.
const SAMPLE_IFC_URL = new URL( '../files/ifc/window_wall.ifc', import.meta.url ).href;

export const defaultWorkMode = 'Federation';

export const workModes = [
	{ id: 'Federation', name: 'Federation' },
	{ id: 'Navigate', name: 'Navigate' },
	{ id: 'View', name: 'View' },
];

const button = ( id, name, icon, what ) => ( { id, name, type: 'Button', icon, ...what } );

const group = ( id, name, workMode, children ) => ( { id, name, type: 'RibbonGroup', workMode, children } );

// pressed while the viewer flag is on
const flag = ( name ) => ( context ) => Boolean( context.viewerFlags?.[ name ] );

// makes the mode what a click does, or goes back to select when it already is
const pointer = ( mode ) => ( { operation: setPointer, pressed: ( context ) => pointerOf( context ) === mode, value: ( on ) => [ on ? mode : 'select' ] } );

const checkbox = ( id, name, operation, state, value ) => ( { id, name, type: 'Checkbox', operation, pressed: flag( state ), value } );

const search = ( id, placeholder, operation, value, title ) => ( { id, type: 'Search', placeholder, operation, value, title } );

export const ribbonButtons = [
	group( 'RG_File', 'File', 'Federation', [
		button( 'RB_Open', 'Open', 'folder_open', { action: 'open' } ),
		button( 'RB_Save', 'Save', 'save', { action: 'save' } ),
		button( 'RB_SaveAs', 'Save as', 'save_as', { action: 'saveAs' } ),
		button( 'RB_New', 'New', 'clear', { action: 'new' } ),
	] ),

	group( 'RG_Models', 'Models', 'Federation', [
		button( 'RB_NewModel', 'New model', 'note_add', { operation: newModel } ),
		button( 'RB_LoadSample', 'Load sample', 'draft', { operation: loadModel, args: [ SAMPLE_IFC_URL ] } ),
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
	group( 'RG_Capture', 'Capture', 'Federation', [
		button( 'RB_Snapshot', 'Snapshot', 'photo_camera', { action: 'snapshot' } ),
	] ),
	group( 'RG_Visibility', 'Objects', 'View', [
		button( 'RB_HideSelection', 'Hide', 'visibility_off', { operation: setHidden } ),
		button( 'RB_ShowSelection', 'Show', 'visibility', { operation: setHidden, args: [ undefined, false ] } ),
		button( 'RB_ShowAll', 'Show all', 'visibility', { operation: showAll } ),
		button( 'RB_HideAll', 'Hide all', 'visibility_off', { operation: hideAll } ),
		button( 'RB_Isolate', 'Isolate', 'filter_center_focus', { operation: isolate } ),
		button( 'RB_ClearSelection', 'Clear selection', 'deselect', { operation: selectAll, args: [ false ] } ),
		search( 'RB_SelectGlobalId', 'GlobalId', reveal, ( guid ) => [ guid ], 'Select by GlobalId' ),
	] ),
	group( 'RG_Workspace', 'Workspace', 'View', [
		button( 'RB_Panels', 'Panels', 'view_sidebar', { action: 'panels' } ),
	] ),
];
