// This file was generated with the assistance of an AI coding tool.

/**
 * Work modes swap the ribbon. A group or control with `workMode` is shown
 * only in that mode; entries without one stay visible in every mode.
 *
 * A control does one thing:
 *   operation: 'view.fitAll', args: { … }     runs an operation (named arguments)
 *   pointer: 'measure.length'              makes it what a click does (pointer.set),
 *                                          or goes back to select when it already is
 *   action: 'save'                           runs a shell action: open, save, saveAs, new,
 *                                            snapshot, undo, redo, panels, exportModel
 *   panel: 'settings'                        shows or hides a panel
 *
 * `type: "RibbonGroup"` is a category; its `name` is the label under it.
 * `type: "Search"` is a text field; Enter runs `operation` with the text as its
 * first parameter. `type: "Checkbox"` passes the checked value the same way,
 * or as `param`, through `value( checked )` when it is given; `state` names
 * the viewer flag that keeps it in step. A button with `param` and `state`
 * shows the flag and passes its opposite: there are no toggle operations.
 *
 * Project, Navigate and View are the official work modes. Plugins add their
 * own (see ../bonsaiweb-addons/README.md).
 */

export const defaultWorkMode = 'Project';

export const workModes = [
	{ id: 'Project', name: 'Project' },
	{ id: 'Navigate', name: 'Navigate' },
	{ id: 'View', name: 'View' },
];

const button = ( id, name, icon, what ) => ( { id, name, type: 'Button', icon, ...what } );

const group = ( id, name, workMode, children ) => ( { id, name, type: 'RibbonGroup', workMode, children } );

const checkbox = ( id, name, operation, state, param, value ) => ( { id, name, type: 'Checkbox', operation, state, param, value } );

const search = ( id, placeholder, operation, title ) => ( { id, type: 'Search', placeholder, operation, title } );

export const ribbonButtons = [
	group( 'RG_ProjectActions', 'Project', 'Project', [
		button( 'RB_Open', 'Open', 'folder_open', { action: 'open' } ),
		button( 'RB_SaveProject', 'Save', 'save', { action: 'save' } ),
		button( 'RB_SaveAs', 'Save as', 'save_as', { action: 'saveAs' } ),
		button( 'RB_NewProject', 'New', 'clear', { action: 'new' } ),
	] ),

	group( 'RG_Project', 'Models', 'Project', [
		button( 'RB_NewModel', 'New model', 'note_add', { operation: 'model.new' } ),
		button( 'RB_LoadSample', 'Load sample', 'draft', { operation: 'model.loadSample' } ),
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
		button( 'RB_ViewFront', 'Front', 'filter_center_focus', { operation: 'view.look', args: { side: 'FRONT' } } ),
		button( 'RB_ViewBack', 'Back', 'flip_to_back', { operation: 'view.look', args: { side: 'BACK' } } ),
		button( 'RB_ViewLeft', 'Left', 'chevron_left', { operation: 'view.look', args: { side: 'LEFT' } } ),
		button( 'RB_ViewRight', 'Right', 'chevron_right', { operation: 'view.look', args: { side: 'RIGHT' } } ),
		button( 'RB_ViewTop', 'Top', 'vertical_align_top', { operation: 'view.look', args: { side: 'TOP' } } ),
		button( 'RB_ViewBottom', 'Bottom', 'vertical_align_bottom', { operation: 'view.look', args: { side: 'BOTTOM' } } ),
	] ),

	group( 'RG_Camera', 'Camera', 'Navigate', [
		button( 'RB_ViewAll', 'View all', 'zoom_out_map', { operation: 'view.fitAll' } ),
		button( 'RB_FrameSelection', 'Focus', 'center_focus_strong', { operation: 'view.fitSelection' } ),
		button( 'RB_Ortho', 'Ortho', 'crop_square', { operation: 'view.setCamera', param: 'ortho', state: 'ortho' } ),
		button( 'RB_Fly', 'Fly', 'videocam', { pointer: 'fly' } ),
	] ),

	group( 'RG_SavedViews', 'Saved views', 'Navigate', [
		button( 'RB_SaveView', 'Save view', 'bookmark_add', { operation: 'viewpoint.save' } ),
		button( 'RB_HomeView', 'Home', 'home', { operation: 'viewpoint.restore', args: { id: 'home' } } ),
		button( 'RB_SetHome', 'Set home', 'add_home', { operation: 'viewpoint.setHome' } ),
	] ),

	group( 'RG_Viewport', 'Viewport', 'View', [
		checkbox( 'RB_Grid', 'Grid', 'view.setOverlay', 'grid', 'grid' ),
		checkbox( 'RB_Axes', 'Axes', 'view.setOverlay', 'axes', 'originAxes' ),
		checkbox( 'RB_Fog', 'Fog', 'scene.setBackground', 'fog', 'fog', ( on ) => ( { enabled: on } ) ),
	] ),
	group( 'RG_Section', 'Section', 'View', [
		button( 'RB_Section', 'Section', 'content_cut', { operation: 'view.setClipping', param: 'enabled', state: 'section' } ),
		button( 'RB_ClearSection', 'Clear', 'delete_sweep', { operation: 'view.setClipping', args: { planes: [] } } ),
	] ),
	group( 'RG_Measure', 'Measure', 'View', [
		button( 'RB_MeasureLength', 'Length', 'straighten', { pointer: 'measure.length' } ),
		button( 'RB_MeasureVolume', 'Volume', 'view_in_ar', { pointer: 'measure.volume' } ),
		button( 'RB_MeasureUndo', 'Undo point', 'undo', { operation: 'measure.undoPoint' } ),
		button( 'RB_MeasureClear', 'Clear', 'close', { operation: 'measure.clear' } ),
	] ),
	group( 'RG_Capture', 'Capture', 'Project', [
		button( 'RB_Snapshot', 'Snapshot', 'photo_camera', { action: 'snapshot' } ),
	] ),
	group( 'RG_Visibility', 'Objects', 'View', [
		button( 'RB_HideSelection', 'Hide', 'visibility_off', { operation: 'object.setHidden', args: { hidden: true } } ),
		button( 'RB_ShowSelection', 'Show', 'visibility', { operation: 'object.setHidden', args: { hidden: false } } ),
		button( 'RB_ShowAll', 'Show all', 'visibility', { operation: 'object.showAll' } ),
		button( 'RB_HideAll', 'Hide all', 'visibility_off', { operation: 'object.hideAll' } ),
		button( 'RB_Isolate', 'Isolate', 'filter_center_focus', { operation: 'object.isolate' } ),
		button( 'RB_ClearSelection', 'Clear selection', 'deselect', { operation: 'object.selectAll', args: { action: 'deselect' } } ),
		search( 'RB_SelectGlobalId', 'GlobalId', 'object.reveal', 'Select by GlobalId' ),
	] ),
	group( 'RG_Workspace', 'Workspace', 'View', [
		button( 'RB_Panels', 'Panels', 'view_sidebar', { action: 'panels' } ),
		button( 'RB_Profiler', 'Profiler', 'speed', { panel: 'profiler' } ),
		button( 'RB_Terminal', 'Terminal', 'terminal', { panel: 'terminal' } ),
	] ),
];
