// This file was generated with the assistance of an AI coding tool.

// The terminal and the command bar: JavaScript and command lines such as
// "view.look TOP", run on the live session. An example of a plugin that
// has operations, a tool, working state and two panels.
//
//   commands.js   the command language: a line becomes a call of an operation
//   run.js        what a line sees, and how it runs
//   tool.js       bonsai.tool.Terminal: the terminal sessions
//   ui.js         the Terminal panel; commandbar.js: the command bar

import { definePlugin, typed } from '@aeco-dev/bonsaiweb';
import operations from './operations.js';
import params from './params.js';
import { Terminal } from './tool.js';

export default definePlugin( {
	id: 'terminal',
	name: 'Terminal',
	version: '0.1.0',
	description: 'A JavaScript terminal and a command bar that run operations on the session.',
	operations: typed( operations, params ),
	tools: { Terminal },
	ui: () => import( './ui.js' ),
} );
