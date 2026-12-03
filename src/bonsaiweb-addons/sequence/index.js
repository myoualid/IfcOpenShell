// This file was generated with the assistance of an AI coding tool.
//
// Planning: work schedules. A Gantt that edits the schedule, the tasks of
// the picked element, and progress. Writes go to the live IFC file through
// Sequence.

import { definePlugin, typed } from '@aeco-dev/bonsaiweb';
import operations from './operations.js';
import params from './params.js';
import { SequenceTool } from './tool.js';

export default definePlugin( {
	id: 'sequence',
	name: 'Planning',
	version: '0.1.0',
	description: 'Work schedules: a Gantt that edits the schedule, the tasks of the picked element, and progress.',
	operations: typed( operations, params ),
	// bonsai.tool.Sequence: the Sequence functions, and the active model, work schedule and task.
	tools: { Sequence: SequenceTool },
	ui: () => import( './ui.js' ),
	ribbon: {
		tab: 'Planning',
		groups: [
			{ name: 'Schedule', buttons: [
				{ panel: 'sequence-panel', label: 'Gantt', icon: 'view_timeline' },
				{ panel: 'sequence-tasks-panel', label: 'Element tasks', icon: 'event_note' },
			] },
			{ name: 'Objects', buttons: [
				{ operation: 'view.frame', label: 'Focus', icon: 'center_focus_strong' },
				{ operation: 'object.showAll', label: 'Show all', icon: 'visibility' },
			] },
		],
	},
} );
