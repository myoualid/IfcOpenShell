// This file was generated with the assistance of an AI coding tool.
//
// Costing: cost schedules. A cost sheet that prices items, and the cost of
// the picked element. Writes go to the live IFC file through Cost.

import { definePlugin } from '../../src/core/plugins.js';
import { EVENTS } from '../shared/events.js';
import commands from './commands.js';

export default definePlugin( {
	id: 'costing',
	name: 'Costing',
	version: '0.1.0',
	description: 'Cost schedules: a cost sheet that prices items, and the cost of the picked element.',
	commands,
	events: EVENTS,
	// An undo or redo of an IFC edit changes the schedules too.
	setup( bonsai ) {

		return bonsai.on( 'historyApplied', ( { models } ) => {

			for ( const modelId of models ) bonsai.emit( 'scheduleChanged', { module: 'cost', modelId } );

		} );

	},
	ui: () => import( './ui.js' ),
	ribbon: {
		tab: 'Costing',
		groups: [
			{ name: 'Cost', buttons: [
				{ panel: 'cost-panel', label: 'Cost sheet', icon: 'payments' },
				{ panel: 'cost-element-panel', label: 'Element cost', icon: 'receipt_long' },
			] },
			{ name: 'Objects', buttons: [
				{ command: 'viewer.frameSelection', label: 'Focus', icon: 'center_focus_strong' },
				{ command: 'viewer.showAll', label: 'Show all', icon: 'visibility' },
			] },
		],
	},
} );
