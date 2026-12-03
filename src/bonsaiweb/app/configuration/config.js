// This file was generated with the assistance of an AI coding tool.

import { defaultWorkMode, ribbonButtons, workModes } from './config.ribbon.js';
import { layoutConfig, WorldComponent } from './config.ui.js';

// What the example page gives the session and the shell. The session takes
// { plugins, storage }; the shell takes { ui, ribbon, title }.
export const BonsaiWebConfiguration = {
	title: 'Bonsai Web',
	ui: {
		WorldComponent,
		layout: layoutConfig,
	},
	ribbon: {
		workModes,
		defaultWorkMode,
		buttons: ribbonButtons,
	},
};
