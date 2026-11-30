// This file was generated with the assistance of an AI coding tool.

// The panels of the built-in modules. The shell mounts those whose module
// is registered; the headless flavour never imports this file.

import georeferencing from './georeferencing/ui.js';
import project from './project/ui.js';
import properties from './properties/ui.js';
import settings from './settings/ui.js';
import spatial from './spatial-hierarchy/ui.js';
import terminal from './terminal/ui.js';
import viewer from './viewer/ui.js';

export const modulePanels = [ ...project, ...settings, ...georeferencing, ...spatial, ...properties, ...viewer, ...terminal ];
