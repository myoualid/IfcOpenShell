// This file was generated with the assistance of an AI coding tool.

import { defaultWorkMode, ribbonButtons, workModes } from './config.ribbon.js';

// What the example page gives the shell: its title, the logo of its footer,
// the panel a small screen shows first, and the ribbon.
export const BonsaiWebConfiguration = {
	title: 'Bonsai Web',
	logo: new URL( '../files/images/BonsaiWeb.svg', import.meta.url ).href,
	layout: { compactPanel: 'properties' },
	ribbon: {
		workModes,
		defaultWorkMode,
		buttons: ribbonButtons,
	},
};
