// This file was generated with the assistance of an AI coding tool.

import { measureClear, measureUndoPoint, modelLoad, modelNew, objectHideAll, objectIsolate, objectReveal, objectSelectAll, objectSetHidden, objectShowAll, sceneSetBackground, viewFitAll, viewFitSelection, viewLookFrom, viewpointRestore, viewpointSave, viewpointSetHome, viewSetCamera, viewSetClipping, viewSetOverlay } from '../../dist/index.js';

/**
 * Work modes swap the ribbon. A group or control with `workMode` is shown
 * only in that mode; entries without one stay visible in every mode.
 *
 * A control does one thing:
 *   operation: viewFitAll, args: { … }   runs an operation of the library
 *   pointer: 'measure.length'             makes it what a click does, or goes
 *                                         back to select when it already is
 *   action: 'save'                        runs a shell action: open, save, saveAs, new,
 *                                         snapshot, undo, redo, panels, exportModel
 *   panel: 'settings'                     shows or hides a panel
 *
 * `type: "RibbonGroup"` is a category; its `name` is the label under it.
 * `type: "Search"` is a text field; Enter gives `value` the text.
 * `type: "Checkbox"` gives `value` the checked value; `value` returns the
 * arguments of the operation, and `state` names the viewer flag that keeps
 * it in step. A button with `state` shows the flag and gives `value` its
 * opposite. A failure shows in the footer.
 *
 * Project, Navigate and View are the official work modes. Plugins add their
 * own (see ../../docs/guides/plugins.md).
 */

// The sample model, a small house with a window and a wall.
const SAMPLE_IFC_URL = new URL( '../files/ifc/window_wall.ifc', import.meta.url ).href;

export const defaultWorkMode = 'Project';

export const workModes = [
	{ id: 'Project', name: 'Project' },
	{ id: 'Navigate', name: 'Navigate' },
	{ id: 'View', name: 'View' },
];

const button = ( id, name, icon, what ) => ( { id, name, type: 'Button', icon, ...what } );

const group = ( id, name, workMode, children ) => ( { id, name, type: 'RibbonGroup', workMode, children } );

const checkbox = ( id, name, operation, state, value ) => ( { id, name, type: 'Checkbox', operation, state, value } );

const search = ( id, placeholder, operation, value, title ) => ( { id, type: 'Search', placeholder, operation, value, title } );

