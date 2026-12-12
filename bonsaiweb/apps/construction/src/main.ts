// This file was generated with the assistance of an AI coding tool.
//
// Bonsai Web Construction: the viewer and the shell of the apps, with the
// schedule, the costs and the resources of the live file in panels. Load a
// model with a work schedule (or the sample model, then Sample plan).

import { defaultRibbon } from '@aeco-dev/bonsaiweb';
import { bootApp, sampleGroup } from '../../shared/src/boot.js';
import { construction } from './plugin.js';

await bootApp( document.body, {
	title: 'Bonsai Web Construction',
	keepLive: true,
	plugins: [ construction ],
	ribbon: { ...defaultRibbon, buttons: [ ...defaultRibbon.buttons, sampleGroup ] },
} );
