// This file was generated with the assistance of an AI coding tool.

// The built-in operations, one file for each domain: the file name is the
// domain. The session registers all of them. params.js is written by
// npm run params from the JSDoc typedef of each operation.

import { typed } from '../core/operations.js';
import file from './file.js';
import history from './history.js';
import measure from './measure.js';
import model from './model.js';
import object from './object.js';
import params from './params.js';
import pointer from './pointer.js';
import preferences from './preferences.js';
import scene from './scene.js';
import view from './view.js';
import viewpoint from './viewpoint.js';

export const operations = typed( [ ...file, ...model, ...viewpoint, ...object, ...view, ...scene, ...pointer, ...measure, ...preferences, ...history ], params );
