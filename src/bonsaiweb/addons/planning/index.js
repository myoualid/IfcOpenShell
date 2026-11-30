// This file was generated with the assistance of an AI coding tool.
//
// Planning: work schedules. A Gantt that edits the schedule, the tasks of
// the picked element, and progress. Writes go to the live IFC file through
// Sequence.

import { definePlugin } from '../../src/core/plugins.js';
import { EVENTS } from '../shared/events.js';
import commands from './commands.js';

export default definePlugin( {
	id: 'planning',
	name: 'Planning',
	version: '0.1.0',
	description: 'Work schedules: a Gantt that edits the schedule, the tasks of the picked element, and progress.',
	commands,
	events: EVENTS,
	// An undo or redo of an IFC edit changes the schedules too.
	setup( bonsai ) {

		return bonsai.on( 'historyApplied', ( { models } ) => {

			for ( const modelId of models ) bonsai.emit( 'scheduleChanged', { module: 'sequence', modelId } );

		} );

	},
	ui: () => import( './ui.js' ),
	ribbon: {
		tab: 'Planning',
		groups: [
			{ name: 'Schedule', buttons: [
				{ panel: 'sequence-panel', label: 'Gantt', icon: 'view_timeline' },
				{ panel: 'sequence-tasks-panel', label: 'Element tasks', icon: 'event_note' },
			] },
			{ name: 'Objects', buttons: [
				{ command: 'viewer.frameSelection', label: 'Focus', icon: 'center_focus_strong' },
				{ command: 'viewer.showAll', label: 'Show all', icon: 'visibility' },
			] },
		],
	},
} );
