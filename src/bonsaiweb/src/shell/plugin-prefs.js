// This file was generated with the assistance of an AI coding tool.

// Which plugins the user turned off, kept in this browser. The page reads
// it before it creates the session; a change applies on the next load.
//
//   const plugins = enabledPlugins( await loadPlugins( urls ) );

const KEY = 'bonsai.plugins.disabled';

export function disabledPlugins() {

	try {

		return new Set( JSON.parse( globalThis.localStorage?.getItem( KEY ) ?? '[]' ) );

	} catch {

		return new Set();

	}

}

export function setPluginEnabled( id, enabled ) {

	const disabled = disabledPlugins();
	if ( enabled ) disabled.delete( id );
	else disabled.add( id );
	try {

		globalThis.localStorage?.setItem( KEY, JSON.stringify( [ ...disabled ] ) );

	} catch { /* storage blocked: the choice lasts for this page */ }

}

export function enabledPlugins( plugins ) {

	const disabled = disabledPlugins();
	return plugins.filter( ( plugin ) => ! disabled.has( plugin.id ) );

}
