// This file was generated with the assistance of an AI coding tool.

// The built-in modules. Each one gives the session its commands, and may
// have a setup( bonsai ) that returns a cleanup. Their panels are listed in
// ui.js, which only the full flavour imports.

import georeferencing from './georeferencing/module.js';
import project from './project/module.js';
import properties from './properties/module.js';
import settings from './settings/module.js';
import spatialHierarchy from './spatial-hierarchy/module.js';
import terminal from './terminal/module.js';
import viewer from './viewer/module.js';

export const builtInModules = [ project, viewer, properties, spatialHierarchy, georeferencing, settings, terminal ];

/**
 * Registers the commands of the listed modules (all by default) and runs
 * their setup. Returns the modules, in order.
 * @param {object} bonsai
 * @param {string[]} [ids]
 */
export function registerModules( bonsai, ids ) {

	const modules = ids
		? ids.map( ( id ) => builtInModules.find( ( module ) => module.id === id ) ?? ( () => {

			throw new Error( `bonsai: unknown module "${ id }"` );

		} )() )
		: builtInModules;
	for ( const module of modules ) {

		for ( const CommandClass of module.commands ) bonsai.commands.register( CommandClass, module.id );
		const cleanup = module.setup?.( bonsai );
		if ( typeof cleanup === 'function' ) bonsai.cleanups.push( cleanup );

	}

	return modules;

}
