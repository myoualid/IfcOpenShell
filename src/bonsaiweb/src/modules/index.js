// This file was generated with the assistance of an AI coding tool.

// The built-in operations, one file for each domain: the file name is the
// domain. The session registers all of them. params.js is written by
// npm run params from the JSDoc typedef of each operation.

import { typed } from '../core/operations.js';
import project from './project/ops.js';
import history from './history/ops.js';
import measure from './measure/ops.js';
import model from './model/ops.js';
import object from './object/ops.js';
import params from './params.js';
import pointer from './pointer/ops.js';
import preferences from './preferences/ops.js';
import scene from './scene/ops.js';
import view from './view/ops.js';
import viewpoint from './viewpoint/ops.js';

export const operations = typed( [ ...project, ...model, ...viewpoint, ...object, ...view, ...scene, ...pointer, ...measure, ...preferences, ...history ], params );
