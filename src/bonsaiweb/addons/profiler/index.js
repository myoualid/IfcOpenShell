// This file was generated with the assistance of an AI coding tool.

// The profiler: frame rate and render statistics over the viewport. A
// plugin, so a page that does not want it does not load it.
//
//   const [ profiler ] = await loadPlugins( [ './addons/dist/profiler/' ] );
//   new Bonsai( { plugins: [ profiler ] } );

import { definePlugin } from '../../src/core/plugins.js';

export default definePlugin( {
	id: 'profiler',
	name: 'Profiler',
	description: 'Frame rate and render statistics.',
	ui: () => import( './ui.js' ),
} );
