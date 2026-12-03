// This file was generated with the assistance of an AI coding tool.

// bonsai.tool: the two lists of tools. A tool is code that works on IFC data,
// the viewer, the worker or the storage. The state, the operations, the
// history and the events are not tools: they are parts of the session.
//
//   PURE      pure.js: they take what they work on, and are the same for
//             every session
//   SESSION   they read and change one session, so each session gets its
//             own subclass of each (bindTool in base.js)
//
// A plugin gives its own in `tools` (core/plugins.js).

import { bindTool } from '../core/session-tool.js';
import { Files } from './files.js';
import { Geometry } from './geometry.js';
import { Ifc } from './ifc.js';
import * as PURE from './pure.js';
import { Measure } from './measure.js';
import { Models } from './models.js';
import { Viewer } from './viewer.js';

const SESSION = { Files, Geometry, Ifc, Measure, Models, Viewer };

export function createTools( bonsai ) {

	const tool = { ...PURE };
	for ( const [ name, ToolClass ] of Object.entries( SESSION ) ) tool[ name ] = bindTool( bonsai, ToolClass );
	return tool;

}
