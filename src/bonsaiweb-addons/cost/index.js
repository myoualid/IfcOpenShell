// This file was generated with the assistance of an AI coding tool.
//
// Costing: cost schedules. A cost sheet that prices items, and the cost of
// the picked element. Writes go to the live IFC file through Cost.

import { definePlugin, typed } from '@aeco-dev/bonsaiweb';
import operations from './operations.js';
import params from './params.js';
import { CostTool } from './tool.js';

export default definePlugin( {
	id: 'cost',
	name: 'Costing',
	version: '0.1.0',
	description: 'Cost schedules: a cost sheet that prices items, and the cost of the picked element.',
	operations: typed( operations, params ),
	// bonsai.tool.Cost: the Cost functions, and the active model, cost schedule and item.
	tools: { Cost: CostTool },
	ui: () => import( './ui.js' ),
	ribbon: {
		tab: 'Costing',
		groups: [
			{ name: 'Cost', buttons: [
				{ panel: 'cost-panel', label: 'Cost sheet', icon: 'payments' },
				{ panel: 'cost-element-panel', label: 'Element cost', icon: 'receipt_long' },
			] },
			{ name: 'Objects', buttons: [
				{ operation: 'view.frame', label: 'Focus', icon: 'center_focus_strong' },
				{ operation: 'object.showAll', label: 'Show all', icon: 'visibility' },
			] },
		],
	},
} );
