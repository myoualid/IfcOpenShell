// This file was generated with the assistance of an AI coding tool.

import { toolsOf } from './ai/tools.js';
import { createApp } from './core/app.js';
import { features } from './features.js';
import { loadSchema } from './files/open.js';
import { blankProject } from './model/blank.js';
import { host, startPage } from './page.js';

await loadSchema( 'ifc4' );
const app = createApp( blankProject(), features, { host } );
startPage( app, features );

/** For the console, a script or an AI: the app, and the tools that Claude and MCP know. */
declare global {

	var bonsaiweb: { app: typeof app, tools: ( request: string ) => ReturnType<typeof toolsOf> };

}
globalThis.bonsaiweb = { app, tools: ( request ) => toolsOf( app, request ) };
