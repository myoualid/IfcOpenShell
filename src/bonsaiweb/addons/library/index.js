// This file was generated with the assistance of an AI coding tool.
//
// Library: the IFC Library Editor. Type libraries, materials, profiles and
// parametric types, with site equipment import. The library is a working
// copy with its own undo (libraryOf( bonsai )).

import { definePlugin } from '../../src/core/plugins.js';
import { EVENTS } from '../shared/events.js';
import commands from './commands.js';

export default definePlugin( {
	id: 'library',
	name: 'Library',
	version: '0.1.0',
	description: 'The IFC Library Editor: type libraries, materials, profiles and parametric types, with site equipment import.',
	commands,
	events: { ...EVENTS, studioSwitch: '{ mode: bonsai | editor, fromModel?, guid? }: switch between Bonsai Web and the family editor, on a page that has one' },
	ui: () => import( './ui.js' ),
	ribbon: {
		tab: 'Library',
		groups: [
			{ name: 'Library', buttons: [
				{ command: 'library.openEditor', label: 'Family editor', icon: 'toys' },
				{ panel: 'library-browser-panel', label: 'Panels', icon: 'category' },
				{ command: 'library.new', label: 'New', icon: 'note_add' },
				{ command: 'library.fromModel', label: 'From model', icon: 'input' },
				{ action: 'library.open', label: 'Open', icon: 'folder_open' },
				{ command: 'library.save', label: 'Save', icon: 'download' },
			] },
			{ name: 'Edit', buttons: [
				{ command: 'library.editType', label: 'Edit type', icon: 'design_services' },
				{ command: 'library.finish', label: 'Load in', icon: 'publish' },
				{ command: 'library.cancel', label: 'Discard', icon: 'close' },
				{ command: 'library.undo', label: 'Undo', icon: 'undo' },
				{ command: 'library.redo', label: 'Redo', icon: 'redo' },
			] },
			{ name: 'Exchange', buttons: [
				{ action: 'library.import', label: 'Import', icon: 'library_add' },
				{ action: 'library.compare', label: 'Compare', icon: 'compare' },
				{ action: 'library.importEquipment', label: 'Equipment', icon: 'construction' },
				{ command: 'library.check', label: 'Check', icon: 'fact_check' },
			] },
			{ name: 'View', buttons: [
				{ command: 'library.preview', label: 'Rebuild', icon: 'refresh' },
				{ command: 'viewer.frameSelection', label: 'Focus', icon: 'center_focus_strong' },
				{ command: 'viewer.viewAll', label: 'View all', icon: 'zoom_out_map' },
			] },
		],
	},
} );
