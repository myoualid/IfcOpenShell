// This file was generated with the assistance of an AI coding tool.

// The built-in panels. The shell mounts them; the headless flavour never
// imports this folder.

import georeferencing from './georeferencing/ui.js';
import project from './model/ui.js';
import properties from './properties/ui.js';
import settings from './preferences/ui.js';
import spatial from './spatial/ui.js';
import viewerTools from './pointer/ui.js';
import viewportShading from './view/ui.js';

export const panels = [ ...project, ...settings, ...georeferencing, ...spatial, ...properties, ...viewerTools, ...viewportShading ];
