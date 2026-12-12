// This file was generated with the assistance of an AI coding tool.
//
// The Construction plugin: the schedule, the costs and the resources of the
// live file as panels at the bottom, and a ribbon tab that opens them.

import { definePlugin } from '@aeco-dev/bonsaiweb';
import { addSamplePlan } from './sample.js';

export const construction = definePlugin( {
	id: 'construction',
	name: 'Construction',
	panels: [
		() => import( './shell/panels/schedule.js' ),
		() => import( './shell/panels/costs.js' ),
		() => import( './shell/panels/resources.js' ),
	],
	ribbon: {
		tab: 'Construction',
		tabName: 'Construction',
		groups: [
			{ name: 'Plan', buttons: [ { operation: addSamplePlan, icon: 'event_note', label: 'Sample plan' } ] },
			{ name: 'Panels', buttons: [
				{ panel: 'construction-schedule', icon: 'view_timeline', label: 'Schedule' },
				{ panel: 'construction-costs', icon: 'payments', label: 'Costs' },
				{ panel: 'construction-resources', icon: 'engineering', label: 'Resources' },
			] },
		],
	},
} );
