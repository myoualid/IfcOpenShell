// This file was generated with the assistance of an AI coding tool.
// tag::example
import { bonsaiError, defineOperation, definePanel, definePlugin, editPset, findEntity, pluginData, setPluginData } from '@aeco-dev/bonsaiweb';
import type { Context } from '@aeco-dev/bonsaiweb';

// the active element, when it is a wall in an open live file
function activeWall( context: Context ) {

	const guid = context.active?.guid;
	const found = guid ? findEntity( context, guid ) : null;
	return found?.entity.isA( 'IfcWall' ) ? found.entity : null;

}

// writes the rating of the plugin data into the property set of the wall
export const setFireRating = defineOperation( {
	id: 'setFireRating',
	label: 'Set Fire Rating',                                   // the button text, and the name of the undo step
	undoable: true,                                             // one undo step, with the IFC edit in it
	available: ( context ) => ( activeWall( context ) ? true : 'select a wall' ),
	run: async ( context: Context ) => {

		const wall = activeWall( context );
		if ( ! wall ) throw bonsaiError( 'NOT_ALLOWED', 'select a wall' );
		await editPset( wall, 'Pset_WallCommon', { FireRating: pluginData( context, fire ).rating } );

	},
} );

// changes the plugin data
export const setRating = defineOperation( {
	id: 'setRating',
	label: 'Set Rating',
	undoable: true,
	run: ( context: Context, rating: string ) => setPluginData( context, fire, { rating } ),
} );

const firePanel = definePanel( {
	id: 'fire',
	spec: { position: 'right', label: 'Fire', icon: 'local_fire_department' },
	mount( { run, watch } ) {

		const label = document.createElement( 'p' );
		const write = document.createElement( 'button' );
		write.textContent = 'Write to the wall';
		write.onclick = () => void run( setFireRating );
		const change = document.createElement( 'button' );
		change.textContent = 'Use EI30';
		change.onclick = () => void run( setRating, 'EI30' );

		// the text follows the context
		watch( ( context ) => pluginData( context, fire ).rating, ( rating ) => {

			label.textContent = `Rating: ${ rating }`;

		}, { immediate: true } );

		const root = document.createElement( 'div' );
		root.append( label, write, change );
		return { root };

	},
} );

export const fire = definePlugin( {
	id: 'fire',
	name: 'Fire',
	data: { version: 1, initial: { rating: 'REI60' } },
	panels: [ async () => ( { default: firePanel } ) ],
	ribbon: { tab: 'Review', group: 'Fire', buttons: [ { panel: 'fire', icon: 'local_fire_department', label: 'Fire' } ] },
} );
// end::example
