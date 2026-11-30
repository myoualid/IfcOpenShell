// This file was generated with the assistance of an AI coding tool.

/**
 * Work modes swap the ribbon. A group or control with `workMode` is shown
 * only in that mode; entries without one stay visible in every mode.
 *
 * A control does one thing:
 *   command: 'viewer.viewAll', args: { … }   runs a command (named arguments)
 *   action: 'save'                           runs a shell action: open, save, saveAs, new,
 *                                            snapshot, undo, redo, panels, exportModel
 *   panel: 'settings'                        shows or hides a panel
 *
 * `type: "RibbonGroup"` is a category; its `name` is the label under it.
 * `type: "Search"` is a text field; Enter runs `command` with the text as its
 * first parameter. `type: "Checkbox"` passes the checked value the same way;
 * `state` names the viewer tool flag that keeps it in step.
 *
 * Project, Navigate and View are the official work modes. Plugins add their
 * own (see addons/README.md).
 */

export const defaultWorkMode = 'Project';

export const workModes = [
	{ id: 'Project', name: 'Project' },
	{ id: 'Navigate', name: 'Navigate' },
	{ id: 'View', name: 'View' },
];

const button = ( id, name, icon, what ) => ( { id, name, type: 'Button', icon, ...what } );

const group = ( id, name, workMode, children ) => ( { id, name, type: 'RibbonGroup', workMode, children } );

const checkbox = ( id, name, command, state ) => ( { id, name, type: 'Checkbox', command, state } );

const search = ( id, placeholder, command ) => ( { id, type: 'Search', placeholder, command } );

export const ribbonButtons = [
	group( 'RG_ProjectActions', 'Project', 'Project', [
		button( 'RB_Open', 'Open', 'folder_open', { action: 'open' } ),
		button( 'RB_SaveProject', 'Save', 'save', { action: 'save' } ),
		button( 'RB_SaveAs', 'Save as', 'save_as', { action: 'saveAs' } ),
		button( 'RB_NewProject', 'New', 'clear', { action: 'new' } ),
	] ),

	group( 'RG_Project', 'Models', 'Project', [
		button( 'RB_NewModel', 'New model', 'note_add', { command: 'project.addBlankModel' } ),
		button( 'RB_LoadSample', 'Load sample', 'draft', { command: 'project.loadSample' } ),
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
		button( 'RB_ViewFront', 'Front', 'filter_center_focus', { command: 'viewer.setStandardView', args: { view: 'FRONT' } } ),
		button( 'RB_ViewBack', 'Back', 'flip_to_back', { command: 'viewer.setStandardView', args: { view: 'BACK' } } ),
		button( 'RB_ViewLeft', 'Left', 'chevron_left', { command: 'viewer.setStandardView', args: { view: 'LEFT' } } ),
		button( 'RB_ViewRight', 'Right', 'chevron_right', { command: 'viewer.setStandardView', args: { view: 'RIGHT' } } ),
		button( 'RB_ViewTop', 'Top', 'vertical_align_top', { command: 'viewer.setStandardView', args: { view: 'TOP' } } ),
		button( 'RB_ViewBottom', 'Bottom', 'vertical_align_bottom', { command: 'viewer.setStandardView', args: { view: 'BOTTOM' } } ),
	] ),

	group( 'RG_Camera', 'Camera', 'Navigate', [
		button( 'RB_ViewAll', 'View all', 'zoom_out_map', { command: 'viewer.viewAll' } ),
		button( 'RB_FrameSelection', 'Focus', 'center_focus_strong', { command: 'viewer.frameSelection' } ),
		button( 'RB_Ortho', 'Ortho', 'crop_square', { command: 'viewer.toggleProjection' } ),
		button( 'RB_Fly', 'Fly', 'videocam', { command: 'viewer.toggleFly' } ),
	] ),

	group( 'RG_SavedViews', 'Saved views', 'Navigate', [
		button( 'RB_SaveView', 'Save view', 'bookmark_add', { command: 'view.save' } ),
		button( 'RB_HomeView', 'Home', 'home', { command: 'view.restore', args: { id: 'home' } } ),
		button( 'RB_SetHome', 'Set home', 'add_home', { command: 'view.setHome' } ),
	] ),

	group( 'RG_Viewport', 'Viewport', 'View', [
		checkbox( 'RB_Grid', 'Grid', 'viewer.toggleGrid', 'grid' ),
		checkbox( 'RB_Axes', 'Axes', 'viewer.toggleAxes', 'axes' ),
		checkbox( 'RB_Fog', 'Fog', 'scene.toggleFog', 'fog' ),
	] ),
	group( 'RG_Section', 'Section', 'View', [
		button( 'RB_Section', 'Section', 'content_cut', { command: 'viewer.toggleSection' } ),
		button( 'RB_ClearSection', 'Clear', 'delete_sweep', { command: 'viewer.clearSection' } ),
	] ),
	group( 'RG_Measure', 'Measure', 'View', [
		button( 'RB_MeasureLength', 'Length', 'straighten', { command: 'viewer.measure', args: { mode: 'length' } } ),
		button( 'RB_MeasureArea', 'Area', 'square_foot', { command: 'viewer.measure', args: { mode: 'area' } } ),
		button( 'RB_MeasureVolume', 'Volume', 'view_in_ar', { command: 'viewer.measure', args: { mode: 'volume' } } ),
		button( 'RB_MeasureUndo', 'Undo point', 'undo', { command: 'viewer.undoMeasurePoint' } ),
		button( 'RB_MeasureClear', 'Clear', 'close', { command: 'viewer.clearMeasure' } ),
	] ),
	group( 'RG_Capture', 'Capture', 'Project', [
		button( 'RB_Snapshot', 'Snapshot', 'photo_camera', { action: 'snapshot' } ),
	] ),
	group( 'RG_Visibility', 'Objects', 'View', [
		button( 'RB_HideSelection', 'Hide', 'visibility_off', { command: 'viewer.setVisible', args: { on: false } } ),
		button( 'RB_ShowSelection', 'Show', 'visibility', { command: 'viewer.setVisible', args: { on: true } } ),
		button( 'RB_ShowAll', 'Show all', 'visibility', { command: 'viewer.showAll' } ),
		button( 'RB_HideAll', 'Hide all', 'visibility_off', { command: 'viewer.hideAll' } ),
		button( 'RB_Isolate', 'Isolate', 'filter_center_focus', { command: 'viewer.isolate' } ),
		button( 'RB_ClearSelection', 'Clear selection', 'deselect', { command: 'viewer.clearSelection' } ),
		search( 'RB_SelectGlobalId', 'GlobalId', 'viewer.selectGlobalId' ),
	] ),
	group( 'RG_Workspace', 'Workspace', 'View', [
		button( 'RB_Panels', 'Panels', 'view_sidebar', { action: 'panels' } ),
		button( 'RB_Profiler', 'Profiler', 'speed', { panel: 'profiler' } ),
		button( 'RB_Terminal', 'Terminal', 'terminal', { panel: 'terminal' } ),
	] ),
];