export const ribbonButtons = [
	group( 'RG_ProjectActions', 'Project', 'Project', [
		button( 'RB_Open', 'Open', 'folder_open', { action: 'open' } ),
		button( 'RB_SaveProject', 'Save', 'save', { action: 'save' } ),
		button( 'RB_SaveAs', 'Save as', 'save_as', { action: 'saveAs' } ),
		button( 'RB_NewProject', 'New', 'clear', { action: 'new' } ),
	] ),

	group( 'RG_Project', 'Models', 'Project', [
		button( 'RB_NewModel', 'New model', 'note_add', { operation: modelNew } ),
		button( 'RB_LoadSample', 'Load sample', 'draft', { operation: modelLoad, args: { source: SAMPLE_IFC_URL } } ),
	] ),

	group( 'RG_History', 'History', 'Project', [
		button( 'RB_Undo', 'Undo', 'undo', { action: 'undo' } ),
		button( 'RB_Redo', 'Redo', 'redo', { action: 'redo' } ),
	] ),

	group( 'RG_Georeferencing', 'Federation', 'Project', [
		button( 'RB_SurveyPoint', 'Federation', 'my_location', { panel: 'georeferencing' } ),
	] ),
	group( 'RG_Settings', 'Settings', 'Project', [
		button( 'RB_Dropbox', 'Dropbox', 'cloud', { panel: 'dropbox' } ),
		button( 'RB_Settings', 'Settings', 'settings', { panel: 'settings' } ),
	] ),

	group( 'RG_Views', 'Views', 'Navigate', [
		button( 'RB_ViewFront', 'Front', 'filter_center_focus', { operation: viewLookFrom, args: { side: 'FRONT' } } ),
		button( 'RB_ViewBack', 'Back', 'flip_to_back', { operation: viewLookFrom, args: { side: 'BACK' } } ),
		button( 'RB_ViewLeft', 'Left', 'chevron_left', { operation: viewLookFrom, args: { side: 'LEFT' } } ),
		button( 'RB_ViewRight', 'Right', 'chevron_right', { operation: viewLookFrom, args: { side: 'RIGHT' } } ),
		button( 'RB_ViewTop', 'Top', 'vertical_align_top', { operation: viewLookFrom, args: { side: 'TOP' } } ),
		button( 'RB_ViewBottom', 'Bottom', 'vertical_align_bottom', { operation: viewLookFrom, args: { side: 'BOTTOM' } } ),
	] ),

	group( 'RG_Camera', 'Camera', 'Navigate', [
		button( 'RB_ViewAll', 'View all', 'zoom_out_map', { operation: viewFitAll } ),
		button( 'RB_FrameSelection', 'Focus', 'center_focus_strong', { operation: viewFitSelection } ),
		button( 'RB_Ortho', 'Ortho', 'crop_square', { operation: viewSetCamera, state: 'ortho', value: ( ortho ) => ( { ortho } ) } ),
		button( 'RB_Fly', 'Fly', 'videocam', { pointer: 'fly' } ),
	] ),

	group( 'RG_SavedViews', 'Saved views', 'Navigate', [
		button( 'RB_SaveView', 'Save view', 'bookmark_add', { operation: viewpointSave } ),
		button( 'RB_HomeView', 'Home', 'home', { operation: viewpointRestore, args: { id: 'home' } } ),
		button( 'RB_SetHome', 'Set home', 'add_home', { operation: viewpointSetHome } ),
	] ),

	group( 'RG_Viewport', 'Viewport', 'View', [
		checkbox( 'RB_Grid', 'Grid', viewSetOverlay, 'grid', ( grid ) => ( { grid } ) ),
		checkbox( 'RB_Axes', 'Axes', viewSetOverlay, 'axes', ( originAxes ) => ( { originAxes } ) ),
		checkbox( 'RB_Fog', 'Fog', sceneSetBackground, 'fog', ( enabled ) => ( { fog: { enabled } } ) ),
	] ),
	group( 'RG_Section', 'Section', 'View', [
		button( 'RB_Section', 'Section', 'content_cut', { operation: viewSetClipping, state: 'section', value: ( enabled ) => ( { enabled } ) } ),
		button( 'RB_ClearSection', 'Clear', 'delete_sweep', { operation: viewSetClipping, args: { planes: [] } } ),
	] ),
	group( 'RG_Measure', 'Measure', 'View', [
		button( 'RB_MeasureLength', 'Length', 'straighten', { pointer: 'measure.length' } ),
		button( 'RB_MeasureVolume', 'Volume', 'view_in_ar', { pointer: 'measure.volume' } ),
		button( 'RB_MeasureUndo', 'Undo point', 'undo', { operation: measureUndoPoint } ),
		button( 'RB_MeasureClear', 'Clear', 'close', { operation: measureClear } ),
	] ),
	group( 'RG_Capture', 'Capture', 'Project', [
		button( 'RB_Snapshot', 'Snapshot', 'photo_camera', { action: 'snapshot' } ),
	] ),
	group( 'RG_Visibility', 'Objects', 'View', [
		button( 'RB_HideSelection', 'Hide', 'visibility_off', { operation: objectSetHidden, args: { hidden: true } } ),
		button( 'RB_ShowSelection', 'Show', 'visibility', { operation: objectSetHidden, args: { hidden: false } } ),
		button( 'RB_ShowAll', 'Show all', 'visibility', { operation: objectShowAll } ),
		button( 'RB_HideAll', 'Hide all', 'visibility_off', { operation: objectHideAll } ),
		button( 'RB_Isolate', 'Isolate', 'filter_center_focus', { operation: objectIsolate } ),
		button( 'RB_ClearSelection', 'Clear selection', 'deselect', { operation: objectSelectAll, args: { on: false } } ),
		search( 'RB_SelectGlobalId', 'GlobalId', objectReveal, ( guid ) => ( { guid } ), 'Select by GlobalId' ),
	] ),
	group( 'RG_Workspace', 'Workspace', 'View', [
		button( 'RB_Panels', 'Panels', 'view_sidebar', { action: 'panels' } ),
		button( 'RB_Profiler', 'Profiler', 'speed', { panel: 'profiler' } ),
		button( 'RB_Terminal', 'Terminal', 'terminal', { panel: 'terminal' } ),
	] ),
];
