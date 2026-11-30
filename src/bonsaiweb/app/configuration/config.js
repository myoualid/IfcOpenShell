// This file was generated with the assistance of an AI coding tool.

import { GeometryConfig } from './config.geometry.js';
import { defaultWorkMode, ribbonButtons, workModes } from './config.ribbon.js';
import { layoutConfig, WorldComponent } from './config.ui.js';

// What the example page gives the session and the shell. The session takes
// { geometry, plugins, storage }; the shell takes { ui, ribbon, title }.
export const BonsaiWebConfiguration = {
	title: 'Bonsai Web',
	geometry: GeometryConfig,
	ui: {
		WorldComponent,
		layout: layoutConfig,
	},
	ribbon: {
		workModes,
		defaultWorkMode,
		buttons: ribbonButtons,
	},
	// The Dropbox app key this page ships with (the dropbox plugin).
	dropbox: { clientId: 'idh1h4o0gs8nx2z' },
};
