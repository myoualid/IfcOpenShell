// This file was generated with the assistance of an AI coding tool.
//
// 4D/5D Review: plays the work schedule and the cost schedule on the model.
// Moments, checks, stills and film. Needs Planning and Costing. The moments
// are saved in the project (doc.plugins.review).

import { definePlugin } from '../../src/core/plugins.js';
import { EVENTS } from '../shared/events.js';
import commands, { setup } from './commands.js';

export default definePlugin( {
	id: 'review',
	name: '4D/5D Review',
	version: '0.1.0',
	description: 'Plays the work schedule and cost schedule on the model: moments, checks, stills and film. Needs the Planning and Costing plugins.',
	commands,
	events: { ...EVENTS, reviewPanel: '{ show?, dialog? }: a review command asks the review panel to show itself' },
	state: { version: 1, initial: { moments: {} } },
	setup,
	ui: () => import( './ui.js' ),
	ribbon: {
		tab: 'Review',
		tabName: '4D/5D Review',
		groups: [
			{ name: 'Review', tab: 'Planning', buttons: [
				{ command: 'review.play', label: 'Play 4D', icon: 'play_circle' },
				{ panel: 'plan-review', label: 'Plan review', icon: 'view_timeline' },
			] },
			{ name: 'Review', buttons: [
				{ panel: 'sequence-panel', label: 'Gantt', icon: 'view_timeline' },
				{ panel: 'review-panel', label: 'Moments & checks', icon: 'movie' },
				{ command: 'review.play', label: 'Play', icon: 'play_circle' },
				{ command: 'review.loadDemo', label: 'Demo project', icon: 'apartment' },
			] },
			{ name: 'Share', buttons: [
				{ command: 'review.capture', label: 'Moment', icon: 'add_a_photo' },
				{ action: 'review.compare', label: 'Compare', icon: 'compare' },
				{ command: 'review.exportStill', label: 'Still', icon: 'image' },
				{ command: 'review.record', label: 'Film', icon: 'videocam' },
			] },
			{ name: 'Data', buttons: [
				{ panel: 'cost-panel', label: 'Cost sheet', icon: 'payments' },
				{ command: 'review.exit', label: 'Exit review', icon: 'logout' },
			] },
		],
	},
} );
