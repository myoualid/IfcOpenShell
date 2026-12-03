// This file was generated with the assistance of an AI coding tool.

// The built-in panels. The shell mounts them; the headless flavour never
// imports this folder.

import georeferencing from './georeferencing.js';
import project from './project.js';
import properties from './properties.js';
import settings from './settings.js';
import spatial from './spatial-hierarchy.js';
import viewerTools from './viewer-tools.js';
import viewportShading from './viewport-shading.js';

export const panels = [ ...project, ...settings, ...georeferencing, ...spatial, ...properties, ...viewerTools, ...viewportShading ];
